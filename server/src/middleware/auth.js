// Auth simple por API key: el cliente envía 'x-api-key' en cada petición.
// La clave vive en server/.env (fuera del repo); la del cliente ya es pública
// por diseño (VITE_API_KEY va embebida en el bundle).
function requireApiKey(req, res, next) {
  const provided = req.get('x-api-key') || req.query.key;
  if (!process.env.API_KEY) {
    return res.status(500).json({ error: 'API_KEY no configurada en el servidor.' });
  }
  if (!provided || provided !== process.env.API_KEY) {
    return res.status(401).json({ error: 'API key inválida o ausente.' });
  }
  next();
}

module.exports = { requireApiKey };
