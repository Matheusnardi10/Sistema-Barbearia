require('dotenv').config();
const { Pool, types } = require('pg');

// DATE volta como texto 'YYYY-MM-DD' (e não como objeto Date, que traria problemas de fuso)
types.setTypeParser(1082, (v) => v);
// NUMERIC (preços) volta como número
types.setTypeParser(1700, (v) => parseFloat(v));

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'barbearia',
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
