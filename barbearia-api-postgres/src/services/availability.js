const db = require('../db');
const { computeAvailableSlots } = require('../utils/slots');
const { toMin, weekdayOf, nowInSP, addDays } = require('../utils/time');

async function getSettings() {
  const [s, w] = await Promise.all([
    db.query('SELECT * FROM settings WHERE id = 1'),
    db.query('SELECT * FROM working_hours ORDER BY weekday'),
  ]);
  if (!s.rows[0]) {
    throw Object.assign(new Error('Configurações não encontradas. Rode: npm run setup'), { status: 500 });
  }
  const r = s.rows[0];
  return {
    shopName: r.shop_name,
    whatsappNumber: r.whatsapp_number,
    slotStep: r.slot_step,
    minAdvanceMinutes: r.min_advance_minutes,
    maxDaysAhead: r.max_days_ahead,
    week: w.rows.map((d) => ({
      weekday: d.weekday,
      open: d.open,
      start: d.start_time,
      end: d.end_time,
      breakStart: d.break_start,
      breakEnd: d.break_end,
    })),
  };
}

// Converte o dia configurado ('09:00') para minutos
function parseDay(day) {
  if (!day || !day.open) return null;
  return {
    open: true,
    start: toMin(day.start),
    end: toMin(day.end),
    breakStart: day.breakStart ? toMin(day.breakStart) : null,
    breakEnd: day.breakEnd ? toMin(day.breakEnd) : null,
  };
}

/** Retorna os horários livres ('HH:MM') de uma data para um serviço. */
async function getAvailableSlots(date, service, settings) {
  const cfg = settings || (await getSettings());
  const now = nowInSP();

  if (date < now.date) return [];
  if (date > addDays(now.date, cfg.maxDaysAhead)) return [];

  const daySchedule = parseDay(cfg.week.find((d) => d.weekday === weekdayOf(date)));

  const [blocks, appointments] = await Promise.all([
    db.query('SELECT start_min AS "startMin", end_min AS "endMin" FROM blocks WHERE date = $1', [date]),
    db.query(
      `SELECT start_min AS "startMin", end_min AS "endMin"
         FROM appointments WHERE date = $1 AND status IN ('confirmado', 'concluido')`,
      [date]
    ),
  ]);

  const earliest = date === now.date ? now.minutes + cfg.minAdvanceMinutes : 0;

  return computeAvailableSlots({
    daySchedule,
    duration: service.duration,
    busy: [...blocks.rows, ...appointments.rows],
    step: cfg.slotStep,
    earliest,
  });
}

module.exports = { getSettings, getAvailableSlots, parseDay };
