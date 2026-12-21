// Offline map tile packs for the 8 big cities Mabi serves.
// Keep CITY_TILE_BOXES in sync with server/offlineMaps.js (same boxes are
// used by scripts/download-map-tiles.mjs on the server side).

export interface CityTileBox {
  slug: string;
  name: string;
  center: [number, number];
  halfLat: number;
  halfLon: number;
}

export const TILE_ZOOMS = [11, 12, 13, 14];

export const CITY_TILE_BOXES: CityTileBox[] = [
  { slug: 'kinshasa', name: 'Kinshasa', center: [-4.4419, 15.2663], halfLat: 0.17, halfLon: 0.25 },
  { slug: 'lubumbashi', name: 'Lubumbashi', center: [-11.6876, 27.5026], halfLat: 0.13, halfLon: 0.16 },
  { slug: 'likasi', name: 'Likasi', center: [-10.9811, 26.7332], halfLat: 0.09, halfLon: 0.12 },
  { slug: 'kolwezi', name: 'Kolwezi', center: [-10.7169, 25.4677], halfLat: 0.10, halfLon: 0.13 },
  { slug: 'goma', name: 'Goma', center: [-1.6792, 29.2228], halfLat: 0.10, halfLon: 0.13 },
  { slug: 'beni', name: 'Beni', center: [0.4953, 29.4675], halfLat: 0.09, halfLon: 0.12 },
  { slug: 'bukavu', name: 'Bukavu', center: [-2.5083, 28.8608], halfLat: 0.10, halfLon: 0.14 },
  { slug: 'bunia', name: 'Bunia', center: [1.5667, 30.2500], halfLat: 0.09, halfLon: 0.12 }
];

export const TILE_CACHE_NAME = 'mabi-tiles-v1';

export function slugForCity(name: string | null | undefined): string | null {
  if (!name) return null;
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const n = norm(name);
  return CITY_TILE_BOXES.find(b => norm(b.name) === n)?.slug ?? null;
}

/** Slippy-map tile range covering a city's bounding box at zoom z. */
export function tileRange(box: CityTileBox, z: number) {
  const [lat, lng] = box.center;
  const minLat = lat - box.halfLat, maxLat = lat + box.halfLat;
  const minLng = lng - box.halfLon, maxLng = lng + box.halfLon;
  const n = 2 ** z;
  const xFor = (lo: number) => Math.floor(((lo + 180) / 360) * n);
  const yFor = (la: number) => {
    const r = (la * Math.PI) / 180;
    return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  };
  return { xMin: xFor(minLng), xMax: xFor(maxLng), yMin: yFor(maxLat), yMax: yFor(minLat) };
}

export function countTiles(box: CityTileBox, zooms: number[] = TILE_ZOOMS): number {
  let total = 0;
  for (const z of zooms) {
    const r = tileRange(box, z);
    total += (r.xMax - r.xMin + 1) * (r.yMax - r.yMin + 1);
  }
  return total;
}

export type TileSource = 'local' | 'osm';

/** Every tile URL needed to cover a city at the given zooms. */
export function tileUrlsForCity(box: CityTileBox, source: TileSource, zooms: number[] = TILE_ZOOMS): string[] {
  const urls: string[] = [];
  for (const z of zooms) {
    const r = tileRange(box, z);
    for (let x = r.xMin; x <= r.xMax; x++) {
      for (let y = r.yMin; y <= r.yMax; y++) {
        urls.push(source === 'local'
          ? `offline-tiles/${box.slug}/${z}/${x}/${y}.png`
          : `https://tile.openstreetmap.org/${z}/${x}/${y}.png`);
      }
    }
  }
  return urls;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
