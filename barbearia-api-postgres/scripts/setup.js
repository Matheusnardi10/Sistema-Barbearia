// Cria as tabelas (schema.sql) e popula dados de exemplo se estiver vazio.
const fs = require('fs');
const path = require('path');
const db = require('../src/db');

(async () => {
  try {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
    await db.query(sql);
    console.log('Tabelas criadas/verificadas');

    const { rows: [{ count: nServices }] } = await db.query('SELECT COUNT(*)::int AS count FROM services');
    if (nServices === 0) {
      await db.query(
        `INSERT INTO services (name, duration, price) VALUES
           ('Corte', 30, 40), ('Barba', 30, 30), ('Corte + Barba', 60, 65)`
      );
      console.log('Serviços de exemplo criados');
    }

    await db.query(`INSERT INTO settings (id, shop_name) VALUES (1, 'Minha Barbearia') ON CONFLICT (id) DO NOTHING`);

    const { rows: [{ count: nDays }] } = await db.query('SELECT COUNT(*)::int AS count FROM working_hours');
    if (nDays === 0) {
      // Terça a sábado, 09:00-19:00 (sábado até 17:00), almoço 12:00-13:00. Domingo e segunda fechado.
      for (let weekday = 0; weekday <= 6; weekday++) {
        await db.query(
          `INSERT INTO working_hours (weekday, open, start_time, end_time, break_start, break_end)
           VALUES ($1, $2, '09:00', $3, '12:00', '13:00')`,
          [weekday, weekday >= 2, weekday === 6 ? '17:00' : '19:00']
        );
      }
      console.log('Expediente padrão criado');
    }
    console.log('Pronto! Agora rode: npm run dev');
  } catch (err) {
    console.error('Erro no setup:', err.message);
    process.exitCode = 1;
  } finally {
    await db.pool.end();
  }
})();
