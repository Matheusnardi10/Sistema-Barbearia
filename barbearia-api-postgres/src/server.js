require('dotenv').config();
const db = require('./db');
const app = require('./app');

const PORT = process.env.PORT || 3000;

db.query('SELECT 1')
  .then(() => app.listen(PORT, () => console.log(`API rodando em http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Falha ao conectar no PostgreSQL:', err.message);
    console.error('Confira o .env (senha, usuário, nome do banco) e se o serviço do Postgres está rodando.');
    process.exit(1);
  });
