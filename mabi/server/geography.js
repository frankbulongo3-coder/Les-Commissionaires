// DRC geography for Mabi — big cities only (6 provinces → 8 villes → 49 communes):
// Kinshasa, Lubumbashi, Likasi, Kolwezi, Goma, Beni, Bukavu, Bunia. The full
// national dataset stays in geography-drc.json; only the big cities are served.
// Data: RDC Localités (243Comunity), CC BY 4.0 — same national dataset the
// Les Commissionaires platform ships (backend/data/drc-geography.json),
// compacted here to the fields Mabi needs (quartiers omitted).

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(__dirname, 'geography-drc.json');

let cache = null;

// The big towns Mabi serves (one entry per city — the dataset's duplicate
// "Beni" record city-drc-6134 is intentionally excluded).
export const BIG_CITY_IDS = new Set([
  'city-kinshasa', 'city-lubumbashi', 'city-likasi', 'city-kolwezi',
  'city-goma', 'city-beni', 'city-bukavu', 'city-bunia'
]);
export const BIG_CITY_NAMES = [
  'Kinshasa', 'Lubumbashi', 'Likasi', 'Kolwezi', 'Goma', 'Beni', 'Bukavu', 'Bunia'
];
const BIG_CITIES_MSG = 'Ville non desservie / City not served — grandes villes uniquement : Kinshasa, Lubumbashi, Likasi, Kolwezi, Goma, Beni, Bukavu, Bunia.';

export function loadGeography() {
  if (cache) return cache;
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const allProvinces = raw.provinces || [];
  const cities = (raw.cities || []).filter(c => BIG_CITY_IDS.has(c.id));
  const servedProvinceIds = new Set(cities.map(c => c.provinceId));
  const provinces = allProvinces.filter(pr => servedProvinceIds.has(pr.id));
  const communes = (raw.communes || []).filter(cm => BIG_CITY_IDS.has(cm.cityId));

  const provinceById = new Map(provinces.map(p => [p.id, p]));
  const cityById = new Map(cities.map(c => [c.id, c]));
  const communeById = new Map(communes.map(c => [c.id, c]));

  const citiesByProvince = new Map();
  for (const city of cities) {
    const key = city.provinceId;
    if (!citiesByProvince.has(key)) citiesByProvince.set(key, []);
    citiesByProvince.get(key).push(city);
  }
  const communesByCity = new Map();
  for (const commune of communes) {
    const key = commune.cityId;
    if (!communesByCity.has(key)) communesByCity.set(key, []);
    communesByCity.get(key).push(commune);
  }
  const byName = (a, b) => a.name.localeCompare(b.name, 'fr');
  provinces.sort(byName);
  for (const list of citiesByProvince.values()) list.sort(byName);
  for (const list of communesByCity.values()) list.sort(byName);

  cache = {
    source: raw.source || null,
    provinces,
    cities,
    communes,
    provinceById,
    cityById,
    communeById,
    citiesByProvince,
    communesByCity,
    counts: { provinces: provinces.length, cities: cities.length, communes: communes.length }
  };
  return cache;
}

/**
 * Resolve + validate a cascading location selection.
 * input: { provinceId, cityId, communeId } (ids from the geography API)
 * returns { provinceId, province, cityId, city, communeId, commune } with
 * display names resolved server-side, or null if nothing/invalid selected.
 * Throws Error with a French/English-friendly message on inconsistent picks.
 */
export function resolveLocation(input = {}) {
  const geo = loadGeography();
  const { provinceId, cityId, communeId } = input || {};
  if (!provinceId && !cityId && !communeId) return null;

  let province = null, city = null, commune = null;
  if (communeId) {
    commune = geo.communeById.get(communeId) || null;
    if (!commune) throw new Error('Commune introuvable / Commune not found.');
    city = geo.cityById.get(commune.cityId) || null;
  }
  if (cityId) {
    const picked = geo.cityById.get(cityId) || null;
    if (!picked) throw new Error(BIG_CITIES_MSG);
    if (city && city.id !== picked.id) throw new Error('La commune ne appartient pas à cette ville / Commune does not belong to this city.');
    city = picked;
  }
  if (city) province = geo.provinceById.get(city.provinceId) || null;
  if (provinceId) {
    const picked = geo.provinceById.get(provinceId) || null;
    if (!picked) throw new Error('Province introuvable / Province not found.');
    if (province && province.id !== picked.id) throw new Error('La ville ne appartient pas à cette province / City does not belong to this province.');
    province = picked;
  }
  return {
    provinceId: province?.id || null,
    province: province?.name || null,
    cityId: city?.id || null,
    city: city?.name || null,
    communeId: commune?.id || null,
    commune: commune?.name || null
  };
}

export function searchGeography(q = '', limit = 30) {
  const geo = loadGeography();
  const needle = String(q || '').toLowerCase().trim();
  if (!needle) return { provinces: [], cities: [], communes: [] };
  const hits = arr => arr.filter(x => x.name.toLowerCase().includes(needle)).slice(0, limit);
  const cities = hits(geo.cities).map(c => ({
    ...c,
    provinceName: geo.provinceById.get(c.provinceId)?.name || c.province
  }));
  const communes = hits(geo.communes).map(c => {
    const city = geo.cityById.get(c.cityId);
    return { ...c, cityName: city?.name || null, provinceName: city ? geo.provinceById.get(city.provinceId)?.name : null };
  });
  return { provinces: hits(geo.provinces), cities, communes };
}
