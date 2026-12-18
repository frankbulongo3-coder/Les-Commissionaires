import fs from 'fs';
import path from 'path';
import {
  City,
  Commune,
  Neighborhood,
  PropertyListing,
  Province,
  VehicleListing
} from '../types';
import { uuidv4 } from './uuid';

export const GEOGRAPHY_PROVISIONING_KEY = 'geography_drc_v1_applied';
const GEOGRAPHY_FILE = path.resolve(__dirname, '../../data/drc-geography.json');

export interface DrcGeographyData {
  source?: Record<string, unknown>;
  provinces: Province[];
  cities: City[];
  communes: Commune[];
  quartiers: Neighborhood[];
}

let cachedGeography: DrcGeographyData | null | undefined;

export function loadDrcGeography(): DrcGeographyData | null {
  if (cachedGeography !== undefined) return cachedGeography;
  try {
    if (!fs.existsSync(GEOGRAPHY_FILE)) {
      cachedGeography = null;
      return null;
    }
    const parsed = JSON.parse(fs.readFileSync(GEOGRAPHY_FILE, 'utf8')) as DrcGeographyData;
    cachedGeography = parsed;
    return parsed;
  } catch (error) {
    console.error('Unable to load DRC geography dataset:', error);
    cachedGeography = null;
    return null;
  }
}

function normalize(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export interface GeographyProvisioningResult {
  applied: boolean;
  provinces: number;
  cities: number;
  communes: number;
  quartiers: number;
  remappedListings: number;
}

/**
 * Adds the complete official DRC geography to an existing state while
 * preserving existing listings:
 * - existing city ids are retained for the 15 mapped cities;
 * - old neighborhoods matching an official quartier are remapped;
 * - unmatched old neighborhoods stay as legacy entries;
 * - old listings get province/commune/quartier fields backfilled.
 */
export function applyGeographyProvisioning(
  data: any,
  geography: DrcGeographyData | null = loadDrcGeography()
): GeographyProvisioningResult {
  const empty: GeographyProvisioningResult = {
    applied: false,
    provinces: 0,
    cities: 0,
    communes: 0,
    quartiers: 0,
    remappedListings: 0
  };
  if (!geography || !data || typeof data !== 'object') return empty;
  if (!data.settings) data.settings = {};
  if (data.settings[GEOGRAPHY_PROVISIONING_KEY]) return empty;

  if (!Array.isArray(data.provinces)) data.provinces = [];
  if (!Array.isArray(data.communes)) data.communes = [];
  if (!Array.isArray(data.cities)) data.cities = [];
  if (!Array.isArray(data.neighborhoods)) data.neighborhoods = [];

  for (const province of geography.provinces) {
    const index = data.provinces.findIndex((item: Province) =>
      item.id === province.id || (province.official_id !== undefined && item.official_id === province.official_id)
    );
    if (index >= 0) data.provinces[index] = { ...data.provinces[index], ...province };
    else data.provinces.push({ ...province });
  }

  for (const city of geography.cities) {
    const existing = data.cities.find((item: City) =>
      item.id === city.id || (city.official_id !== undefined && item.official_id === city.official_id)
    );
    // Never match by name here: official data can contain a territory and a
    // city with the same name in the same province (Beni, Kenge, Inongo...).
    // Matching by name would overwrite one of them and drop it from the list.
    if (existing) Object.assign(existing, city, { id: existing.id });
    else data.cities.push({ ...city });
  }

  for (const commune of geography.communes) {
    const index = data.communes.findIndex((item: Commune) =>
      item.id === commune.id || (commune.official_id !== undefined && item.official_id === commune.official_id)
    );
    if (index >= 0) data.communes[index] = { ...data.communes[index], ...commune };
    else data.communes.push({ ...commune });
  }

  const officialQuartiers: Neighborhood[] = geography.quartiers.map(item => ({ ...item }));
  const oldNeighborhoods: Neighborhood[] = data.neighborhoods.map((item: Neighborhood) => ({ ...item }));
  const referencedNeighborhoodIds = new Set<string>(
    [...(data.properties || []), ...(data.vehicles || [])]
      .map((item: PropertyListing | VehicleListing) => item.neighborhood_id)
      .filter(Boolean)
  );
  const aliasMap = new Map<string, string>();
  const legacy: Neighborhood[] = [];
  let remappedListings = 0;

  for (const old of oldNeighborhoods) {
    const communeMatch = data.communes.find((commune: Commune) =>
      commune.city_id === old.city_id && normalize(commune.name) === normalize(old.commune)
    );
    let matchIndex = -1;
    if (communeMatch) {
      matchIndex = officialQuartiers.findIndex(item =>
        item.city_id === old.city_id &&
        item.commune_id === communeMatch.id &&
        normalize(item.name) === normalize(old.name)
      );
    }
    if (matchIndex < 0) {
      matchIndex = officialQuartiers.findIndex(item =>
        item.city_id === old.city_id && normalize(item.name) === normalize(old.name)
      );
    }

    if (matchIndex >= 0) {
      aliasMap.set(old.id, officialQuartiers[matchIndex].id);
    } else {
      // Keep old custom neighborhoods only while a listing still points at
      // them. All other legacy entries are superseded by official quartiers.
      if (referencedNeighborhoodIds.has(old.id)) {
        legacy.push({
          ...old,
          ...(communeMatch ? { commune_id: communeMatch.id } : {}),
          legacy: true
        });
      }
    }
  }

  data.neighborhoods = [...officialQuartiers, ...legacy];

  const collections: Array<PropertyListing[] | VehicleListing[]> = [
    data.properties || [],
    data.vehicles || []
  ];
  for (const collection of collections) {
    for (const item of collection) {
      const mapped = aliasMap.get(item.neighborhood_id);
      if (mapped && mapped !== item.neighborhood_id) {
        item.neighborhood_id = mapped;
        remappedListings += 1;
      }
      const city = data.cities.find((candidate: City) => candidate.id === item.city_id);
      const neighborhood = data.neighborhoods.find((candidate: Neighborhood) =>
        candidate.id === item.neighborhood_id
      );
      if (city && !item.province) item.province = city.province;
      if (neighborhood && !item.commune) item.commune = neighborhood.commune;
      if (neighborhood && !item.quartier) item.quartier = neighborhood.name;
    }
  }

  const now = new Date().toISOString();
  data.settings[GEOGRAPHY_PROVISIONING_KEY] = true;
  data.settings.geography_provisioned_at = now;

  if (!Array.isArray(data.audit_logs)) data.audit_logs = [];
  data.audit_logs.unshift({
    id: uuidv4(),
    action: 'GEOGRAPHY_PROVISIONED',
    target_entity: 'cities',
    details: {
      provinces: geography.provinces.length,
      cities: geography.cities.length,
      communes: geography.communes.length,
      quartiers: geography.quartiers.length,
      remapped_listings: remappedListings,
      legacy_neighborhoods: legacy.length
    },
    created_at: now
  });

  return {
    applied: true,
    provinces: geography.provinces.length,
    cities: geography.cities.length,
    communes: geography.communes.length,
    quartiers: geography.quartiers.length,
    remappedListings
  };
}
