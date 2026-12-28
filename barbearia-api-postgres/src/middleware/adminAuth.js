// Proteção simples para as rotas do painel: o front envia o header x-admin-key.
// (Na fase 2 dá para trocar por login com JWT.)
module.exports = function adminAuth(req, res, next) {
  const key = req.header('x-admin-key');
  if (!process.env.ADMIN_KEY || key !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Não autorizado' });
  }
  next();
};
