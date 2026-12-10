import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import type { CategoriaGasto } from "@/types/database";
import { toFechaCaracasString } from "@/lib/date-vzla";

export const CATEGORIAS_VALIDAS: CategoriaGasto[] = [
  "servicios",
  "nomina",
  "proveedores",
  "alquiler",
  "mantenimiento",
  "marketing",
  "impuestos",
  "otros",
];

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PayloadGasto = {
  fecha: string;
  categoria: CategoriaGasto;
  subcategoria?: string;
  descripcion: string;
  beneficiario?: string;
  proveedor_id?: string;
  monto_usd: number;
  monto_bs?: number;
  tasa_bcv?: number;
  cuenta_origen?: string;
  cuenta_id?: string;
  metodo_pago?: string | null;
  numero_factura?: string;
  comprobante_url?: string;
  estado?: "pagado" | "pendiente" | "anulado";
  notas?: string;
};

export type ItemCompraPayload = {
  insumo_id: string;
  insumo_nombre: string;
  cantidad_comprada: number;
  unidad_compra: string;
  factor_conversion: number;
  total_usd: number;
};

export type GastoNoInventariableItem = {
  nombre: string;
  total_usd: number;
};

export type RegistrarCompraMultiInsumoPayload = {
  fecha?: string;
  proveedor_id?: string;
  tasa_bcv: number;
  total_usd: number;
  total_bs?: number;
  cuenta_id?: string;
  cuenta_origen?: string;
  numero_factura?: string;
  comprobante_url?: string;
  notas?: string;
  items: ItemCompraPayload[];
  gastos_no_inventariables?: GastoNoInventariableItem[];
};

function safeRevalidatePath(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // Ignorar si se invoca fuera de un request lifecycle de Next.js
  }
}

export function validateCrearGastoPayload(payload: PayloadGasto): string | null {
  if (!payload.descripcion?.trim()) {
    return "Por favor indica la descripción del gasto.";
  }
  if (
    typeof payload.monto_usd !== "number" ||
    !Number.isFinite(payload.monto_usd) ||
    payload.monto_usd <= 0
  ) {
    return "El monto en dólares debe ser un número válido mayor a 0.";
  }

  if (!CATEGORIAS_VALIDAS.includes(payload.categoria)) {
    return "Categoría de gasto no válida.";
  }

  if (payload.proveedor_id && !UUID_REGEX.test(payload.proveedor_id)) {
    return "Identificador de proveedor no válido.";
  }

  if (payload.cuenta_id && !UUID_REGEX.test(payload.cuenta_id)) {
    return "Identificador de cuenta no válido.";
  }

  return null;
}

export async function executeCrearGasto(
  supabase: SupabaseClient,
  payload: PayloadGasto,
  actorEmail: string = "remote-api"
) {
  const validationError = validateCrearGastoPayload(payload);
  if (validationError) {
    return { ok: false as const, error: validationError };
  }

  let tasa = payload.tasa_bcv;
  if (!tasa || typeof tasa !== "number" || !Number.isFinite(tasa) || tasa <= 0) {
    const fechaRef = payload.fecha ? payload.fecha.split("T")[0] : toFechaCaracasString(new Date());
    const { data: tasaData } = await supabase
      .from("tasas_cambio")
      .select("bcv_usd_bs, tasa_usd_bs")
      .lte("fecha", fechaRef)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle();
    tasa = Number(tasaData?.tasa_usd_bs || tasaData?.bcv_usd_bs) || 60.0;
  }

  const monto_bs =
    typeof payload.monto_bs === "number" &&
    Number.isFinite(payload.monto_bs) &&
    payload.monto_bs > 0
      ? payload.monto_bs
      : Number((payload.monto_usd * tasa).toFixed(2));

  let sesion_caja_id: string | null = null;
  const ctaOrigen = payload.cuenta_origen || "efectivo_usd";
  if (["efectivo_usd", "efectivo_bs", "caja_chica"].includes(ctaOrigen)) {
    const { data: sesionActiva } = await supabase
      .from("sesiones_caja")
      .select("id")
      .eq("estado", "abierta")
      .order("fecha_apertura", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sesionActiva) {
      sesion_caja_id = sesionActiva.id;
    }
  }

  const { data, error } = await supabase
    .from("gastos")
    .insert({
      fecha: payload.fecha || toFechaCaracasString(new Date()),
      categoria: payload.categoria,
      subcategoria: payload.subcategoria?.trim().slice(0, 100) || null,
      descripcion: payload.descripcion.trim(),
      beneficiario: payload.beneficiario?.trim() || null,
      proveedor_id: payload.proveedor_id || null,
      monto_usd: payload.monto_usd,
      monto_bs: monto_bs,
      tasa_bcv: tasa,
      cuenta_origen: payload.cuenta_origen || payload.metodo_pago || ctaOrigen,
      cuenta_id: payload.cuenta_id || null,
      numero_factura: payload.numero_factura?.trim() || null,
      comprobante_url: payload.comprobante_url || null,
      estado: payload.estado || "pagado",
      sesion_caja_id: sesion_caja_id,
      notas: payload.notas?.trim() || null,
      creado_por: actorEmail,
    })
    .select("*, proveedor:proveedores(*)")
    .single();

  if (error) {
    console.error("Error creando gasto:", error);
    return { ok: false as const, error: error.message || "Error al registrar el gasto." };
  }

  safeRevalidatePath("/gastos");
  safeRevalidatePath("/compras");
  safeRevalidatePath("/caja");
  safeRevalidatePath("/dashboard");

  return { ok: true as const, gasto: data };
}

export function validateCompraPayload(
  payload: RegistrarCompraMultiInsumoPayload,
  options?: { allowMissingInsumoId?: boolean }
): string | null {
  const tieneItems = payload.items && payload.items.length > 0;
  const tieneNoInv = payload.gastos_no_inventariables && payload.gastos_no_inventariables.length > 0;

  if (!tieneItems && !tieneNoInv) {
    return "La compra debe tener al menos un insumo o ítem registrado.";
  }

  if (payload.proveedor_id && !UUID_REGEX.test(payload.proveedor_id)) {
    return "Identificador de proveedor no válido.";
  }

  if (payload.cuenta_id && !UUID_REGEX.test(payload.cuenta_id)) {
    return "Identificador de cuenta no válido.";
  }

  if (tieneItems) {
    for (const it of payload.items) {
      if (!options?.allowMissingInsumoId || it.insumo_id) {
        if (!it.insumo_id || !UUID_REGEX.test(it.insumo_id)) {
          return `Identificador de insumo no válido para "${it.insumo_nombre || "ítem"}".`;
        }
      }
      if (
        typeof it.cantidad_comprada !== "number" ||
        !Number.isFinite(it.cantidad_comprada) ||
        it.cantidad_comprada <= 0
      ) {
        return `Cantidad comprada inválida para "${it.insumo_nombre || it.insumo_id}".`;
      }
      if (
        typeof it.factor_conversion !== "number" ||
        !Number.isFinite(it.factor_conversion) ||
        it.factor_conversion <= 0
      ) {
        return `Factor de conversión inválido para "${it.insumo_nombre || it.insumo_id}".`;
      }
      if (
        typeof it.total_usd !== "number" ||
        !Number.isFinite(it.total_usd) ||
        it.total_usd < 0
      ) {
        return `Subtotal USD inválido para "${it.insumo_nombre || it.insumo_id}".`;
      }
    }
  }

  if (payload.fecha) {
    const fechaTrim = payload.fecha.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaTrim) || isNaN(Date.parse(fechaTrim))) {
      return "Formato de fecha inválido. Debe ser YYYY-MM-DD.";
    }
    const hoyCaracas = toFechaCaracasString(new Date());
    if (fechaTrim > hoyCaracas) {
      return "La fecha de entrada no puede ser posterior a hoy.";
    }
  }

  return null;
}

export async function executeRegistrarCompraMultiInsumo(
  supabase: SupabaseClient,
  payload: RegistrarCompraMultiInsumoPayload,
  actorEmail: string = "remote-api"
) {
  const validationError = validateCompraPayload(payload);
  if (validationError) {
    return { ok: false as const, error: validationError };
  }

  const tieneItems = payload.items && payload.items.length > 0;
  const tieneNoInv = payload.gastos_no_inventariables && payload.gastos_no_inventariables.length > 0;

  const ctaOrigen = payload.cuenta_origen || "efectivo_usd";
  const fechaEfectiva = payload.fecha ? payload.fecha.trim() : toFechaCaracasString(new Date());

  const sumaItemsUsd = (payload.items || []).reduce(
    (acc, it) => acc + (Number(it.total_usd) || 0),
    0
  );
  const sumaNoInvUsd = (payload.gastos_no_inventariables || []).reduce(
    (acc, it) => acc + (Number(it.total_usd) || 0),
    0
  );
  const totalUsdCalculado = Number((sumaItemsUsd + sumaNoInvUsd).toFixed(2));
  const totalUsdEfectivo =
    Math.abs(totalUsdCalculado - (payload.total_usd || 0)) <= 0.05
      ? payload.total_usd
      : totalUsdCalculado;

  let tasaCompra = payload.tasa_bcv;
  if (
    !tasaCompra ||
    typeof tasaCompra !== "number" ||
    !Number.isFinite(tasaCompra) ||
    tasaCompra <= 0
  ) {
    const { data: tasaData } = await supabase
      .from("tasas_cambio")
      .select("bcv_usd_bs, tasa_usd_bs")
      .lte("fecha", fechaEfectiva)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle();
    tasaCompra = Number(tasaData?.tasa_usd_bs || tasaData?.bcv_usd_bs) || 60.0;
  }

  const totalBs =
    payload.total_bs && payload.total_bs > 0
      ? payload.total_bs
      : Number((totalUsdEfectivo * tasaCompra).toFixed(2));

  let notasCompra = payload.notas || "";
  if (tieneNoInv) {
    const detalleNoInv = payload.gastos_no_inventariables!
      .map((g) => `${g.nombre} ($${Number(g.total_usd).toFixed(2)})`)
      .join(", ");
    const tagNoInv = `[Gasto no inventariable]: ${detalleNoInv}`;
    notasCompra = notasCompra ? `${notasCompra} | ${tagNoInv}` : tagNoInv;
  }

  // 1. Insertar Cabecera de Compra
  const { data: compra, error: compraError } = await supabase
    .from("compras")
    .insert({
      fecha: fechaEfectiva,
      proveedor_id: payload.proveedor_id || null,
      tasa_bcv: tasaCompra,
      total_usd: totalUsdEfectivo,
      total_bs: totalBs,
      metodo_pago: ctaOrigen,
      comprobante: payload.numero_factura || null,
      notas: notasCompra || null,
    })
    .select("id")
    .single();

  if (compraError || !compra) {
    return { ok: false as const, error: compraError?.message || "Error al crear la compra." };
  }

  // 2. Insertar Items de Compra en despensa
  if (tieneItems) {
    const itemsToInsert = payload.items.map((it) => {
      const cantidadBaseTotal = it.cantidad_comprada * it.factor_conversion;
      const precioUnitarioBase = it.total_usd / cantidadBaseTotal;
      return {
        compra_id: compra.id,
        insumo_id: it.insumo_id,
        cantidad_comprada: it.cantidad_comprada,
        unidad_compra: it.unidad_compra,
        factor_conversion: it.factor_conversion,
        cantidad_base_total: cantidadBaseTotal,
        precio_unitario_usd: precioUnitarioBase,
        subtotal_usd: it.total_usd,
      };
    });

    const { error: itemsError } = await supabase.from("compras_items").insert(itemsToInsert);

    if (itemsError) {
      const { error: rbErr } = await supabase.from("compras").delete().eq("id", compra.id);
      if (rbErr) console.error("Error en rollback de compra:", rbErr);
      return { ok: false as const, error: itemsError.message };
    }

    const { error: updateTotalesError } = await supabase
      .from("compras")
      .update({
        total_usd: totalUsdEfectivo,
        total_bs: totalBs,
      })
      .eq("id", compra.id);

    if (updateTotalesError) {
      console.error("Error al sincronizar totales en compras:", updateTotalesError);
      const { error: rbItemsErr } = await supabase
        .from("compras_items")
        .delete()
        .eq("compra_id", compra.id);
      if (rbItemsErr) console.error("Error al revertir compras_items:", rbItemsErr);
      const { error: rbCompraErr } = await supabase.from("compras").delete().eq("id", compra.id);
      if (rbCompraErr) console.error("Error al revertir compra:", rbCompraErr);
      return {
        ok: false as const,
        error: `Error al sincronizar totales de compra: ${updateTotalesError.message}`,
      };
    }
  }

  // 3. Asentar también en la tabla de Gastos
  let sesion_caja_id: string | null = null;
  const esFechaHoy = fechaEfectiva === toFechaCaracasString(new Date());
  if (esFechaHoy && ["efectivo_usd", "efectivo_bs", "caja_chica"].includes(ctaOrigen)) {
    const { data: sesionActiva } = await supabase
      .from("sesiones_caja")
      .select("id")
      .eq("estado", "abierta")
      .order("fecha_apertura", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sesionActiva) {
      sesion_caja_id = sesionActiva.id;
    }
  }

  const cantInsumos = payload.items?.length || 0;
  const cantNoInv = payload.gastos_no_inventariables?.length || 0;
  let descrip = `Ingreso de stock múltiple: ${cantInsumos} insumos`;
  if (cantInsumos > 0 && cantNoInv > 0) {
    descrip = `Compra mixta: ${cantInsumos} insumos + ${cantNoInv} gasto(s) no inventariable(s)`;
  } else if (cantInsumos === 0 && cantNoInv > 0) {
    descrip = `Factura de compra: ${cantNoInv} gasto(s) no inventariable(s)`;
  }

  const { error: gastoError } = await supabase.from("gastos").insert({
    fecha: fechaEfectiva,
    categoria: "proveedores",
    subcategoria: "Insumos / Despensa",
    descripcion: descrip,
    beneficiario: null,
    proveedor_id: payload.proveedor_id || null,
    monto_usd: totalUsdEfectivo,
    monto_bs: totalBs,
    tasa_bcv: tasaCompra,
    cuenta_origen: ctaOrigen,
    cuenta_id: payload.cuenta_id || null,
    numero_factura: payload.numero_factura?.trim() || null,
    comprobante_url: payload.comprobante_url || null,
    estado: "pagado",
    sesion_caja_id: sesion_caja_id,
    notas: `compra_id:${compra.id}${notasCompra ? ` | ${notasCompra.trim()}` : ""}`,
    creado_por: actorEmail,
  });

  if (gastoError) {
    console.error("Error registrando gasto de compra:", gastoError);
    if (tieneItems) {
      const { error: delItemsErr } = await supabase
        .from("compras_items")
        .delete()
        .eq("compra_id", compra.id);
      if (delItemsErr) console.error("Error al revertir compras_items:", delItemsErr);
    }
    const { error: delCompraErr } = await supabase.from("compras").delete().eq("id", compra.id);
    if (delCompraErr) console.error("Error al revertir compras:", delCompraErr);
    return {
      ok: false as const,
      error: `Error al asentar el gasto financiero de la compra: ${gastoError.message}`,
    };
  }

  // 4. Sincronizar catálogo del proveedor en proveedor_insumos
  if (payload.proveedor_id && tieneItems) {
    for (const it of payload.items) {
      if (it.insumo_id && it.cantidad_comprada > 0 && it.total_usd > 0) {
        const precioRef = Number((it.total_usd / it.cantidad_comprada).toFixed(2));
        if (Number.isFinite(precioRef) && precioRef > 0) {
          const { error: upsertProvErr } = await supabase.from("proveedor_insumos").upsert(
            {
              proveedor_id: payload.proveedor_id,
              insumo_id: it.insumo_id,
              precio_referencial_usd: precioRef,
            },
            { onConflict: "proveedor_id,insumo_id" }
          );
          if (upsertProvErr) {
            console.warn("Aviso al sincronizar precio de proveedor:", upsertProvErr.message);
          }
        }
      }
    }
  }

  safeRevalidatePath("/gastos");
  safeRevalidatePath("/insumos");
  safeRevalidatePath("/compras");
  safeRevalidatePath("/proveedores");
  return { ok: true as const, compra_id: compra.id };
}
