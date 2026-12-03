/**
 * inventory-telemetry.js
 * Telemetría estructurada para el registro y auditoría de compras de insumos
 * y detección de deriva de costos (Cost Drift) en La Parada del Sabor (San Diego).
 */

export const PRECIOS_BASE_VALENCIA = {
  carne: 6.48,   // €/kg
  pollo: 4.17,   // €/kg
  queso: 6.94,   // €/kg
  harina: 1.11   // €/kg
};

export const UMBRAL_ALERTA_DRIFT_PCT = 15.0; // Alerta si supera +15% sobre la línea base

/**
 * Registra una compra de insumo emitiendo un evento JSON estructurado
 * y calcula la desviación porcentual (drift) contra la línea base de Valencia.
 *
 * @param {Object} compra - Datos de la compra
 * @param {Function} [sink=console.log] - Receptor de telemetría (inyección para pruebas o APM)
 * @returns {Object} Diagnóstico con drift calculado y estado de alerta
 */
export function trackInsumoPurchase(compra, sink = console.log) {
  const {
    insumo,
    cantidadKg,
    montoTotalEur,
    origen = 'Desconocido',
    requestId = `req-${Date.now()}`
  } = compra;

  const costoUnitarioKg = Number((montoTotalEur / cantidadKg).toFixed(2));
  const costoBaseRefKg = PRECIOS_BASE_VALENCIA[insumo] ?? costoUnitarioKg;

  // Cálculo de deriva porcentual (drift): ((CostoActual - CostoBase) / CostoBase) * 100
  const driftPct = Number((((costoUnitarioKg - costoBaseRefKg) / costoBaseRefKg) * 100).toFixed(2));
  const alertaDrift = driftPct >= UMBRAL_ALERTA_DRIFT_PCT;

  const logPayload = {
    timestamp: new Date().toISOString(),
    event: 'compra_insumo_registrada',
    level: alertaDrift ? 'warn' : 'info',
    requestId,
    entryPoint: 'gastos_compras',
    insumo,
    cantidadKg,
    montoTotalEur,
    costoUnitarioKg,
    costoBaseRefKg,
    driftPct,
    alertaDrift,
    origen,
    mensaje: alertaDrift
      ? `ALERTA DE DRIFT: El costo de ${insumo} subió +${driftPct}% sobre la línea base (${costoBaseRefKg}€ -> ${costoUnitarioKg}€). Margen en riesgo.`
      : `Compra de ${insumo} registrada dentro del rango de tolerancia (${driftPct}% drift).`
  };

  sink(logPayload);

  return {
    insumo,
    costoUnitarioKg,
    costoBaseRefKg,
    driftPct,
    alertaDrift
  };
}
