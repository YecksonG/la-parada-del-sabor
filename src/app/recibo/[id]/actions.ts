"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function obtenerEstadoRecibo(id: string) {
  if (!id || !UUID_REGEX.test(id)) {
    return { ok: false, error: "Identificador no válido." };
  }

  const supabase = await createClient();

  // 1. Intento por RPC autoritativo
  const { data: rpcData, error: rpcError } = await supabase.rpc("fn_obtener_recibo_publico", {
    p_venta_id: id,
  });

  if (rpcError || !rpcData?.id) {
    return { ok: false, error: rpcError?.message || "No se encontró el comprobante." };
  }

  return { ok: true, venta: rpcData };
}

export async function reportarReferenciaPago(id: string, referencia: string) {
  if (!id || !UUID_REGEX.test(id)) {
    return { ok: false, error: "Identificador no válido." };
  }

  const refLimpia = referencia.trim().replace(/[^a-zA-Z0-9\-]/g, "");
  if (refLimpia.length < 4 || refLimpia.length > 20) {
    return { ok: false, error: "Ingresa al menos los últimos 4 dígitos de la referencia." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fn_reportar_referencia_pago", {
    p_venta_id: id,
    p_referencia: refLimpia,
  });

  if (error || !data?.ok) {
    return {
      ok: false,
      error: data?.error || error?.message || "No se pudo guardar la referencia.",
    };
  }

  revalidatePath(`/recibo/${id}`);
  revalidatePath("/ventas");
  revalidatePath("/caja");

  // Notificación rápida por Telegram si está configurado
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (token && chatId) {
    const comandaNum = String(data.numero_comanda ?? "").padStart(4, "0");
    const msg = `💳 <b>Referencia de Pago Reportada</b>\nComanda: <b>#${comandaNum}</b>\nRef: <code>${refLimpia}</code>`;
    fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: msg, parse_mode: "HTML" }),
    }).catch(() => {});
  }

  return {
    ok: true,
    referencia: data.referencia as string,
    notas_comanda: data.notas_comanda as string,
  };
}
