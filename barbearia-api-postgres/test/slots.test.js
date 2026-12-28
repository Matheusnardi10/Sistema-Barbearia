const test = require('node:test');
const assert = require('node:assert');
const { computeAvailableSlots } = require('../src/utils/slots');
const { toMin, toHHMM, isValidDate, weekdayOf, addDays } = require('../src/utils/time');

const day = { open: true, start: 9 * 60, end: 12 * 60, breakStart: null, breakEnd: null };

test('dia fechado não tem horários', () => {
  assert.deepStrictEqual(computeAvailableSlots({ daySchedule: { ...day, open: false }, duration: 30 }), []);
  assert.deepStrictEqual(computeAvailableSlots({ daySchedule: null, duration: 30 }), []);
});

test('gera horários de 30 em 30 até caber o serviço', () => {
  const s = computeAvailableSlots({ daySchedule: day, duration: 30, step: 30 });
  assert.deepStrictEqual(s, ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30']);
});

test('serviço longo só aparece se couber antes do fechamento', () => {
  const s = computeAvailableSlots({ daySchedule: day, duration: 60, step: 30 });
  assert.deepStrictEqual(s, ['09:00', '09:30', '10:00', '10:30', '11:00']);
});

test('agendamento existente bloqueia horários que sobrepõem', () => {
  const busy = [{ startMin: toMin('10:00'), endMin: toMin('10:30') }];
  const s = computeAvailableSlots({ daySchedule: day, duration: 60, busy, step: 30 });
  // 09:00-10:00 termina quando o agendamento começa (livre); 09:30 e 10:00 sobrepõem; 10:30 em diante livre
  assert.deepStrictEqual(s, ['09:00', '10:30', '11:00']);
});

test('intervalo de almoço é respeitado', () => {
  const d = { open: true, start: toMin('11:00'), end: toMin('14:00'), breakStart: toMin('12:00'), breakEnd: toMin('13:00') };
  const s = computeAvailableSlots({ daySchedule: d, duration: 30, step: 30 });
  assert.deepStrictEqual(s, ['11:00', '11:30', '13:00', '13:30']);
});

test('antecedência mínima (earliest) remove horários passados', () => {
  const s = computeAvailableSlots({ daySchedule: day, duration: 30, step: 30, earliest: toMin('10:15') });
  assert.deepStrictEqual(s, ['10:30', '11:00', '11:30']);
});

test('utilitários de tempo', () => {
  assert.strictEqual(toMin('09:30'), 570);
  assert.strictEqual(toMin('24:00'), null);
  assert.strictEqual(toHHMM(570), '09:30');
  assert.ok(isValidDate('2026-11-20'));
  assert.ok(!isValidDate('2026-02-30'));
  assert.strictEqual(weekdayOf('2026-11-17'), 2); // terça
  assert.strictEqual(addDays('2026-11-30', 1), '2026-12-01');
});
