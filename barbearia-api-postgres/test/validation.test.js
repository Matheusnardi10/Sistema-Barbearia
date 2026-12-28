const test = require('node:test');
const assert = require('node:assert/strict');
const { isId, validateBooking, validateSettings } = require('../src/utils/validate');
const { computeAvailableSlots } = require('../src/utils/slots');
const { toMin, isValidDate } = require('../src/utils/time');

test('IDs precisam ser positivos e escalares', () => {
  for (const value of [0, '0', -1, 'abc', ['1'], null]) assert.equal(isId(value), false);
  for (const value of [1, '42']) assert.equal(isId(value), true);
});

test('rejeita nomes e telefones em tipos incorretos', () => {
  assert.ok(validateBooking({ clientName: 123, clientPhone: '11999999999' }));
  assert.ok(validateBooking({ clientName: 'Cliente teste', clientPhone: 11999999999 }));
  assert.ok(validateBooking({ clientName: 'Cliente teste', clientPhone: 'abc11999999999' }));
});

test('aceita nome e telefone formatados', () => {
  assert.equal(validateBooking({ clientName: 'Cliente teste', clientPhone: '(11) 90000-0000' }), null);
});

test('rejeita configuração sem intervalo positivo', () => {
  for (const step of [0, -5, '30', null, 121]) assert.ok(validateSettings({ slotStep: step }));
});

test('valida antecedência e janela de reservas', () => {
  assert.ok(validateSettings({ maxDaysAhead: 0 }));
  assert.ok(validateSettings({ minAdvanceMinutes: -1 }));
  assert.equal(validateSettings({ slotStep: 30, minAdvanceMinutes: 0, maxDaysAhead: 30 }), null);
});

test('rejeita datas e horas com tipos inesperados', () => {
  assert.equal(toMin(['09:00']), null);
  assert.equal(isValidDate(['2026-12-28']), false);
});

test('configuração inválida retorna sem calcular horários', () => {
  const daySchedule = {open: true, start: 540, end: 720};
  for (const step of [0, -1, NaN]) assert.deepEqual(computeAvailableSlots({ daySchedule, duration: 30, step }), []);
  assert.deepEqual(computeAvailableSlots({daySchedule, duration: 0}), []);
});
