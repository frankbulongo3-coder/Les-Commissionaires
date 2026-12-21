// Supabase-mode integration test.
// Runs the real Mabi server against a local mock of the Supabase PostgREST
// API and verifies: seeding into Supabase on first boot, write-through sync
// of mutations, and reload-from-Supabase after a restart (no re-seeding).
// Run with: npm run test:supabase

import http from 'http';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';

const results = [];
function check(name, cond, extra = '') {
  results.push({ name, pass: !!cond });
  console.log(`  ${cond ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- mock PostgREST ----------
const tables = new Map();
const table = n => { if (!tables.has(n)) tables.set(n, new Map()); return tables.get(n); };

const mock = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const m = u.pathname.match(/^\/rest\/v1\/([a-z_]+)$/);
  const send = (code, obj) => {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(obj === undefined ? '' : JSON.stringify(obj));
  };
  if (!m) return send(404, { message: 'not found' });
  const name = m[1];
  if (req.method === 'GET') {
    let rows = [...table(name).values()];
    const idEq = u.searchParams.get('id');
    if (idEq && idEq.startsWith('eq.')) rows = rows.filter(r => r.id === idEq.slice(3));
    const select = (u.searchParams.get('select') || '').split(',').filter(Boolean);
    const limit = Number(u.searchParams.get('limit') || 1000);
    const offset = Number(u.searchParams.get('offset') || 0);
    rows = rows.slice(offset, offset + limit).map(r => {
      const o = {};
      for (const k of (select.length ? select : Object.keys(r))) if (k in r) o[k] = r[k];
      return o;
    });
    return send(200, rows);
  }
  let body = '';
  req.on('data', c => body += c);
  req.on('end', () => {
    if (req.method === 'POST') {
      for (const r of JSON.parse(body || '[]')) table(name).set(r.id, r);
      return send(201);
    }
    if (req.method === 'DELETE') {
      const spec = u.searchParams.get('id') || '';
      const inner = spec.startsWith('in.(') ? spec.slice(4, -1) : '';
      for (const id of inner.split(',').filter(Boolean)) {
        table(name).delete(id.replace(/^"|"$/g, ''));
      }
      return send(200);
    }
    send(405);
  });
});
await new Promise(r => mock.listen(0, '127.0.0.1', r));
const mockPort = mock.address().port;
console.log(`Mock PostgREST listening on 127.0.0.1:${mockPort}`);

// ---------- spawn the real Mabi server ----------
const PORT = 5299;
const BASE = `http://127.0.0.1:${PORT}`;
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let child = null;

function startServer() {
  child = spawn(process.execPath, ['server/index.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      SUPABASE_URL: `http://127.0.0.1:${mockPort}`,
      SUPABASE_SERVICE_KEY: 'test-service-key',
      MABI_JWT_SECRET: 'test-secret'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stderr.on('data', d => process.stderr.write(`[server] ${d}`));
}
async function stopServer() {
  if (!child) return;
  const exited = new Promise(r => child.once('exit', r));
  child.kill('SIGTERM');
  await Promise.race([exited, sleep(3000)]);
  child = null;
}
async function waitHealth(timeoutMs = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return await r.json();
    } catch { /* not up yet */ }
    await sleep(300);
  }
  throw new Error('server did not become healthy');
}
async function waitFor(fn, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (fn()) return true;
    await sleep(250);
  }
  return fn();
}
const payload = h => h.data || h;

try {
  startServer();
  const h1 = payload(await waitHealth());
  check('health reports storage=supabase', h1.storage === 'supabase', `storage=${h1.storage}`);
  check('boot seeded 49 foods', h1.counts?.foods === 49, `foods=${h1.counts?.foods}`);
  check('foods synced into Supabase tables', await waitFor(() => table('foods').size === 49), `mock foods=${table('foods').size}`);
  check('recipes synced (6)', table('recipes').size === 6, `mock recipes=${table('recipes').size}`);
  check('market stores synced (8)', await waitFor(() => table('stores').size === 8), `mock stores=${table('stores').size}`);

  const reg = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Supabase Test', email: 'sb-test@mabi.local', password: 'password123' })
  });
  check('register works in Supabase mode', reg.ok, `HTTP ${reg.status}`);
  check('user synced into Supabase users table', await waitFor(() => table('users').size === 1), `mock users=${table('users').size}`);

  await stopServer();
  startServer();
  const h2 = payload(await waitHealth());
  check('after restart: foods still 49 (no re-seed)', h2.counts?.foods === 49, `foods=${h2.counts?.foods}`);
  check('after restart: user reloaded from Supabase', h2.counts?.users === 1, `users=${h2.counts?.users}`);
  check('mock foods unchanged (49)', table('foods').size === 49, `mock foods=${table('foods').size}`);

  const login = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'sb-test@mabi.local', password: 'password123' })
  });
  check('login works after restart (data came from Supabase)', login.ok, `HTTP ${login.status}`);
} catch (err) {
  check(`suite completed (${err.message})`, false);
} finally {
  await stopServer();
  mock.close();
}

const failed = results.filter(r => !r.pass).length;
console.log(`\nSupabase-mode test: ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
