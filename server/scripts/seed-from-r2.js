// Recupera los metadatos de los vídeos listando el bucket de R2.
// Los metadatos originales (Firestore) se perdieron con el proyecto de Firebase;
// este script reconstruye la biblioteca a partir de los archivos que siguen en R2.
// Uso: node scripts/seed-from-r2.js  (requiere node_modules del proyecto padre)
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');

const DB_FILE = path.join(__dirname, '..', 'data', 'db.json');

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
  }
});

async function listAllObjects(bucket) {
  const objects = [];
  let token;
  do {
    const res = await s3.send(new ListObjectsV2Command({
      Bucket: bucket,
      ContinuationToken: token
    }));
    for (const obj of res.Contents || []) {
      objects.push(obj);
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return objects;
}

async function main() {
  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket) {
    throw new Error('R2_BUCKET_NAME no configurado en server/.env');
  }

  const objects = await listAllObjects(bucket);
  const videos = objects
    .filter(obj => obj.Key && /\.(mp4|webm|mov|avi|mkv)$/i.test(obj.Key))
    .map(obj => ({
      id: crypto.randomUUID(),
      name: obj.Key.replace(/\.[^.]+$/, ''),
      filename: obj.Key,
      url: null,
      category: 'all',
      clockPosition: 'top-right',
      createdAt: (obj.LastModified || new Date()).toISOString()
    }));

  // Merge: conserva los registros ya existentes en db.json
  const db = fs.existsSync(DB_FILE)
    ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))
    : { videos: [], settings: {} };
  const existing = new Set(db.videos.map(v => v.filename));
  const nuevos = videos.filter(v => !existing.has(v.filename));
  db.videos = db.videos.concat(nuevos);

  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));

  console.log(`[seed] Objetos en R2: ${objects.length}`);
  console.log(`[seed] Vídeos nuevos añadidos: ${nuevos.length} (total en db.json: ${db.videos.length})`);
}

main().catch(err => {
  console.error('[seed] Error:', err);
  process.exit(1);
});
