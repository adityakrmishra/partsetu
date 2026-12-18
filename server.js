import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './src/db.js';
import { createService } from './src/service.js';
import { createApp } from './src/http.js';

const root = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || join(root, 'data');
mkdirSync(dataDir, { recursive: true });

const streams = new Map();
const service = createService(openDb(join(dataDir, 'partsetu.db')), {
  waveMs: Number(process.env.WAVE_SECONDS || 60) * 1000,
  onChange: (worldId) => {
    for (const res of streams.get(worldId) ?? []) res.write('data: changed\n\n');
  },
});

setInterval(() => {
  try {
    service.tick();
  } catch (error) {
    console.error(error);
  }
}, 1000);

const port = Number(process.env.PORT || 3000);
createApp({ service, publicDir: join(root, 'public'), streams }).listen(port, () => {
  console.log(`PartSetu is running at http://localhost:${port}`);
});
