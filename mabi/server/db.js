// Persistent JSON store for Mabi. One file, atomic writes, seeded on first run.
// Swap this module for Postgres/MySQL later without changing route handlers:
// every collection is a plain array of records keyed by `id`.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { SEED_FOODS, SEED_EXERCISES, SEED_RECIPES } from './seed.js';
import { recipeNutrients } from './nutrients.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
const dbFile = path.join(dataDir, 'db.json');

export const uid = () => randomUUID();

const COLLECTIONS = [
  'users', 'foods', 'recipes', 'diaryEntries', 'waterEntries', 'weightEntries',
  'exerciseLogs', 'plannerItems', 'favorites', 'subscriptions', 'dayNotes'
];

function emptyDb() {
  const db = { meta: { seedVersion: 3, createdAt: new Date().toISOString() } };
  for (const c of COLLECTIONS) db[c] = [];
  return db;
}

function seedDb(db) {
  const now = new Date().toISOString();
  db.foods = SEED_FOODS.map(f => ({
    id: uid(),
    ...f,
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
  return db;
}

let db = null;
let saveTimer = null;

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
  return db;
}

export function saveDb(immediate = false) {
  if (!db) return;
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
