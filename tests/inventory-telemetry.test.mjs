import test from 'node:test';
import assert from 'node:assert/strict';
import { trackInsumoPurchase, PRECIOS_BASE_VALENCIA } from './inventory-telemetry.js';

test('RED: Debe registrar evento estructurado con drift porcentual calculado', () => {
  const logEntries = [];
  const fakeSink = (entry) => logEntries.push(entry);

  const compraCarne = {
    insumo: 'carne',
    cantidadKg: 10,
    montoTotalEur: 70.00, // Costo unitario = 7.00 €/kg (Base: 6.48 €/kg -> +8.02% drift)
    origen: 'Mercado Mayorista San Diego',
    requestId: 'req-test-123'
  };

  const resultado = trackInsumoPurchase(compraCarne, fakeSink);

  assert.equal(logEntries.length, 1);
  const evento = logEntries[0];
  assert.equal(evento.event, 'compra_insumo_registrada');
  assert.equal(evento.insumo, 'carne');
  assert.equal(evento.costoUnitarioKg, 7.00);
  assert.equal(evento.costoBaseRefKg, 6.48);
  assert.equal(evento.driftPct, 8.02);
  assert.equal(evento.alertaDrift, false);
  assert.equal(evento.requestId, 'req-test-123');
  assert.equal(resultado.driftPct, 8.02);
});

test('RED: Debe activar alertaDrift=true si el costo supera el umbral de seguridad (+15%)', () => {
  const logEntries = [];
  const fakeSink = (entry) => logEntries.push(entry);

  const compraCarneCara = {
    insumo: 'carne',
    cantidadKg: 5,
    montoTotalEur: 39.00, // 7.80 €/kg (Base 6.48 -> +20.37% drift)
    origen: 'Bodega Express',
    requestId: 'req-alert-456'
  };

  const resultado = trackInsumoPurchase(compraCarneCara, fakeSink);

  assert.equal(resultado.alertaDrift, true);
  assert.equal(logEntries[0].level, 'warn');
  assert.equal(logEntries[0].alertaDrift, true);
  assert.ok(resultado.driftPct > 15.0);
});
