// Almacenamiento en JSON local (sustituye a Firestore).
// Lectura fresca en cada acceso (fichero pequeño); escritura atómica (tmp + rename).
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function readDb() {
  if (!fs.existsSync(DB_FILE)) {
    return { videos: [], settings: {} };
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (err) {
    console.error('[db] Error leyendo db.json:', err);
    return { videos: [], settings: {} };
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

module.exports = { readDb, writeDb };
