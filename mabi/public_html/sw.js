/* Mabi service worker — offline app shell + offline map tiles.
 *
 * - Map tiles (OpenStreetMap or the bundled /offline-tiles packs): cache-first,
 *   so downloaded cities keep rendering with no signal.
 * - Page navigations: network-first, cached index.html as offline fallback.
 * - Hashed static assets: cache-first.
 * - /api calls: network only (live data is never served stale from cache).
 *
 * Bump VERSION when this file changes so old caches are dropped on activate.
 */
const VERSION = 'v1';
const TILE_CACHE = `mabi-tiles-${VERSION}`;
const SHELL_CACHE = `mabi-shell-${VERSION}`;
const KEEP = [TILE_CACHE, SHELL_CACHE];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => !KEEP.includes(n)).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

function isTileRequest(url) {
  return url.includes('tile.openstreetmap.org') || url.includes('/offline-tiles/');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  const sameOrigin = url.startsWith(self.location.origin);

  // Live API data always comes from the network.
  if (sameOrigin && url.includes('/api/')) return;

  if (isTileRequest(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(TILE_CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') {
        try { await cache.put(req, res.clone()); } catch { /* quota */ }
      }
      return res;
    })());
    return;
  }

  // Navigations: fresh HTML when online, cached shell when offline.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        const cache = await caches.open(SHELL_CACHE);
        try { await cache.put('/index.html', res.clone()); } catch { /* ignore */ }
        return res;
      } catch {
        const cache = await caches.open(SHELL_CACHE);
        const hit = await cache.match('/index.html');
        if (hit) return hit;
        throw new Error('You are offline and no cached app shell is available.');
      }
    })());
    return;
  }

  // Same-origin static assets (hashed JS/CSS/images): cache-first.
  if (sameOrigin) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) {
        try { await cache.put(req, res.clone()); } catch { /* quota */ }
      }
      return res;
    })());
  }
});
