// Persistent store for Mabi. Uses Supabase Postgres when SUPABASE_URL +
// SUPABASE_SERVICE_KEY are set (see supabase.js); otherwise a local JSON
// file with atomic writes. Seeded on first run either way. Route handlers
// only see plain arrays of records keyed by `id` — storage is transparent.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { SEED_FOODS, SEED_EXERCISES, SEED_RECIPES } from './seed.js';
import { recipeNutrients } from './nutrients.js';
import { supabaseEnabled, loadFromSupabase, syncToSupabase } from './supabase.js';
import { seedMarketInto, seedDemoData } from './market.js';
import { ensureFinanceSettings } from './finance.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
const dbFile = path.join(dataDir, 'db.json');

export const uid = () => randomUUID();

const COLLECTIONS = [
  'users', 'foods', 'recipes', 'diaryEntries', 'waterEntries', 'weightEntries',
  'exerciseLogs', 'plannerItems', 'favorites', 'subscriptions', 'dayNotes',
  'stores', 'storeProducts', 'orders', 'couriers', 'settings', 'deliveries'
];

// Provinces where each seeded food is commonly grown / found in DRC markets.
// Foods not listed here are staples available across the country (regions = []).
export const FOOD_REGIONS = {
  'avocado': ['Kongo-Central', 'Équateur', 'Nord-Kivu', 'Sud-Kivu', 'Ituri', 'Tshopo', 'Kwilu'],
  'kale-sukuma': ['Nord-Kivu', 'Sud-Kivu', 'Haut-Katanga', 'Lualaba', 'Kinshasa'],
  'spinach-amaranth': ['Nord-Kivu', 'Sud-Kivu', 'Kinshasa', 'Kongo-Central', 'Haut-Katanga'],
  'sweet-potato-orange': ['Nord-Kivu', 'Sud-Kivu', 'Ituri', 'Maniema', 'Haut-Katanga', 'Kasaï-Central', 'Kasaï-Oriental'],
  'irish-potato': ['Nord-Kivu', 'Sud-Kivu', 'Ituri', 'Haut-Katanga'],
  'pumpkin': ['Nord-Kivu', 'Sud-Kivu', 'Haut-Katanga', 'Kasaï-Oriental', 'Kwango'],
  'beetroot': ['Nord-Kivu', 'Sud-Kivu', 'Haut-Katanga'],
  'banana-matoke': ['Nord-Kivu', 'Sud-Kivu', 'Ituri', 'Maniema', 'Tshopo', 'Équateur', 'Bas-Uélé'],
  'plantain': ['Équateur', 'Tshopo', 'Nord-Ubangi', 'Sud-Ubangi', 'Mongala', 'Kongo-Central', 'Kwilu'],
  'mango': ['Kongo-Central', 'Kwango', 'Kwilu', 'Haut-Katanga', 'Lualaba', 'Kasaï-Oriental'],
  'papaya': ['Kongo-Central', 'Équateur', 'Tshopo', 'Haut-Katanga', 'Kwilu'],
  'passion-fruit': ['Nord-Kivu', 'Sud-Kivu', 'Ituri', 'Haut-Katanga'],
  'pineapple': ['Équateur', 'Tshopo', 'Kongo-Central', 'Nord-Kivu'],
  'tree-tomato': ['Nord-Kivu', 'Sud-Kivu', 'Ituri'],
  'sorghum': ['Haut-Katanga', 'Lualaba', 'Haut-Lomami', 'Tanganyika', 'Haut-Uélé', 'Bas-Uélé'],
  'millet': ['Haut-Katanga', 'Lualaba', 'Tanganyika', 'Kasaï-Central', 'Sankuru'],
  'maize-ugali': ['Haut-Katanga', 'Lualaba', 'Haut-Lomami', 'Kasaï-Oriental', 'Kasaï-Central', 'Lomami'],
  'cassava-cooked': ['Kasaï-Oriental', 'Kasaï-Central', 'Kwango', 'Kwilu', 'Équateur', 'Tshopo', 'Sud-Ubangi', 'Mongala'],
  'red-beans-cooked': ['Nord-Kivu', 'Sud-Kivu', 'Ituri', 'Maniema', 'Haut-Katanga'],
  'lentils': ['Nord-Kivu', 'Sud-Kivu', 'Haut-Katanga'],
  'chickpeas': ['Haut-Katanga', 'Lualaba', 'Tanganyika'],
  'groundnuts': ['Kasaï-Oriental', 'Kasaï-Central', 'Lomami', 'Sankuru', 'Kwango', 'Haut-Katanga'],
  'tilapia': ['Haut-Katanga', 'Tanganyika', 'Nord-Kivu', 'Sud-Kivu', 'Kongo-Central', 'Équateur', 'Tshopo'],
  'pumpkin-seeds': ['Nord-Kivu', 'Sud-Kivu', 'Haut-Katanga', 'Kasaï-Oriental']
};

export function regionsForSlug(slug) {
  return FOOD_REGIONS[slug] ? [...FOOD_REGIONS[slug]] : [];
}

function emptyDb() {
  const db = { meta: { seedVersion: 6, createdAt: new Date().toISOString() } };
  for (const c of COLLECTIONS) db[c] = [];
  return db;
}

function seedDb(db) {
  const now = new Date().toISOString();
  db.foods = SEED_FOODS.map(f => ({
    id: uid(),
    ...f,
    regions: regionsForSlug(f.slug),
    ownerId: null,
    createdAt: now,
    updatedAt: now
  }));
  const bySlug = new Map(db.foods.map(f => [f.slug, f]));

  db.recipes = SEED_RECIPES.map(r => {
    const ingredients = r.ingredients
      .map(ing => {
        const food = bySlug.get(ing.foodSlug);
        if (!food) return null;
        return { foodId: food.id, foodSlug: food.slug, foodName: food.name, grams: ing.grams, nutrientsPer100: food.nutrients };
      })
      .filter(Boolean);
    return {
      id: uid(),
      name: r.name, slug: r.slug, description: r.description, instructions: r.instructions,
      servings: r.servings, timeMinutes: r.timeMinutes, difficulty: r.difficulty,
      tags: r.tags || [], ownerId: null, ingredients,
      nutrientsPerServing: recipeNutrients(ingredients.map(i => ({ nutrientsPer100: i.nutrientsPer100, grams: i.grams / Math.max(1, r.servings) }))),
      nutrientsTotal: recipeNutrients(ingredients.map(i => ({ nutrientsPer100: i.nutrientsPer100, grams: i.grams }))),
      createdAt: now, updatedAt: now
    };
  });

  db.exercises = SEED_EXERCISES.map(e => ({ id: uid(), ...e }));
  seedMarketInto(db, uid);
  ensureFinanceSettings(db);
  if (process.env.MABI_DEMO_SEED === '1') seedDemoData(db, uid);
  return db;
}

let db = null;
let saveTimer = null;

// --- Supabase mode (active after a successful initDb load) ---
let sbActive = false;
let sbTimer = null;
let sbSyncing = false;
let sbDirty = false;

export const storageMode = () => (sbActive ? 'supabase' : 'json');

function scheduleSupabaseSync(immediate = false) {
  if (!sbActive) return;
  const run = async () => {
    if (sbSyncing) { sbDirty = true; return; }
    sbSyncing = true;
    try { await syncToSupabase(db); }
    catch (err) { console.error('[mabi] Supabase sync failed:', err.message); }
    sbSyncing = false;
    if (sbDirty) { sbDirty = false; run(); }
  };
  if (immediate) { run(); return; }
  clearTimeout(sbTimer);
  sbTimer = setTimeout(run, 300);
}

function migrateRegions(target) {
  let migrated = false;
  for (const food of target.foods) {
    if (!food.ownerId && !Array.isArray(food.regions)) {
      food.regions = regionsForSlug(food.slug);
      migrated = true;
    }
  }
  return migrated;
}

/**
 * Load the database once at startup (top-level await in index.js).
 * Supabase Postgres when configured, JSON file otherwise. If Supabase is
 * unreachable we log and fall back to the JSON file so the app still runs.
 */
export async function initDb() {
  if (db) return db;
  if (supabaseEnabled) {
    try {
      const loaded = await loadFromSupabase([...COLLECTIONS, 'exercises']);
      db = emptyDb();
      for (const c of [...COLLECTIONS, 'exercises']) {
        db[c] = Array.isArray(loaded[c]) ? loaded[c] : [];
      }
      if (loaded.meta) db.meta = { ...db.meta, ...loaded.meta };
      sbActive = true;
      if (db.foods.length === 0) {
        db = seedDb(db);
        console.log(`[mabi] Seeded Supabase: ${db.foods.length} verified foods, ${db.recipes.length} recipes, ${db.exercises.length} exercises`);
      } else if (db.exercises.length === 0) {
        db.exercises = SEED_EXERCISES.map(e => ({ id: uid(), ...e }));
      }
      if (seedMarketInto(db, uid)) console.log(`[mabi] Seeded market in Supabase: ${db.stores.length} stores`);
      if (!db.settings?.some(s2 => s2.id === 'main')) { ensureFinanceSettings(db); saveDb(true); }
      if (process.env.MABI_DEMO_SEED === '1' && db.users.length === 0 && seedDemoData(db, uid)) {
        console.log('[mabi] Demo seed in Supabase: admin + buyer + shop owner + live delivery');
      }
      if (migrateRegions(db)) console.log('[mabi] Migrated food regions in Supabase');
      console.log('[mabi] Storage: Supabase Postgres');
      scheduleSupabaseSync(true);
      return db;
    } catch (err) {
      console.error('[mabi] Supabase unavailable, falling back to JSON file:', err.message);
      sbActive = false;
      db = null;
    }
  }
  return loadDb();
}

export function loadDb() {
  if (db) return db;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
  } catch { /* read-only fs: still serve from memory */ }

  db = emptyDb();
  let loaded = false;
  try {
    if (fs.existsSync(dbFile)) {
      const parsed = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        db = { ...emptyDb(), ...parsed, meta: { ...emptyDb().meta, ...(parsed.meta || {}) } };
        for (const c of COLLECTIONS) if (!Array.isArray(db[c])) db[c] = [];
        if (!Array.isArray(db.exercises)) db.exercises = [];
        loaded = true;
      }
    }
  } catch (err) {
    console.error('[mabi] Could not read db.json, reseeding:', err.message);
    db = emptyDb();
  }

  // First run (or a database file without seeds): populate verified content.
  if (!loaded || db.foods.length === 0) {
    db = seedDb(db);
    saveDb(true);
    console.log(`[mabi] Seeded database: ${db.foods.length} verified foods, ${db.recipes.length} recipes, ${db.exercises.length} exercises`);
  } else if (!db.exercises || db.exercises.length === 0) {
    db.exercises = SEED_EXERCISES.map(e => ({ id: uid(), ...e }));
    saveDb(true);
  }
  if (seedMarketInto(db, uid)) {
    saveDb(true);
    console.log(`[mabi] Seeded market: ${db.stores.length} stores, ${db.storeProducts.length} products, ${db.couriers.length} couriers`);
  }
  if (!db.settings?.some(s2 => s2.id === 'main')) { ensureFinanceSettings(db); saveDb(true); }
  if (process.env.MABI_DEMO_SEED === '1' && db.users.length === 0 && seedDemoData(db, uid)) {
    saveDb(true);
    console.log('[mabi] Demo seed: admin@mabi.test + buyer@mabi.test + owner@mabi.test (Kin Mart owner) + one live delivery');
  }
  // Migration: seeded foods from older databases gain province availability.
  if (migrateRegions(db)) saveDb(true);
  return db;
}

export function saveDb(immediate = false) {
  if (!db) return;
  if (sbActive) { scheduleSupabaseSync(immediate); return; }
  const write = () => {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      const tmp = dbFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
      fs.renameSync(tmp, dbFile);
    } catch (err) {
      console.error('[mabi] Failed to persist database:', err.message);
    }
  };
  if (immediate) { write(); return; }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(write, 60);
}

export function findById(collection, id) {
  return loadDb()[collection]?.find(r => r.id === id) || null;
}

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}
