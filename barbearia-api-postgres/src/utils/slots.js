const { toHHMM } = require('./time');

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

/**
 * Calcula os horários livres de um dia para um serviço.
 *
 * @param {object} p
 * @param {object|null} p.daySchedule  { open, start, end, breakStart, breakEnd } em minutos (ou null se fechado)
 * @param {number} p.duration          duração do serviço (min)
 * @param {Array<{startMin,endMin}>} p.busy  agendamentos ativos + bloqueios do dia
 * @param {number} p.step              intervalo entre opções de horário (min)
 * @param {number} [p.earliest=0]      primeiro minuto permitido (usado para "hoje" + antecedência mínima)
 * @returns {string[]} horários 'HH:MM' livres
 */
function computeAvailableSlots({ daySchedule, duration, busy = [], step = 30, earliest = 0 }) {
  if (!daySchedule || !daySchedule.open) return [];
  // Protege contra valores inválidos nas configurações (inclusive passo zero).
  if (!Number.isInteger(step) || step <= 0 || !Number.isInteger(duration) || duration <= 0) return [];
  if (!Number.isInteger(daySchedule.start) || !Number.isInteger(daySchedule.end) ||
      daySchedule.start < 0 || daySchedule.end > 1440 || daySchedule.start >= daySchedule.end) return [];

  const blocked = [...busy];
  if (daySchedule.breakStart != null && daySchedule.breakEnd != null) {
    blocked.push({ startMin: daySchedule.breakStart, endMin: daySchedule.breakEnd });
  }

  const slots = [];
  for (let t = daySchedule.start; t + duration <= daySchedule.end; t += step) {
    if (t < earliest) continue;
    const conflict = blocked.some((b) => overlaps(t, t + duration, b.startMin, b.endMin));
    if (!conflict) slots.push(toHHMM(t));
  }
  return slots;
}

module.exports = { computeAvailableSlots, overlaps };
