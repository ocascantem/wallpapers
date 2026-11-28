const express = require('express');
const { readDb, writeDb } = require('../db');

const router = express.Router();

router.get('/', (_req, res) => {
  res.json(readDb().settings || {});
});

// Merge parcial (equivale a setDoc(..., { merge: true }))
router.patch('/', (req, res) => {
  const db = readDb();
  db.settings = { ...(db.settings || {}), ...(req.body || {}) };
  writeDb(db);
  res.json(db.settings);
});

module.exports = router;
