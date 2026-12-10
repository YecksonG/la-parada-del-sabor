import { NextResponse, type NextRequest } from "next/server";
import { verifyRemoteApiSecret } from "@/lib/remote-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CATEGORIAS_VALIDAS } from "@/lib/gastos/gastos-service";
import { esBolivares, runInvoiceOcrReadOnly } from "@/lib/gastos/ocr-core";
import { toFechaCaracasString } from "@/lib/date-vzla";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const authError = verifyRemoteApiSecret(request);
  if (authError) return authError;

  let imageBase64 = "";
  let mimeType = "";
  let tasaBcv = 1;

  try {
    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const fileEntry = formData.get("image") ?? formData.get("file");
      if (fileEntry && typeof fileEntry !== "string") {
        const arrayBuf = await fileEntry.arrayBuffer();
        imageBase64 = Buffer.from(arrayBuf).toString("base64");
        mimeType = fileEntry.type || String(formData.get("mimeType") || "");
      } else if (typeof fileEntry === "string") {
        imageBase64 = fileEntry;
        mimeType = String(formData.get("mimeType") || "");
      }
      const rawTasa = formData.get("tasaBcv");
      if (rawTasa !== null) {
        const parsedTasa = Number(rawTasa);
        if (Number.isFinite(parsedTasa) && parsedTasa > 0) tasaBcv = parsedTasa;
      }
    } else {
      const body = (await request.json()) as {
        imageBase64?: unknown;
        mimeType?: unknown;
        tasaBcv?: unknown;
      };
      imageBase64 = typeof body?.imageBase64 === "string" ? body.imageBase64 : "";
      mimeType = typeof body?.mimeType === "string" ? body.mimeType : "";
      if (typeof body?.tasaBcv === "number" && Number.isFinite(body.tasaBcv) && body.tasaBcv > 0) {
        tasaBcv = body.tasaBcv;
      }
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud inválido. Envía JSON o multipart/form-data." },
      { status: 400 }
    );
  }

  let supabase;
  try {
    supabase = createAdminClient();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error de configuración de Supabase.";
    return NextResponse.json({ ok: false, error: message }, { status: 503 });
  }

  const ocr = await runInvoiceOcrReadOnly(supabase, imageBase64, mimeType, tasaBcv);
  if (!ocr.ok) {
    return NextResponse.json(
      { ok: false, error: ocr.error },
      { status: ocr.status || 400 }
    );
  }

  const { data: cuentasData, error: cuentasError } = await supabase
    .from("cuentas_negocio")
    .select("id, nombre, codigo, tipo, moneda, activo")
    .eq("activo", true)
    .order("nombre", { ascending: true });

  if (cuentasError) {
    console.warn("Aviso consultando cuentas_negocio:", cuentasError.message);
  }

  const { parsed, tasaEfectiva, proveedorDraft, insumos, proveedores } = ocr;
  const esBs = esBolivares(parsed.moneda_detectada);
  const sumaItemsUsd = Number(
    parsed.items.reduce((acc, it) => acc + (it.monto_usd || 0), 0).toFixed(2)
  );

  let totalUsd = sumaItemsUsd;
  if (parsed.total_factura_detectado && parsed.total_factura_detectado > 0) {
    totalUsd =
      esBs && tasaEfectiva > 0
        ? Number((parsed.total_factura_detectado / tasaEfectiva).toFixed(2))
        : Number(parsed.total_factura_detectado.toFixed(2));
  }

  const totalBs =
    esBs && parsed.total_factura_detectado && parsed.total_factura_detectado > 0
      ? Number(parsed.total_factura_detectado.toFixed(2))
      : Number((totalUsd * tasaEfectiva).toFixed(2));

  const modeSuggestion = parsed.items.length > 0 ? "compra_insumos" : "gasto_general";

  return NextResponse.json({
    ok: true,
    mode_suggestion: modeSuggestion,
    proveedor: proveedorDraft,
    fecha: toFechaCaracasString(new Date()),
    tasa_bcv: tasaEfectiva,
    numero_factura: parsed.numero_factura || "",
    moneda_detectada: parsed.moneda_detectada,
    items: parsed.items.map((it) => ({
      insumo_id: it.insumo_id || null,
      nombre_extraido: it.nombre_extraido,
      cantidad: it.cantidad,
      unidad: it.unidad,
      precio_unitario: it.precio_unitario ?? null,
      monto_extraido: it.monto_extraido,
      monto_usd: it.monto_usd ?? 0,
      categoria_sugerida: it.categoria_sugerida || "General",
      unidad_base: it.unidad_base || "und",
      es_nuevo: Boolean(it.es_nuevo),
    })),
    totales: {
      total_factura_detectado: parsed.total_factura_detectado,
      total_usd: totalUsd,
      total_bs: totalBs,
    },
    categorias_validas: CATEGORIAS_VALIDAS,
    cuentas_disponibles: (cuentasData || []).map((c) => ({
      id: c.id,
      nombre: c.nombre,
      codigo: c.codigo,
      tipo: c.tipo,
      moneda: c.moneda,
    })),
    proveedores_disponibles: proveedores
      .filter((p) => p.activo !== false)
      .map((p) => ({
        id: p.id,
        nombre: p.nombre,
        rif: p.rif,
      })),
    insumos_disponibles: insumos.map((i) => ({
      id: i.id,
      nombre: i.nombre,
      unidad_medida: i.unidad_medida,
      categoria_insumo: i.categoria_insumo,
    })),
  });
}
