import { NextResponse, type NextRequest } from "next/server";
import { verifyRemoteApiSecret } from "@/lib/remote-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  executeCrearGasto,
  executeRegistrarCompraMultiInsumo,
  validateCompraPayload,
  validateCrearGastoPayload,
  type ItemCompraPayload,
  type PayloadGasto,
  type RegistrarCompraMultiInsumoPayload,
} from "@/lib/gastos/gastos-service";
import {
  deducirUnidadMedida,
  safeTrim,
  stripBase64DataUrl,
  SUPPORTED_IMAGE_MIMES,
} from "@/lib/gastos/ocr-core";
import { normalizarCategoriaInsumo } from "@/lib/categoria-insumo";
import type { Insumo } from "@/types/database";

export const runtime = "nodejs";

interface CreateProveedorInput {
  nombre: string;
  rif?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  contacto?: string | null;
}

interface CreateInsumoInput {
  nombre: string;
  unidad_medida?: string;
  categoria_insumo?: string;
  costo_unitario_usd?: number;
}

interface ConfirmItemInput extends ItemCompraPayload {
  crear_insumo?: boolean;
  categoria_sugerida?: string;
  unidad_medida?: string;
}

interface ConfirmRequestBody {
  mode?: unknown;
  imageBase64?: unknown;
  mimeType?: unknown;
  create_proveedor?: CreateProveedorInput;
  create_insumos?: CreateInsumoInput[];
  payload?: Record<string, unknown>;
}

function extensionFromMime(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

function resolveUnidadMedida(raw?: string): "und" | "g" | "ml" {
  const norm = (raw || "").toLowerCase().trim();
  if (norm === "g" || norm === "ml" || norm === "und") return norm;
  return deducirUnidadMedida(raw).unidad;
}

export async function POST(request: NextRequest) {
  const authError = verifyRemoteApiSecret(request);
  if (authError) return authError;

  let body: ConfirmRequestBody;
  try {
    body = (await request.json()) as ConfirmRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo JSON inválido." },
      { status: 400 }
    );
  }

  const mode = body?.mode;
  if (mode !== "compra_insumos" && mode !== "gasto_general") {
    return NextResponse.json(
      { ok: false, error: "Modo inválido. Debe ser 'compra_insumos' o 'gasto_general'." },
      { status: 400 }
    );
  }

  if (!body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)) {
    return NextResponse.json(
      { ok: false, error: "El campo 'payload' es obligatorio y debe ser un objeto." },
      { status: 400 }
    );
  }

  let supabase: ReturnType<typeof createAdminClient>;
  try {
    supabase = createAdminClient();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error de configuración de Supabase.";
    return NextResponse.json({ ok: false, error: message }, { status: 503 });
  }

  const payloadCopy: Record<string, unknown> = { ...body.payload };
  if (Array.isArray(payloadCopy.items)) {
    payloadCopy.items = payloadCopy.items.map((it) =>
      it && typeof it === "object" ? { ...(it as Record<string, unknown>) } : it
    );
  }

  // 0. Pre-validar entradas ANTES de subir archivos o insertar proveedores/insumos
  let imageUploadSpec: { buffer: Buffer; mimeClean: string; filePath: string } | null = null;
  if (typeof body.imageBase64 === "string" && body.imageBase64.trim().length > 0) {
    const rawMime = typeof body.mimeType === "string" ? body.mimeType.trim() : "";
    const { base64, detectedMime } = stripBase64DataUrl(body.imageBase64, rawMime);
    const mimeRaw = (rawMime || detectedMime || "image/jpeg").toLowerCase().trim();
    const mimeClean = mimeRaw === "image/jpg" ? "image/jpeg" : mimeRaw;

    if (!(SUPPORTED_IMAGE_MIMES as readonly string[]).includes(mimeClean)) {
      return NextResponse.json(
        { ok: false, error: "Formato de imagen no soportado. Usa JPEG, PNG o WEBP." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(base64, "base64");
    if (buffer.length === 0) {
      return NextResponse.json(
        { ok: false, error: "La imagen enviada en base64 está vacía." },
        { status: 400 }
      );
    }

    const ext = extensionFromMime(mimeClean);
    const rand = Math.random().toString(36).substring(2, 8);
    imageUploadSpec = {
      buffer,
      mimeClean,
      filePath: `facturas/remote_${Date.now()}_${rand}.${ext}`,
    };
  }

  if (body.create_proveedor && !payloadCopy.proveedor_id) {
    const nombreProv = safeTrim(body.create_proveedor.nombre);
    if (!nombreProv || nombreProv.length < 2) {
      return NextResponse.json(
        { ok: false, error: "El nombre del nuevo proveedor es obligatorio (mínimo 2 caracteres)." },
        { status: 400 }
      );
    }
  }

  if (mode === "gasto_general") {
    const preErr = validateCrearGastoPayload(payloadCopy as unknown as PayloadGasto);
    if (preErr) {
      return NextResponse.json({ ok: false, error: preErr }, { status: 400 });
    }
  } else {
    const compraPre = payloadCopy as unknown as RegistrarCompraMultiInsumoPayload & {
      items?: ConfirmItemInput[];
    };
    const preErr = validateCompraPayload(compraPre, { allowMissingInsumoId: true });
    if (preErr) {
      return NextResponse.json({ ok: false, error: preErr }, { status: 400 });
    }

    const plannedNames = new Set<string>();
    if (Array.isArray(body.create_insumos)) {
      for (const ci of body.create_insumos) {
        const nombreIns = safeTrim(ci?.nombre);
        if (!nombreIns) {
          return NextResponse.json(
            { ok: false, error: "Todo insumo nuevo en 'create_insumos' requiere nombre." },
            { status: 400 }
          );
        }
        plannedNames.add(nombreIns.toLowerCase());
      }
    }

    if (Array.isArray(compraPre.items)) {
      for (const item of compraPre.items) {
        if (!item.insumo_id) {
          const key = safeTrim(item.insumo_nombre).toLowerCase();
          const hasPlanned = key ? plannedNames.has(key) : false;
          if (!hasPlanned && !(item.crear_insumo === true && safeTrim(item.insumo_nombre))) {
            return NextResponse.json(
              {
                ok: false,
                error: `El ítem '${item.insumo_nombre || "sin nombre"}' no tiene insumo_id asignado ni confirmación explícita para crearse.`,
              },
              { status: 400 }
            );
          }
        }
      }
    }
  }

  let uploadedFilePath: string | null = null;
  let createdProveedorId: string | undefined;
  const insumosCreados: Insumo[] = [];

  async function rollbackSideEffects() {
    if (insumosCreados.length > 0) {
      const ids = insumosCreados.map((i) => i.id);
      const { error: rbInsErr } = await supabase.from("insumos").delete().in("id", ids);
      if (rbInsErr) console.error("Error revirtiendo insumos creados:", rbInsErr);
    }
    if (createdProveedorId) {
      const { error: rbProvErr } = await supabase
        .from("proveedores")
        .delete()
        .eq("id", createdProveedorId);
      if (rbProvErr) console.error("Error revirtiendo proveedor creado:", rbProvErr);
    }
    if (uploadedFilePath) {
      const { error: rbStorErr } = await supabase.storage
        .from("comprobantes-gastos")
        .remove([uploadedFilePath]);
      if (rbStorErr) console.error("Error revirtiendo comprobante subido:", rbStorErr);
    }
  }

  // 1. Subir comprobante a Storage si viene imageBase64
  let comprobanteUrl =
    typeof payloadCopy.comprobante_url === "string" ? payloadCopy.comprobante_url : undefined;

  if (imageUploadSpec) {
    const { error: uploadError } = await supabase.storage
      .from("comprobantes-gastos")
      .upload(imageUploadSpec.filePath, imageUploadSpec.buffer, {
        contentType: imageUploadSpec.mimeClean,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error("Error subiendo comprobante remoto:", uploadError);
      return NextResponse.json(
        { ok: false, error: `Error al subir comprobante: ${uploadError.message}` },
        { status: 500 }
      );
    }

    uploadedFilePath = imageUploadSpec.filePath;

    const { data: publicData } = supabase.storage
      .from("comprobantes-gastos")
      .getPublicUrl(imageUploadSpec.filePath);

    if (publicData?.publicUrl) {
      comprobanteUrl = publicData.publicUrl;
      payloadCopy.comprobante_url = comprobanteUrl;
    }
  }

  // 2. Crear proveedor nuevo SOLO si fue explícitamente confirmado
  if (body.create_proveedor && !payloadCopy.proveedor_id) {
    const nombreProv = safeTrim(body.create_proveedor.nombre);

    const { data: nuevoProv, error: provError } = await supabase
      .from("proveedores")
      .insert({
        nombre: nombreProv,
        rif: safeTrim(body.create_proveedor.rif) || null,
        direccion: safeTrim(body.create_proveedor.direccion) || null,
        telefono: safeTrim(body.create_proveedor.telefono) || null,
        contacto: safeTrim(body.create_proveedor.contacto) || null,
        activo: true,
      })
      .select("id")
      .single();

    if (provError || !nuevoProv) {
      await rollbackSideEffects();
      return NextResponse.json(
        { ok: false, error: `Error al crear proveedor: ${provError?.message || "desconocido"}` },
        { status: 500 }
      );
    }

    createdProveedorId = nuevoProv.id;
    payloadCopy.proveedor_id = nuevoProv.id;
  }

  // 3. Ejecutar flujo según modo
  if (mode === "gasto_general") {
    const res = await executeCrearGasto(
      supabase,
      payloadCopy as unknown as PayloadGasto,
      "remote-api"
    );

    if (!res.ok) {
      await rollbackSideEffects();
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      mode,
      comprobante_url: comprobanteUrl || null,
      proveedor_id: createdProveedorId || (payloadCopy.proveedor_id as string | undefined) || null,
      gasto: res.gasto,
    });
  }

  // mode === "compra_insumos"
  const compraPayload = payloadCopy as unknown as RegistrarCompraMultiInsumoPayload & {
    items?: ConfirmItemInput[];
  };

  const createdByName = new Map<string, Insumo>();

  // 3a. Crear insumos explícitamente confirmados en body.create_insumos
  if (Array.isArray(body.create_insumos) && body.create_insumos.length > 0) {
    for (const ci of body.create_insumos) {
      const nombreIns = safeTrim(ci?.nombre);
      const uMedida = resolveUnidadMedida(ci.unidad_medida);
      const costoUnit =
        typeof ci.costo_unitario_usd === "number" &&
        Number.isFinite(ci.costo_unitario_usd) &&
        ci.costo_unitario_usd >= 0
          ? Number(ci.costo_unitario_usd.toFixed(4))
          : 0;

      const { data: insumoNuevo, error: insErr } = await supabase
        .from("insumos")
        .insert({
          nombre: nombreIns,
          unidad_medida: uMedida,
          stock_actual: 0,
          stock_minimo: uMedida === "und" ? 5 : 1000,
          costo_unitario_usd: costoUnit,
          categoria_insumo: normalizarCategoriaInsumo(ci.categoria_insumo),
          activo: true,
        })
        .select("*")
        .single();

      if (insErr || !insumoNuevo) {
        await rollbackSideEffects();
        return NextResponse.json(
          { ok: false, error: `Error al crear insumo '${nombreIns}': ${insErr?.message || "desconocido"}` },
          { status: 500 }
        );
      }

      const typed = insumoNuevo as Insumo;
      insumosCreados.push(typed);
      createdByName.set(nombreIns.toLowerCase(), typed);
    }
  }

  // 3b. Asignar insumos creados o crear por item.crear_insumo === true
  if (Array.isArray(compraPayload.items)) {
    for (const item of compraPayload.items) {
      if (!item.insumo_id) {
        const key = safeTrim(item.insumo_nombre).toLowerCase();
        const alreadyCreated = key ? createdByName.get(key) : undefined;
        if (alreadyCreated) {
          item.insumo_id = alreadyCreated.id;
        } else if (item.crear_insumo === true && safeTrim(item.insumo_nombre)) {
          const uMedida = resolveUnidadMedida(item.unidad_medida || item.unidad_compra);
          const cantBase =
            (Number(item.cantidad_comprada) || 0) * (Number(item.factor_conversion) || 1);
          const costoUnit =
            cantBase > 0 && Number(item.total_usd) > 0
              ? Number((Number(item.total_usd) / cantBase).toFixed(4))
              : 0;

          const { data: insumoNuevo, error: insErr } = await supabase
            .from("insumos")
            .insert({
              nombre: safeTrim(item.insumo_nombre),
              unidad_medida: uMedida,
              stock_actual: 0,
              stock_minimo: uMedida === "und" ? 5 : 1000,
              costo_unitario_usd: costoUnit,
              categoria_insumo: normalizarCategoriaInsumo(item.categoria_sugerida),
              activo: true,
            })
            .select("*")
            .single();

          if (insErr || !insumoNuevo) {
            await rollbackSideEffects();
            return NextResponse.json(
              {
                ok: false,
                error: `Error al crear insumo '${item.insumo_nombre}': ${insErr?.message || "desconocido"}`,
              },
              { status: 500 }
            );
          }

          const typed = insumoNuevo as Insumo;
          insumosCreados.push(typed);
          createdByName.set(key, typed);
          item.insumo_id = typed.id;
        }
      }
    }
  }

  const res = await executeRegistrarCompraMultiInsumo(supabase, compraPayload, "remote-api");
  if (!res.ok) {
    await rollbackSideEffects();
    return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    mode,
    compra_id: res.compra_id,
    comprobante_url: comprobanteUrl || null,
    proveedor_id: createdProveedorId || compraPayload.proveedor_id || null,
    insumos_creados: insumosCreados,
  });
}
