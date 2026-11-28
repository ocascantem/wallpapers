const express = require('express');
const crypto = require('crypto');
const { readDb, writeDb } = require('../db');

const router = express.Router();

// Lista ordenada por createdAt desc (como orderBy('createdAt','desc') en Firestore)
router.get('/', (_req, res) => {
  const videos = readDb().videos
    .slice()
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  res.json(videos);
});

router.post('/', (req, res) => {
  const { name, filename, url, category, clockPosition, createdAt } = req.body || {};
  if (!filename) {
    return res.status(400).json({ error: 'filename es obligatorio.' });
  }
  const parsedDate = createdAt ? new Date(createdAt) : new Date();
  const video = {
    id: crypto.randomUUID(),
    name: name || filename,
    filename,
    url: url || null,
    category: category || 'anime',
    clockPosition: clockPosition || 'top-right',
    createdAt: (isNaN(parsedDate.getTime()) ? new Date() : parsedDate).toISOString()
  };
  const db = readDb();
  db.videos.push(video);
  writeDb(db);
  res.status(201).json(video);
});

// Actualización parcial (name, category, clockPosition) — equivale a updateDoc con merge
router.patch('/:id', (req, res) => {
  const db = readDb();
  const video = db.videos.find(v => v.id === req.params.id);
  if (!video) {
    return res.status(404).json({ error: 'Vídeo no encontrado.' });
  }
  for (const field of ['name', 'category', 'clockPosition']) {
    if (req.body && req.body[field] !== undefined) {
      video[field] = req.body[field];
    }
  }
  writeDb(db);
  res.json(video);
});

router.delete('/:id', (req, res) => {
  const db = readDb();
  const before = db.videos.length;
  db.videos = db.videos.filter(v => v.id !== req.params.id);
  if (db.videos.length === before) {
    return res.status(404).json({ error: 'Vídeo no encontrado.' });
  }
  writeDb(db);
  res.status(204).end();
});

// Borra todos los registros (los archivos de R2 los borra el cliente)
router.delete('/', (_req, res) => {
  const db = readDb();
  db.videos = [];
  writeDb(db);
  res.status(204).end();
});

module.exports = router;
