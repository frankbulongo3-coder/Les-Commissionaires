// Download OpenStreetMap raster tiles for Mabi's 8 big cities so delivery
// tracking keeps working without internet (offline maps).
//
// Run on any machine that can reach tile.openstreetmap.org (your PC or the
// cPanel server — NOT a sandbox with a restricted network):
//
//   npm run tiles:download                # all 8 cities, zooms 11–14
//   npm run tiles:download kinshasa,goma  # only some cities
//   MABI_TILE_ZOOMS=12,13,14 npm run tiles:download
//
// Output: offline-tiles/<city>/<z>/<x>/<y>.png + offline-tiles/manifest.json
// The server serves the packs at /offline-tiles/... and zips them at
// GET /api/offline-maps/<city>.zip. Re-running resumes (existing tiles are
// skipped). Tiles © OpenStreetMap contributors (ODbL).

import fs from 'node:fs';
import path from 'node:path';
import { CITY_BOXES, TILE_ZOOMS, TILES_DIR, tileRange, cityBounds } from '../server/offlineMaps.js';

const UA = 'MabiOfflineTiles/1.0 (+https://github.com/frankbulongo3-coder/Les-Commissionaires)';
const zooms = (process.env.MABI_TILE_ZOOMS || TILE_ZOOMS.join(','))
  .split(',').map(s => Number(s.trim())).filter(z => Number.isInteger(z));
const only = process.argv[2] ? process.argv[2].split(',').map(s => s.trim()) : null;
const boxes = only ? CITY_BOXES.filter(b => only.includes(b.slug)) : CITY_BOXES;

if (boxes.length === 0) {
  console.error('No matching city. Known slugs:', CITY_BOXES.map(b => b.slug).join(', '));
  process.exit(1);
}

async function fetchTile(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.ok) return Buffer.from(await r.arrayBuffer());
      if (r.status === 404) return null;
    } catch (e) {
      if (i === tries - 1) throw e;
    }
    await new Promise(s => setTimeout(s, 400 * (i + 1)));
  }
  return null;
}

const tasks = [];
for (const box of boxes) {
  for (const z of zooms) {
    const { xMin, xMax, yMin, yMax } = tileRange(box, z);
    for (let x = xMin; x <= xMax; x++) {
      for (let y = yMin; y <= yMax; y++) tasks.push({ box, z, x, y });
    }
  }
}

console.log(`Downloading ${tasks.length} tiles for ${boxes.length} cit${boxes.length > 1 ? 'ies' : 'y'} (zooms ${zooms.join(', ')})`);
console.log(`Target: ${TILES_DIR}`);

let done = 0, saved = 0, skipped = 0, failed = 0;
let idx = 0;
async function worker() {
  while (idx < tasks.length) {
    const t = tasks[idx++];
    const file = path.join(TILES_DIR, t.box.slug, String(t.z), String(t.x), `${t.y}.png`);
    if (fs.existsSync(file) && fs.statSync(file).size > 0) {
      skipped++;
    } else {
      try {
        const buf = await fetchTile(`https://tile.openstreetmap.org/${t.z}/${t.x}/${t.y}.png`);
        if (buf && buf.length > 0) {
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, buf);
          saved++;
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
    }
    done++;
    if (done % 200 === 0 || done === tasks.length) {
      console.log(`  ${done}/${tasks.length} (saved ${saved}, skipped ${skipped}, failed ${failed})`);
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));

// Refresh the manifest from whatever is on disk (all cities).
const cities = CITY_BOXES.map(box => {
  let tiles = 0, size = 0;
  const base = path.join(TILES_DIR, box.slug);
  if (fs.existsSync(base)) {
    for (const z of fs.readdirSync(base)) {
      const zd = path.join(base, z);
      if (!fs.statSync(zd).isDirectory()) continue;
      for (const x of fs.readdirSync(zd)) {
        const xd = path.join(zd, x);
        if (!fs.statSync(xd).isDirectory()) continue;
        for (const f of fs.readdirSync(xd)) {
          tiles++;
          size += fs.statSync(path.join(xd, f)).size;
        }
      }
    }
  }
  return { slug: box.slug, name: box.name, center: box.center, bounds: cityBounds(box), tiles, sizeBytes: size };
});

fs.mkdirSync(TILES_DIR, { recursive: true });
fs.writeFileSync(
  path.join(TILES_DIR, 'manifest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), zooms: TILE_ZOOMS, source: 'https://tile.openstreetmap.org', cities }, null, 2)
);

console.log('Done. Packs on disk:');
for (const c of cities) console.log(`  ${c.name}: ${c.tiles} tiles (${(c.sizeBytes / 1048576).toFixed(1)} MB)`);
