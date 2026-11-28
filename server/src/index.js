// API REST de WallpapersLive — sustituye al acceso directo a Firestore
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { requireApiKey } = require('./middleware/auth');
const videosRouter = require('./routes/videos');
const settingsRouter = require('./routes/settings');

const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' }));

// Health check sin auth (para nginx/monitorización)
app.get('/health', (_req, res) => res.json({ ok: true }));

// Todo lo demás requiere la API key
app.use(requireApiKey);
app.use('/videos', videosRouter);
app.use('/settings', settingsRouter);

// Manejador de errores central
app.use((err, _req, res, _next) => {
  console.error('[api] Error:', err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

const PORT = process.env.PORT || 8006;
app.listen(PORT, '127.0.0.1', () => {
  console.log(`[api] WallpapersLive API escuchando en 127.0.0.1:${PORT}`);
});
