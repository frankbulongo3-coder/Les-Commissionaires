// Supabase (Postgres) storage adapter for Mabi.
//
// When SUPABASE_URL + SUPABASE_SERVICE_KEY are set, the whole database lives
// in Supabase Postgres tables (one row per record, the full record kept in a
// `data` jsonb column, with user_id / entry_date indexed for queries).
// Otherwise db.js transparently falls back to the local JSON file, so Mabi
// keeps working with zero configuration (tests, offline cPanel, ...).
//
// Uses the PostgREST API directly via fetch — no extra dependency needed.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Minimal .env loader (project root). Real environment variables always win,
// so cPanel / Vercel settings take precedence over the local .env file.
try {
  const envPath = path.join(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) {
        process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
      }
    }
  }
} catch { /* ignore — environment may be read-only */ }

const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || '';

export const supabaseEnabled = Boolean(url && key);

// In-memory collection name -> Postgres table name.
export const TABLES = {
  users: 'users',
  foods: 'foods',
  recipes: 'recipes',
  exercises: 'exercises',
  diaryEntries: 'diary_entries',
  waterEntries: 'water_entries',
  weightEntries: 'weight_entries',
  exerciseLogs: 'exercise_logs',
  plannerItems: 'planner_items',
  favorites: 'favorites',
  subscriptions: 'subscriptions',
  dayNotes: 'day_notes',
  stores: 'stores',
  storeProducts: 'store_products',
  orders: 'orders',
  couriers: 'couriers',
  settings: 'settings',
  deliveries: 'deliveries'
};

// Most records carry an `id`. Favorites ({userId, foodId}) and day notes
// ({userId, date}) do not — derive a stable row id for them.
export function rowId(collection, rec) {
  if (rec && rec.id) return rec.id;
  if (collection === 'favorites') return `fav:${rec.userId}:${rec.foodId}`;
  if (collection === 'dayNotes') return `note:${rec.userId}:${rec.date}`;
  return `${collection}:${rec?.userId || ''}:${rec?.date || rec?.foodId || ''}`;
}

function toRow(collection, rec) {
  return {
    id: rowId(collection, rec),
    user_id: rec.userId || rec.ownerId || (collection === 'users' ? rec.id : null) || null,
    entry_date: rec.date || null,
    data: rec,
    updated_at: new Date().toISOString()
  };
}

async function request(pathname, { method = 'GET', body, prefer } = {}) {
  const res = await fetch(`${url}/rest/v1/${pathname}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!res.ok) {
    throw new Error(`Supabase ${method} ${pathname.split('?')[0]} -> HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const PAGE = 1000;

async function fetchAll(table, select) {
  const out = [];
  for (let offset = 0; ; offset += PAGE) {
    const rows = await request(`${table}?select=${select}&limit=${PAGE}&offset=${offset}`);
    const batch = rows || [];
    out.push(...batch);
    if (batch.length < PAGE) break;
  }
  return out;
}

/** Load every collection + meta from Supabase into the in-memory shape. */
export async function loadFromSupabase(collections) {
  const db = { meta: null };
  for (const c of collections) db[c] = [];
  for (const [collection, table] of Object.entries(TABLES)) {
    const rows = await fetchAll(table, 'id,data');
    db[collection] = rows.map(r => r.data);
  }
  const metaRows = await request('app_meta?select=data&id=eq.main');
  db.meta = metaRows && metaRows[0] ? metaRows[0].data : null;
  return db;
}

/** Upsert all current records; delete rows that no longer exist. */
export async function syncToSupabase(db) {
  if (!supabaseEnabled) return;
  for (const [collection, table] of Object.entries(TABLES)) {
    const records = Array.isArray(db[collection]) ? db[collection] : [];
    if (records.length) {
      const rows = records.map(r => toRow(collection, r));
      for (let i = 0; i < rows.length; i += 200) {
        await request(table, {
          method: 'POST',
          body: rows.slice(i, i + 200),
          prefer: 'resolution=merge-duplicates,return=minimal'
        });
      }
    }
    const current = await fetchAll(table, 'id');
    const keep = new Set(records.map(r => rowId(collection, r)));
    const stale = current.map(r => r.id).filter(id => !keep.has(id));
    for (let i = 0; i < stale.length; i += 200) {
      const list = stale.slice(i, i + 200).map(s => encodeURIComponent(s)).join(',');
      await request(`${table}?id=in.(${list})`, { method: 'DELETE' });
    }
  }
  await request('app_meta', {
    method: 'POST',
    body: [{ id: 'main', data: db.meta, updated_at: new Date().toISOString() }],
    prefer: 'resolution=merge-duplicates,return=minimal'
  });
}
