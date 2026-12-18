#!/usr/bin/env node
/**
 * Imports the official DRC administrative hierarchy used by the platform.
 *
 * Source: RDC Localités (243Comunity)
 *   https://243comunity.github.io/rdc-localites/
 *   https://github.com/243Comunity/rdc-localites
 *   Code: MIT — Data: CC BY 4.0
 *
 * The generated file contains all 26 provinces, all territoires/villes,
 * all communes/secteurs/chefferies and all groupements/quartiers, plus the
 * quartier-category localities published for urban communes.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUTPUT = path.join(ROOT, 'backend', 'data', 'drc-geography.json');
const BASE_URL = 'https://raw.githubusercontent.com/243Comunity/rdc-localites/main/data/';
const FILES = {
  provinces: 'provinces.csv',
  territories: 'territoires_villes.csv',
  communes: 'communes_secteurs_chefferies.csv',
  quartiers: 'groupements_quartiers.csv',
  localites: 'localites.csv'
};

const PROVINCES = {
  1: { name: 'Kinshasa', capital: 'Kinshasa' },
  2: { name: 'Kongo-Central', capital: 'Matadi' },
  3: { name: 'Kwango', capital: 'Kenge' },
  4: { name: 'Kwilu', capital: 'Kikwit' },
  5: { name: 'Mai-Ndombe', capital: 'Inongo' },
  6: { name: 'Équateur', capital: 'Mbandaka' },
  7: { name: 'Nord-Ubangi', capital: 'Gbadolite' },
  8: { name: 'Sud-Ubangi', capital: 'Gemena' },
  9: { name: 'Mongala', capital: 'Lisala' },
  10: { name: 'Tshuapa', capital: 'Boende' },
  11: { name: 'Tshopo', capital: 'Kisangani' },
  12: { name: 'Bas-Uélé', capital: 'Buta' },
  13: { name: 'Haut-Uélé', capital: 'Isiro' },
  14: { name: 'Ituri', capital: 'Bunia' },
  15: { name: 'Nord-Kivu', capital: 'Goma' },
  16: { name: 'Sud-Kivu', capital: 'Bukavu' },
  17: { name: 'Maniema', capital: 'Kindu' },
  18: { name: 'Haut-Katanga', capital: 'Lubumbashi' },
  19: { name: 'Haut-Lomami', capital: 'Kamina' },
  20: { name: 'Lualaba', capital: 'Kolwezi' },
  21: { name: 'Tanganyika', capital: 'Kalemie' },
  22: { name: 'Lomami', capital: 'Kabinda' },
  23: { name: 'Sankuru', capital: 'Lusambo' },
  24: { name: 'Kasaï-Oriental', capital: 'Mbuji-Mayi' },
  25: { name: 'Kasaï', capital: 'Tshikapa' },
  26: { name: 'Kasaï-Central', capital: 'Kananga' }
};

// Official id -> existing platform id/coordinates. Existing listing rows keep
// working because their city ids are preserved.
const CITY_OVERRIDES = {
  1000: { id: 'city-kinshasa', latitude: -4.4419, longitude: 15.2663 },
  2011: { id: 'city-matadi', latitude: -5.8167, longitude: 13.45 },
  2012: { latitude: -5.85098, longitude: 13.05364 },
  3011: { latitude: -3.31687, longitude: 17.38063 },
  3012: { id: 'city-kikwit', latitude: -5.041, longitude: 18.818 },
  3039: { latitude: -1.95, longitude: 18.26667 },
  3042: { latitude: -4.80556, longitude: 17.04167 },
  4011: { latitude: 0.047, longitude: 18.256 },
  4012: { latitude: 4.2833, longitude: 21.0167 },
  4013: { latitude: 4.3333, longitude: 18.6 },
  4016: { latitude: 3.25, longitude: 19.7667 },
  4017: { latitude: 2.15, longitude: 21.5167 },
  4019: { latitude: -0.2833, longitude: 20.8667 },
  5011: { id: 'city-kisangani', latitude: 0.5153, longitude: 25.195 },
  5040: { id: 'city-bunia', latitude: 1.5667, longitude: 30.25 },
  5047: { latitude: 2.8, longitude: 24.7333 },
  5057: { latitude: 2.7667, longitude: 27.6167 },
  6131: { id: 'city-goma', latitude: -1.6792, longitude: 29.2228 },
  6138: { id: 'city-beni', latitude: 0.4953, longitude: 29.4675 },
  6139: { id: 'city-butembo', latitude: 0.1372, longitude: 29.2928 },
  6242: { id: 'city-uvira', latitude: -3.3932, longitude: 29.137 },
  6249: { id: 'city-bukavu', latitude: -2.5083, longitude: 28.8608 },
  6311: { latitude: -2.95, longitude: 25.95 },
  7011: { id: 'city-lubumbashi', latitude: -11.6876, longitude: 27.5026 },
  7012: { id: 'city-likasi', latitude: -10.9811, longitude: 26.7332 },
  7021: { id: 'city-kolwezi', latitude: -10.7169, longitude: 25.4677 },
  7026: { latitude: -5.9475, longitude: 29.1947 },
  7027: { latitude: -8.738, longitude: 24.99 },
  8011: { id: 'city-mbujimayi', latitude: -6.136, longitude: 23.5897 },
  8020: { latitude: -6.13, longitude: 24.48 },
  8029: { latitude: -4.972912, longitude: 23.436756 },
  8030: { latitude: -4.07475, longitude: 24.551472 },
  8045: { latitude: -7, longitude: 23.45 },
  9011: { id: 'city-kananga', latitude: -5.8962, longitude: 22.4166 },
  9036: { latitude: -6.4167, longitude: 20.8 }
};

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const header = rows.shift() || [];
  return rows
    .filter(cells => cells.some(cell => cell.trim() !== ''))
    .map(cells => Object.fromEntries(header.map((key, index) => [key.trim(), cells[index] ?? ''])));
}

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function titleCase(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/(^|[\s\-'’(/])([a-zà-ÿ])/g, (_match, prefix, letter) => prefix + letter.toUpperCase());
}

function displayName(name, type) {
  let result = titleCase(name);
  if (type === 'ville') result = result.replace(/\s+ville$/i, '');
  return result;
}

async function fetchCsv(file) {
  const response = await fetch(`${BASE_URL}${file}`);
  if (!response.ok) throw new Error(`Cannot download ${file}: HTTP ${response.status}`);
  return parseCsv(await response.text());
}

async function main() {
  const entries = await Promise.all(
    Object.entries(FILES).map(async ([key, file]) => [key, await fetchCsv(file)])
  );
  const csv = Object.fromEntries(entries);

  const provinces = csv.provinces
    .map(row => {
      const id = Number(row.id);
      return {
        id: `prov-${id}`,
        official_id: id,
        name: PROVINCES[id]?.name || titleCase(row.nom),
        capital: PROVINCES[id]?.capital || '',
        country: 'RD Congo'
      };
    })
    .sort((a, b) => a.official_id - b.official_id);

  const provinceById = new Map(provinces.map(province => [province.official_id, province]));
  const communeByOfficialId = new Map(
    csv.communes.map(row => [row.id, row])
  );

  // Approximate coordinates for territories/cities without a known platform
  // entry are computed from the official localities' GPS points.
  const citySums = new Map();
  for (const row of csv.localites) {
    const level3 = communeByOfficialId.get(row.commune_secteur_chefferie_id);
    if (!level3) continue;
    const cityOfficialId = Number(level3.territoire_ville_id);
    const latitude = Number(row.latitude);
    const longitude = Number(row.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    const current = citySums.get(cityOfficialId) || { latitude: 0, longitude: 0, count: 0 };
    current.latitude += latitude;
    current.longitude += longitude;
    current.count += 1;
    citySums.set(cityOfficialId, current);
  }

  const cityIdByOfficialId = new Map();
  const cities = csv.territories.map(row => {
    const officialId = Number(row.id);
    const province = provinceById.get(Number(row.province_id));
    const override = CITY_OVERRIDES[officialId];
    const centroid = citySums.get(officialId);
    const id = override?.id || `city-drc-${officialId}`;
    cityIdByOfficialId.set(officialId, id);
    return {
      id,
      name: displayName(row.nom, row.type),
      province: province?.name || titleCase(row.province_id),
      province_id: province?.id || `prov-${row.province_id}`,
      country: 'RD Congo',
      latitude: override?.latitude ?? (centroid ? Number((centroid.latitude / centroid.count).toFixed(5)) : 0),
      longitude: override?.longitude ?? (centroid ? Number((centroid.longitude / centroid.count).toFixed(5)) : 0),
      is_active: true,
      type: row.type === 'ville' ? 'ville' : 'territoire',
      official_id: officialId
    };
  });

  const communeCityById = new Map();
  const communes = csv.communes.map(row => {
    const cityOfficialId = Number(row.territoire_ville_id);
    const cityId = cityIdByOfficialId.get(cityOfficialId) || `city-drc-${cityOfficialId}`;
    communeCityById.set(row.id, cityId);
    return {
      id: `commune-drc-${row.id}`,
      official_id: Number(row.id),
      city_id: cityId,
      name: titleCase(row.nom),
      type: row.type === 'commune' ? 'commune' : row.type === 'secteur' ? 'secteur' : 'chefferie'
    };
  });

  const quartierKeys = new Set();
  const quartiers = [];
  const addQuartier = (record) => {
    const key = `${record.commune_id}|${normalize(record.name)}`;
    if (quartierKeys.has(key)) return;
    quartierKeys.add(key);
    quartiers.push(record);
  };

  for (const row of csv.quartiers) {
    const commune = communeByOfficialId.get(row.commune_secteur_chefferie_id);
    if (!commune) continue;
    const communeId = `commune-drc-${commune.id}`;
    const cityId = communeCityById.get(row.commune_secteur_chefferie_id) || communeCityById.get(commune.id);
    if (!cityId) continue;
    addQuartier({
      id: `quartier-drc-${row.id}`,
      official_id: Number(row.id),
      city_id: cityId,
      commune_id: communeId,
      commune: titleCase(commune.nom),
      name: titleCase(row.nom),
      type: row.type === 'quartier' ? 'quartier' : 'groupement',
      is_popular: false
    });
  }

  for (const row of csv.localites) {
    if (row.categorie !== 'quartier') continue;
    if (String(row.groupement_quartier_id || '').trim()) continue;
    const commune = communeByOfficialId.get(row.commune_secteur_chefferie_id);
    if (!commune) continue;
    const communeId = `commune-drc-${commune.id}`;
    addQuartier({
      id: `quartier-drc-${row.id}`,
      official_id: row.id,
      city_id: cityIdByOfficialId.get(Number(commune.territoire_ville_id)),
      commune_id: communeId,
      commune: titleCase(commune.nom),
      name: titleCase(row.nom),
      type: 'quartier',
      is_popular: false
    });
  }

  const output = {
    source: {
      name: 'RDC Localités (243Comunity)',
      url: 'https://243comunity.github.io/rdc-localites/',
      repository: 'https://github.com/243Comunity/rdc-localites',
      attribution: '243Comunity — données CC BY 4.0, code MIT',
      imported_at: new Date().toISOString()
    },
    provinces,
    cities,
    communes,
    quartiers
  };

  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  fs.writeFileSync(OUTPUT, JSON.stringify(output));
  const sizeKb = Math.round(fs.statSync(OUTPUT).size / 1024);
  console.log(JSON.stringify({
    output: OUTPUT,
    provinces: provinces.length,
    cities: cities.length,
    communes: communes.length,
    quartiers: quartiers.length,
    sizeKb
  }, null, 2));
}

main().catch(error => {
  console.error('DRC geography import failed:', error.message || error);
  process.exit(1);
});
