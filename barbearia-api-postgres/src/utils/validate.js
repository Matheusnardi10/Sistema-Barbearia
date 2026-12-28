// ID numérico (SERIAL do PostgreSQL)
const isId = (v) => /^\d{1,9}$/.test(String(v ?? ''));
module.exports = { isId };
