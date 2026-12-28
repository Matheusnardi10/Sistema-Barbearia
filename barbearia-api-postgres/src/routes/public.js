const router = require('express').Router();
const db = require('../db');
const { getSettings, getAvailableSlots } = require('../services/availability');
const { toMin, toHHMM, isValidDate } = require('../utils/time');
const { isId } = require('../utils/validate');

async function findActiveService(id) {
  const { rows } = await db.query('SELECT * FROM services WHERE id = $1 AND active = TRUE', [id]);
  return rows[0] || null;
}

// Dados públicos da barbearia
router.get('/shop', async (req, res, next) => {
  try {
    const s = await getSettings();
    res.json({
      shopName: s.shopName,
      maxDaysAhead: s.maxDaysAhead,
      week: s.week.map(({ weekday, open, start, end }) => ({ weekday, open, start, end })),
    });
  } catch (e) { next(e); }
});

// Serviços ativos
router.get('/services', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT id, name, duration, price FROM services WHERE active = TRUE ORDER BY name'
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// Horários livres: GET /api/availability?date=2026-11-20&serviceId=1
router.get('/availability', async (req, res, next) => {
  try {
    const { date, serviceId } = req.query;
    if (!isValidDate(date)) return res.status(400).json({ error: 'Data inválida (use YYYY-MM-DD)' });
    if (!isId(serviceId)) return res.status(400).json({ error: 'Serviço inválido' });

    const service = await findActiveService(serviceId);
    if (!service) return res.status(404).json({ error: 'Serviço não encontrado' });

    const slots = await getAvailableSlots(date, service);
    res.json({ date, serviceId: service.id, duration: service.duration, slots });
  } catch (e) { next(e); }
});

// Criar agendamento
router.post('/appointments', async (req, res, next) => {
  try {
    const { serviceId, date, time, clientName } = req.body;
    const clientPhone = String(req.body.clientPhone || '').replace(/\D/g, '');

    if (!isId(serviceId)) return res.status(400).json({ error: 'Serviço inválido' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'Data inválida' });
    if (toMin(time) === null) return res.status(400).json({ error: 'Horário inválido (use HH:MM)' });
    if (!clientName || clientName.trim().length < 2) return res.status(400).json({ error: 'Informe seu nome' });
    if (clientPhone.length < 10 || clientPhone.length > 13) return res.status(400).json({ error: 'Telefone inválido' });

    const service = await findActiveService(serviceId);
    if (!service) return res.status(404).json({ error: 'Serviço não encontrado' });

    // Revalida no servidor: o horário ainda precisa estar livre
    const settings = await getSettings();
    const slots = await getAvailableSlots(date, service, settings);
    if (!slots.includes(time)) {
      return res.status(409).json({ error: 'Esse horário não está mais disponível. Escolha outro.' });
    }

    const startMin = toMin(time);
    let appointment;
    try {
      const { rows } = await db.query(
        `INSERT INTO appointments
           (service_id, service_name, price, date, start_min, end_min, client_name, client_phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, service_name, date, start_min, end_min, client_name`,
        [service.id, service.name, service.price, date, startMin, startMin + service.duration, clientName.trim(), clientPhone]
      );
      appointment = rows[0];
    } catch (err) {
      // 23P01 = horários sobrepostos (regra do banco); 23505 = duplicado
      if (err.code === '23P01' || err.code === '23505') {
        return res.status(409).json({ error: 'Esse horário acabou de ser reservado. Escolha outro.' });
      }
      throw err;
    }

    const [y, m, d] = date.split('-');
    const text = `Olá! Agendei *${service.name}* para ${d}/${m}/${y} às ${time}. Meu nome é ${appointment.client_name}.`;
    const whatsappUrl = settings.whatsappNumber
      ? `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(text)}`
      : null;

    res.status(201).json({
      id: appointment.id,
      serviceName: appointment.service_name,
      date,
      time: toHHMM(appointment.start_min),
      endTime: toHHMM(appointment.end_min),
      whatsappUrl,
    });
  } catch (e) { next(e); }
});

module.exports = router;
