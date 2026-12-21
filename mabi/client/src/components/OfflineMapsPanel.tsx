import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, MapPin, Package, Trash2, Wifi, WifiOff, X } from 'lucide-react';
import { api, type OfflineMapsManifest } from '../lib/api';
import { useLang } from '../i18n';
import { ghostBtn, primaryBtn } from './ui';
import {
  CITY_TILE_BOXES, TILE_CACHE_NAME, TILE_ZOOMS, countTiles, formatBytes,
  tileUrlsForCity, type CityTileBox, type TileSource
} from '../lib/cityTiles';

const SAVED_KEY = 'mabi_offline_cities_v1';

function loadSaved(): Record<string, boolean> {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    if (Array.isArray(raw)) return Object.fromEntries(raw.map((s: string) => [s, true]));
  } catch { /* ignore */ }
  return {};
}

function persistSaved(saved: Record<string, boolean>) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(Object.keys(saved).filter(k => saved[k])));
  } catch { /* private mode */ }
}

/**
 * Offline maps manager: download a big city's map tiles (zoom 11–14) into the
 * browser cache so courier/customer tracking keeps working without signal.
 * Tiles come from the server's bundled packs when they exist, otherwise
 * straight from OpenStreetMap. The service worker (sw.js) serves the cache.
 */
export const OfflineMapsPanel: React.FC = () => {
  const { t } = useLang();
  const [manifest, setManifest] = useState<OfflineMapsManifest | null>(null);
  const [saved, setSaved] = useState<Record<string, boolean>>(() => loadSaved());
  const [progress, setProgress] = useState<Record<string, { done: number; total: number }>>({});
  const [online, setOnline] = useState<boolean>(() => navigator.onLine);
  const [usage, setUsage] = useState<string | null>(null);
  const abortRef = useRef<Record<string, AbortController>>({});

  const refreshUsage = useCallback(async () => {
    try {
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        if (est.usage != null) setUsage(formatBytes(est.usage));
      }
    } catch { /* unsupported */ }
  }, []);

  useEffect(() => {
    let alive = true;
    api.offlineMaps()
      .then(res => { if (alive) setManifest(res as OfflineMapsManifest); })
      .catch(() => { /* panel still works with the built-in city boxes */ });
    void refreshUsage();
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      alive = false;
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [refreshUsage]);

  const zooms = manifest?.zooms?.length ? manifest.zooms : TILE_ZOOMS;
  const packOf = useCallback((slug: string) =>
    manifest?.cities?.find(c => c.slug === slug), [manifest]);

  const downloadCity = useCallback(async (box: CityTileBox) => {
    if (progress[box.slug]) return;
    const pack = packOf(box.slug);
    const source: TileSource = pack && pack.tiles > 0 ? 'local' : 'osm';
    const urls = tileUrlsForCity(box, source, zooms);
    const total = urls.length;
    const controller = new AbortController();
    abortRef.current[box.slug] = controller;
    setProgress(p => ({ ...p, [box.slug]: { done: 0, total } }));

    let cache: Cache | null = null;
    try { if ('caches' in window) cache = await caches.open(TILE_CACHE_NAME); } catch { cache = null; }

    let done = 0;
    const queue = [...urls];
    const worker = async () => {
      while (queue.length > 0) {
        if (controller.signal.aborted) return;
        const url = queue.shift() as string;
        let ok = false;
        try {
          const res = await fetch(url, { signal: controller.signal });
          if (res.ok) {
            ok = true;
            if (cache) { try { await cache.put(url, res.clone()); } catch { /* quota */ } }
          }
        } catch (e) {
          if ((e as Error).name === 'AbortError') return;
          try {
            // Opaque fallback (e.g. CORS-less CDN): still cacheable.
            const res2 = await fetch(url, { mode: 'no-cors', signal: controller.signal });
            if (cache) { try { await cache.put(url, res2.clone()); } catch { /* quota */ } }
            ok = true;
          } catch { /* offline — leave for a later retry */ }
        }
        void ok;
        done++;
        setProgress(p => (p[box.slug] ? { ...p, [box.slug]: { done, total } } : p));
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));

    if (!controller.signal.aborted) {
      setSaved(s => {
        const next = { ...s, [box.slug]: true };
        persistSaved(next);
        return next;
      });
    }
    setProgress(p => { const next = { ...p }; delete next[box.slug]; return next; });
    delete abortRef.current[box.slug];
    void refreshUsage();
  }, [packOf, progress, zooms, refreshUsage]);

  const cancelDownload = useCallback((slug: string) => {
    abortRef.current[slug]?.abort();
  }, []);

  const clearCity = useCallback(async (box: CityTileBox) => {
    try {
      const cache = await caches.open(TILE_CACHE_NAME);
      for (const url of tileUrlsForCity(box, 'local', zooms)) {
        await cache.delete(new URL(url, window.location.href).href).catch(() => false);
      }
      for (const url of tileUrlsForCity(box, 'osm', zooms)) {
        await cache.delete(url).catch(() => false);
      }
    } catch { /* no cache storage available */ }
    setSaved(s => {
      const next = { ...s };
      delete next[box.slug];
      persistSaved(next);
      return next;
    });
    void refreshUsage();
  }, [zooms, refreshUsage]);

  return (
    <section className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-black text-leaf-950 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-leaf-600" /> {t('offline.title')}
        </h2>
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full ${
          online ? 'bg-emerald-50/90 text-emerald-700' : 'bg-amber-50/90 text-amber-700'
        }`}>
          {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {online ? t('offline.online') : t('offline.noConnection')}
        </span>
      </div>
      <p className="mt-1.5 text-sm text-slate-500">{t('offline.desc')}</p>

      <div className="mt-4 grid sm:grid-cols-2 gap-3">
        {CITY_TILE_BOXES.map(box => {
          const pack = packOf(box.slug);
          const bundled = !!(pack && pack.tiles > 0);
          const tiles = bundled ? pack!.tiles : countTiles(box, zooms);
          const size = bundled ? formatBytes(pack!.sizeBytes) : `≈ ${formatBytes(tiles * 15000)}`;
          const isSaved = !!saved[box.slug];
          const prog = progress[box.slug];
          return (
            <div key={box.slug} className="rounded-2xl border border-leaf-100 bg-leaf-50/90 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-leaf-950">{box.name}</span>
                {bundled ? (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">{t('offline.bundled')}</span>
                ) : isSaved ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {t('offline.saved')}
                  </span>
                ) : (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200/90 text-slate-500">{t('offline.notDownloaded')}</span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {t('offline.tiles', { n: tiles.toLocaleString() })} · {size} · z{zooms[0]}–{zooms[zooms.length - 1]}
              </p>

              {prog ? (
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-leaf-800">
                    <span>{t('offline.downloading')} {prog.total ? Math.round((prog.done / prog.total) * 100) : 0}%</span>
                    <button onClick={() => cancelDownload(box.slug)} className="inline-flex items-center gap-1 text-red-600 hover:text-red-700">
                      <X className="w-3.5 h-3.5" /> {prog.done}/{prog.total}
                    </button>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-leaf-100 overflow-hidden">
                    <div
                      className="h-full bg-leaf-600 transition-all"
                      style={{ width: `${prog.total ? Math.round((prog.done / prog.total) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button onClick={() => void downloadCity(box)} className={`${primaryBtn} !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5`}>
                    <Download className="w-3.5 h-3.5" /> {t('offline.download')}
                  </button>
                  {bundled && (
                    <a href={`api/offline-maps/${box.slug}.zip`} className={`${ghostBtn} !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5`}>
                      <Package className="w-3.5 h-3.5" /> {t('offline.zip')}
                    </a>
                  )}
                  {isSaved && (
                    <button onClick={() => void clearCity(box)} className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700">
                      <Trash2 className="w-3.5 h-3.5" /> {t('offline.clear')}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-slate-400">
        {t('offline.note')}
        {usage && <> · {t('offline.storage')} : {usage}</>}
      </p>
    </section>
  );
};
