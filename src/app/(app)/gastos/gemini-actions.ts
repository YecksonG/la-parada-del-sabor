"use server";

import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth-guard";
import type { Insumo, Proveedor } from "@/types/database";
import { normalizarCategoriaInsumo } from "@/lib/categoria-insumo";
import {
  deducirUnidadMedida,
  matchInsumoReadOnly,
  runInvoiceOcrReadOnly,
  safeTrim,
} from "@/lib/gastos/ocr-core";

export type InsumoExtraido = {
  insumo_id: string;
  nombre_extraido: string;
  cantidad: number;
  unidad: string;
  monto_usd: number;
  categoria_sugerida?: string;
  unidad_base?: string;
};

export async function extraerInsumosFactura(
  base64Image: string,
  mimeType: string,
  tasaBcv: number = 1
) {
  const auth = await requireAuth();
  if (!auth.ok) return { ok: false, error: auth.error };

  const supabase = await createClient();
  const ocr = await runInvoiceOcrReadOnly(supabase, base64Image, mimeType, tasaBcv);
  if (!ocr.ok) {
    return { ok: false, error: ocr.error };
  }

  const { parsed, proveedorMatched, insumos } = ocr;

  try {
    // Resolver proveedor: si existe enriquecer campos vacíos o crear uno nuevo si no existe
    let proveedorFinal: Proveedor | null = proveedorMatched;
    const provNombre = safeTrim(parsed.proveedor?.nombre);
    const provRif = safeTrim(parsed.proveedor?.rif) || null;
    const provDir = safeTrim(parsed.proveedor?.direccion) || null;
    const provTel = safeTrim(parsed.proveedor?.telefono) || null;
    const provContacto = safeTrim(parsed.proveedor?.contacto) || null;

    if (proveedorFinal) {
      const updateCampos: { direccion?: string; telefono?: string } = {};
      if (!proveedorFinal.direccion && provDir) {
        updateCampos.direccion = provDir;
      }
      if (!proveedorFinal.telefono && provTel) {
        updateCampos.telefono = provTel;
      }
      if (Object.keys(updateCampos).length > 0) {
        await supabase.from("proveedores").update(updateCampos).eq("id", proveedorFinal.id);
        Object.assign(proveedorFinal, updateCampos);
      }
    } else if (provNombre && provNombre.length >= 2) {
      const { data: nuevoProv } = await supabase
        .from("proveedores")
        .insert({
          nombre: provNombre,
          rif: provRif,
          direccion: provDir,
          telefono: provTel,
          contacto: provContacto,
          activo: true,
        })
        .select("*")
        .single();

      if (nuevoProv) {
        proveedorFinal = nuevoProv as Proveedor;
      }
    }

    parsed.proveedor_final = proveedorFinal;

    // Resolver insumos: si el ítem no existe en el catálogo, auto-crearlo de inmediato en la despensa
    const insumosActualizados = [...insumos];
    const nuevosInsumosCreados: Insumo[] = [];

    for (const it of parsed.items) {
      if (!it.insumo_id && it.nombre_extraido?.trim()) {
        // Re-evaluar contra insumosActualizados por si otro ítem de la misma factura ya lo creó
        const matchExistente = matchInsumoReadOnly(it, insumosActualizados);
        if (matchExistente) {
          it.insumo_id = matchExistente.id;
        } else {
          const deduction = deducirUnidadMedida(it.unidad || it.unidad_base);
          const uMedida = deduction.unidad;
          const esKiloOLitro = deduction.esKiloOLitro;

          const cantBase = esKiloOLitro
            ? (Number(it.cantidad) || 1) * 1000
            : Number(it.cantidad) || 1;

          const montoUsdItem = it.monto_usd || 0;
          const costoUnitario =
            cantBase > 0 && montoUsdItem > 0 ? Number((montoUsdItem / cantBase).toFixed(4)) : 0;

          const { data: insumoNuevo } = await supabase
            .from("insumos")
            .insert({
              nombre: it.nombre_extraido.trim(),
              unidad_medida: uMedida,
              stock_actual: 0,
              stock_minimo: uMedida === "und" ? 5 : 1000,
              costo_unitario_usd: costoUnitario,
              categoria_insumo: normalizarCategoriaInsumo(it.categoria_sugerida),
              activo: true,
            })
            .select("*")
            .single();

          if (insumoNuevo) {
            const insumoTyped = insumoNuevo as Insumo;
            it.insumo_id = insumoTyped.id;
            it.insumo_nuevo_creado = true;
            insumosActualizados.push(insumoTyped);
            nuevosInsumosCreados.push(insumoTyped);
          }
        }
      }
    }

    parsed.insumos_creados = nuevosInsumosCreados;

    return { ok: true, data: parsed };
  } catch (err: unknown) {
    const errorObj = err instanceof Error ? err : new Error(String(err));
    console.error("Error Gemini:", errorObj);
    return {
      ok: false,
      error: errorObj.message || "Error al procesar la factura con Inteligencia Artificial.",
    };
  }
}

interface RpcEliminarInsumoResponse {
  ok: boolean;
  error?: string;
}

export async function eliminarInsumoSiVacio(insumoId: string) {
  const auth = await requireAuth();
  if (!auth.ok) return { ok: false, error: auth.error };
  const supabase = await createClient();
  const { data: ins } = await supabase
    .from("insumos")
    .select("stock_actual")
    .eq("id", insumoId)
    .maybeSingle();

  if (ins && Number(ins.stock_actual) === 0) {
    const { data, error } = await supabase.rpc("fn_eliminar_insumo_seguro", {
      p_insumo_id: insumoId,
    });
    if (error) {
      console.warn("Aviso eliminando insumo temporal:", error.message);
      return { ok: false, error: error.message };
    }
    const rpcRes = data as unknown as RpcEliminarInsumoResponse | null;
    if (rpcRes && rpcRes.ok === false) {
      console.warn("Aviso fn_eliminar_insumo_seguro:", rpcRes.error);
      return { ok: false, error: rpcRes.error };
    }
  }
  return { ok: true };
}
