const router = require('express').Router();
const db = require('../db');
const adminAuth = require('../middleware/adminAuth');
const { toMin, toHHMM, isValidDate } = require('../utils/time');
const { isId, validateSettings } = require('../utils/validate');
const { getSettings } = require('../services/availability');

router.use(adminAuth);

// ---------- Agenda ----------
// GET /api/admin/appointments?date=2026-11-20  (ou ?from=...&to=...)
router.get('/appointments', async (req, res, next) => {
  try {
    const { date, from, to } = req.query;
    let where; let params;
    if (date) {
      if (!isValidDate(date)) return res.status(400).json({ error: 'Data inválida' });
      where = 'date = $1'; params = [date];
    } else if (from && to) {
      if (!isValidDate(from) || !isValidDate(to)) return res.status(400).json({ error: 'Período inválido' });
      where = 'date BETWEEN $1 AND $2'; params = [from, to];
    } else {
      return res.status(400).json({ error: 'Informe date ou from/to' });
    }
    const { rows } = await db.query(
      `SELECT id, service_id AS "serviceId", service_name AS "serviceName", price, date,
              start_min, end_min, client_name AS "clientName", client_phone AS "clientPhone", status
         FROM appointments WHERE ${where} ORDER BY date, start_min`,
      params
    );
    res.json(rows.map(({ start_min, end_min, ...a }) => ({ ...a, time: toHHMM(start_min), endTime: toHHMM(end_min) })));
  } catch (e) { next(e); }
});

// PATCH /api/admin/appointments/:id  { status: 'cancelado' | 'concluido' | 'confirmado' }
router.patch('/appointments/:id', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['confirmado', 'cancelado', 'concluido'].includes(status)) {
      return res.status(400).json({ error: 'Status inválido' });
    }
    if (!isId(req.params.id)) return res.status(400).json({ error: 'ID inválido' });
    const { rows } = await db.query(
      'UPDATE appointments SET status = $1 WHERE id = $2 RETURNING id, status',
      [status, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Agendamento não encontrado' });
    res.json(rows[0]);
  } catch (e) {
    if (e.code === '23P01') return res.status(409).json({ error: 'Já existe outro agendamento nesse horário' });
    next(e);
  }
});

// ---------- Bloqueios ----------
router.get('/blocks', async (req, res, next) => {
  try {
    const hasFrom = req.query.from && isValidDate(req.query.from);
    const { rows } = await db.query(
      `SELECT id, date, start_min AS "startMin", end_min AS "endMin", reason
         FROM blocks ${hasFrom ? 'WHERE date >= $1' : ''} ORDER BY date, start_min`,
      hasFrom ? [req.query.from] : []
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// POST { date, start: '14:00', end: '16:00', reason }  (sem start/end = dia inteiro)
router.post('/blocks', async (req, res, next) => {
  try {
    const { date, start, end, reason } = req.body;
    if (!isValidDate(date)) return res.status(400).json({ error: 'Data inválida' });
    const startMin = start ? toMin(start) : 0;
    const endMin = end ? toMin(end) : 1440;
    if (startMin === null || endMin === null || startMin >= endMin) {
      return res.status(400).json({ error: 'Período inválido' });
    }
    const { rows } = await db.query(
      `INSERT INTO blocks (date, start_min, end_min, reason) VALUES ($1, $2, $3, $4)
       RETURNING id, date, start_min AS "startMin", end_min AS "endMin", reason`,
      [date, startMin, endMin, reason || '']
    );
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
});

router.delete('/blocks/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ error: 'ID inválido' });
    await db.query('DELETE FROM blocks WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

// ---------- Serviços ----------
function validService({ name, duration, price }, partial = false) {
  if (!partial || name !== undefined) if (!name || !String(name).trim()) return 'Informe o nome';
  if (!partial || duration !== undefined) if (!Number.isInteger(duration) || duration < 5) return 'Duração inválida (mínimo 5 min)';
  if (!partial || price !== undefined) if (typeof price !== 'number' || price < 0) return 'Preço inválido';
  return null;
}

router.get('/services', async (req, res, next) => {
  try {
    const { rows } = await db.query('SELECT id, name, duration, price, active FROM services ORDER BY name');
    res.json(rows);
  } catch (e) { next(e); }
});

router.post('/services', async (req, res, next) => {
  try {
    const err = validService(req.body);
    if (err) return res.status(400).json({ error: err });
    const { name, duration, price } = req.body;
    const { rows } = await db.query(
      'INSERT INTO services (name, duration, price) VALUES ($1, $2, $3) RETURNING id, name, duration, price, active',
      [String(name).trim(), duration, price]
    );
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
});

router.put('/services/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ error: 'ID inválido' });
    const err = validService(req.body, true);
    if (err) return res.status(400).json({ error: err });
    const { name, duration, price, active } = req.body;
    const { rows } = await db.query(
      `UPDATE services SET name = COALESCE($1, name), duration = COALESCE($2, duration),
              price = COALESCE($3, price), active = COALESCE($4, active)
        WHERE id = $5 RETURNING id, name, duration, price, active`,
      [name ?? null, duration ?? null, price ?? null, active ?? null, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Serviço não encontrado' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

// Em vez de apagar, desativa (mantém o histórico dos agendamentos)
router.delete('/services/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ error: 'ID inválido' });
    await db.query('UPDATE services SET active = FALSE WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

// ---------- Configurações ----------
router.get('/settings', async (req, res, next) => {
  try { res.json(await getSettings()); } catch (e) { next(e); }
});

router.put('/settings', async (req, res, next) => {
  let client;
  try {
    const validationError = validateSettings(req.body || {});
    if (validationError) return res.status(400).json({ error: validationError });
    const { shopName, whatsappNumber, slotStep, minAdvanceMinutes, maxDaysAhead, week } = req.body || {};

    if (week !== undefined) {
      if (!Array.isArray(week)) return res.status(400).json({ error: 'Expediente inválido' });
      for (const d of week) {
        if (!d || typeof d.open !== 'boolean' || !Number.isInteger(d.weekday) || d.weekday < 0 || d.weekday > 6) {
          return res.status(400).json({ error: 'Dia da semana inválido' });
        }
        if (d.open && (toMin(d.start) === null || toMin(d.end) === null || toMin(d.start) >= toMin(d.end))) {
          return res.status(400).json({ error: `Horário inválido no dia ${d.weekday}` });
        }
        if ((d.breakStart || d.breakEnd) && (toMin(d.breakStart) === null || toMin(d.breakEnd) === null || toMin(d.breakStart) >= toMin(d.breakEnd))) {
          return res.status(400).json({ error: `Intervalo inválido no dia ${d.weekday}` });
        }
      }
    }

    client = await db.pool.connect();
    await client.query('BEGIN');
    await client.query(
      `UPDATE settings SET
         shop_name = COALESCE($1, shop_name),
         whatsapp_number = COALESCE($2, whatsapp_number),
         slot_step = COALESCE($3, slot_step),
         min_advance_minutes = COALESCE($4, min_advance_minutes),
         max_days_ahead = COALESCE($5, max_days_ahead)
       WHERE id = 1`,
      [
        shopName ?? null,
        whatsappNumber !== undefined ? String(whatsappNumber).replace(/\D/g, '') : null,
        slotStep ?? null, minAdvanceMinutes ?? null, maxDaysAhead ?? null,
      ]
    );
    for (const d of week || []) {
      await client.query(
        `INSERT INTO working_hours (weekday, open, start_time, end_time, break_start, break_end)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (weekday) DO UPDATE SET open = $2, start_time = $3, end_time = $4,
           break_start = $5, break_end = $6`,
        [d.weekday, !!d.open, d.start || '09:00', d.end || '19:00', d.breakStart || null, d.breakEnd || null]
      );
    }
    await client.query('COMMIT');
    res.json(await getSettings());
  } catch (e) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    next(e);
  } finally {
    if (client) client.release();
  }
});

module.exports = router;
