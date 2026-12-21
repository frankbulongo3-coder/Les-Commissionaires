// Mabi API server — "eat healthy, eat organic"
// Express API + static serving of the built React client.
// Run:  node server/index.js        (PORT env, default 5001)

import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { loadDb, saveDb, initDb, storageMode, uid, findById, publicUser } from './db.js';
import { loadGeography, resolveLocation, searchGeography } from './geography.js';
import { getOfflineMaps, cityBox, listCityTileFiles, streamCityZip, TILES_DIR } from './offlineMaps.js';
import { computeFinance, computeOwnerFinance, ensureFinanceSettings, financeSettingsView, ordersCsv, payoutsCsv } from './finance.js';
import { parcelFeeFor, genTrackingCode, genPin4, pushTrail, PARCEL_RANK } from './delivery.js';
import { haversineKm, deliveryFeeFor, etaMinutesFor, ORDER_STATUSES, PAYMENT_METHODS, phonesMatch, normalizePhone } from './market.js';
import {
  NUTRIENT_KEYS, emptyNutrients, cleanNutrients, scaleNutrients, addNutrients,
  round2, calculateGoals, MEALS, MEAL_LABELS, isValidDateStr, todayStr,
  shiftDate, mondayOf, recipeNutrients
} from './nutrients.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 5001;
const JWT_SECRET = process.env.MABI_JWT_SECRET || 'mabi-dev-secret-change-in-production';
if (!process.env.MABI_JWT_SECRET) {
  console.warn('[mabi] WARNING: MABI_JWT_SECRET is not set — using a development secret. Set it in production.');
}

// Load storage first (Supabase Postgres when configured, else JSON file).
const db = await initDb();
const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: '*', credentials: false }));
app.use(express.json({ limit: '5mb' }));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const ok = (res, data = {}, status = 200) => res.status(status).json({ success: true, ...data });
const bad = (res, error, status = 400) => res.status(status).json({ success: false, error });

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

function authRequired(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return bad(res, 'Authentication required. Please log in.', 401);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = findById('users', payload.sub);
    if (!user || user.isActive === false) return bad(res, 'Account not found or disabled.', 401);
    req.user = user;
    next();
  } catch {
    return bad(res, 'Session expired. Please log in again.', 401);
  }
}

function optionalAuth(req, _res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const user = findById('users', payload.sub);
      if (user && user.isActive !== false) req.user = user;
    } catch { /* anonymous browsing is fine */ }
  }
  next();
}

const isAdminUser = u => !!u && (u.role === 'admin');
function adminRequired(req, res, next) {
  if (!isAdminUser(req.user)) return bad(res, 'Administrator access required.', 403);
  next();
}
const isOwnerUser = u => !!u && (u.role === 'owner' || u.role === 'admin');
function ownerRequired(req, res, next) {
  if (!isOwnerUser(req.user)) return bad(res, 'Shop owner access required.', 403);
  next();
}
function accessibleStores(user) {
  if (!user) return [];
  if (isAdminUser(user)) return [...(db.stores || [])];
  return (db.stores || []).filter(st => st.ownerId === user.id);
}
function canManageStore(user, store) {
  return !!user && !!store && (isAdminUser(user) || store.ownerId === user.id);
}
function validateOwnerId(ownerId) {
  if (ownerId === undefined) return { value: undefined };
  if (ownerId === null || ownerId === '') return { value: null };
  const owner = findById('users', String(ownerId));
  if (!owner || !['owner', 'admin'].includes(owner.role)) {
    return { error: 'Owner account not found. The linked account must be a shop owner (or admin).', status: 400 };
  }
  return { value: owner.id };
}
function storePublicView(store, user = null) {
  const { ownerId, ...safe } = store || {};
  const out = { ...safe };
  // Ownership is private catalogue data: only admins and the linked owner see it.
  if (user && (isAdminUser(user) || user.id === ownerId)) out.ownerId = ownerId || null;
  return out;
}
function canonicalServeCity(city) {
  const wanted = String(city || '').trim().toLowerCase();
  if (!wanted) return null;
  return geo.cities.find(c => c.name.toLowerCase() === wanted) || null;
}

function userTargets(user) {
  if (user?.targets) return user.targets;
  return calculateGoals(user?.profile || {}).targets;
}

function dayEntries(userId, date) {
  return db.diaryEntries.filter(e => e.userId === userId && e.date === date);
}

function totalsOf(entries) {
  let t = emptyNutrients();
  for (const e of entries) t = addNutrients(t, e.nutrients);
  return t;
}

function daySummary(user, date) {
  const entries = dayEntries(user.id, date)
    .sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal) || new Date(a.createdAt) - new Date(b.createdAt));
  const totals = totalsOf(entries);
  const waterEntries = db.waterEntries.filter(w => w.userId === user.id && w.date === date);
  const waterMl = waterEntries.reduce((s, w) => s + (w.amountMl || 0), 0);
  const exerciseLogs = db.exerciseLogs.filter(x => x.userId === user.id && x.date === date);
  const burned = Math.round(exerciseLogs.reduce((s, x) => s + (x.caloriesBurned || 0), 0));
  const targets = userTargets(user);
  const note = db.dayNotes.find(n => n.userId === user.id && n.date === date)?.note || '';
  const remaining = {};
  for (const k of ['calories', 'protein', 'carbs', 'fat', 'fiber']) {
    remaining[k] = round2((targets[k] || 0) - (totals[k] || 0));
  }
  return {
    date, entries, totals, remaining, targets, waterMl, waterEntries, burned, exerciseLogs, note,
    meals: MEALS.map(m => ({ key: m, label: MEAL_LABELS[m], entries: entries.filter(e => e.meal === m), totals: totalsOf(entries.filter(e => e.meal === m)) }))
  };
}

function foodView(food, user) {
  if (!food) return null;
  const fav = user ? db.favorites.some(f => f.userId === user.id && f.foodId === food.id) : false;
  return { ...food, isFavorite: fav };
}

function recipeView(recipe) {
  if (!recipe) return null;
  const { ingredients, ...rest } = recipe;
  return {
    ...rest,
    ingredients: (ingredients || []).map(i => ({
      foodId: i.foodId, foodSlug: i.foodSlug, foodName: i.foodName, grams: i.grams
    }))
  };
}

function computeRecipeFields(ingredientsInput) {
  // ingredientsInput: [{ foodId, grams }]
  const ingredients = [];
  let totalGrams = 0;
  for (const ing of ingredientsInput || []) {
    const food = findById('foods', ing.foodId) || db.foods.find(f => f.slug === ing.foodId);
    const grams = Math.max(1, Number(ing.grams) || 0);
    if (!food || !grams) continue;
    ingredients.push({
      foodId: food.id, foodSlug: food.slug, foodName: food.name, grams,
      nutrientsPer100: food.nutrients
    });
    totalGrams += grams;
  }
  const totals = recipeNutrients(ingredients.map(i => ({ nutrientsPer100: i.nutrientsPer100, grams: i.grams })));
  return { ingredients, totals, totalGrams };
}

function cleanRegions(input) {
  if (!Array.isArray(input)) return [];
  const valid = new Map(geo.provinces.map(p => [p.name.toLowerCase(), p.name]));
  const out = [];
  for (const r of input) {
    const name = valid.get(String(r).trim().toLowerCase());
    if (name && !out.includes(name)) out.push(name);
  }
  return out.slice(0, 26);
}

function slugify(s) {
  return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

function uniqueSlug(base) {
  let slug = base;
  let i = 2;
  while (db.foods.some(f => f.slug === slug)) slug = `${base}-${i++}`;
  return slug;
}

// ---------------------------------------------------------------------------
// Health & public meta
// ---------------------------------------------------------------------------
const geo = loadGeography();

app.get('/api/health', (_req, res) => ok(res, {
  status: 'healthy', service: 'Mabi API', tagline: 'eat healthy, eat organic',
  storage: storageMode(),
  counts: {
    foods: db.foods.length, recipes: db.recipes.length, users: db.users.length,
    provinces: geo.counts.provinces, cities: geo.counts.cities, communes: geo.counts.communes, stores: db.stores.length, orders: db.orders.length
  },
  timestamp: new Date().toISOString()
}));

app.get('/api/meta', (_req, res) => ok(res, {
  categories: [...new Set(db.foods.map(f => f.category))].sort(),
  nutrients: NUTRIENT_KEYS,
  meals: MEALS.map(m => ({ key: m, label: MEAL_LABELS[m] })),
  plans: [
    { id: 'free', name: 'Mabi Free', priceUSD: 0, period: 'forever', features: ['Verified food database', 'Food diary with macros', 'Barcode lookup', 'Water & weight tracker', 'Recipes'] },
    { id: 'plus', name: 'Mabi Plus', priceUSD: 4.99, period: 'per month', features: ['Everything in Free', 'Weekly meal planner & grocery list', 'Micronutrient insights & trends', 'CSV export of your history', 'Priority support'] }
  ],
  geography: { ...geo.counts, source: geo.source?.attribution || '243Comunity — CC BY 4.0' }
}));

// ---------------------------------------------------------------------------
// DRC geography — big cities only (6 provinces → 8 villes → communes, cascading selects)
// ---------------------------------------------------------------------------
app.get('/api/geography/provinces', (_req, res) => ok(res, { provinces: geo.provinces }));

app.get('/api/geography/cities', (req, res) => {
  const provinceId = String(req.query.provinceId || '');
  const provinceName = String(req.query.province || '');
  let list = geo.cities;
  if (provinceId) list = geo.citiesByProvince.get(provinceId) || [];
  else if (provinceName) {
    const p = geo.provinces.find(x => x.name.toLowerCase() === provinceName.toLowerCase());
    list = p ? (geo.citiesByProvince.get(p.id) || []) : [];
  }
  return ok(res, { cities: list });
});

app.get('/api/geography/communes', (req, res) => {
  const cityId = String(req.query.cityId || '');
  if (!cityId) return bad(res, 'cityId is required — pick a ville first / choisissez d\u2019abord une ville.');
  return ok(res, { communes: geo.communesByCity.get(cityId) || [] });
});

app.get('/api/geography/search', (req, res) => {
  const hits = searchGeography(String(req.query.q || ''), Math.min(30, Number(req.query.limit) || 30));
  return ok(res, hits);
});

// Offline map packs for the 8 big cities (tiles generated on the server by
// scripts/download-map-tiles.mjs; without packs the app downloads from OSM).
app.get('/api/offline-maps', (_req, res) => ok(res, getOfflineMaps()));
app.get('/api/offline-maps/:slug.zip', (req, res) => {
  const box = cityBox(req.params.slug);
  if (!box) return bad(res, 'Ville inconnue / Unknown city.', 404);
  if (listCityTileFiles(box.slug).length === 0) {
    return bad(res, 'Pack de tuiles pas encore généré / Tile pack not generated yet — run scripts/download-map-tiles.mjs on the server.', 404);
  }
  return streamCityZip(res, box.slug);
});

// One-time admin bootstrap (only while no admin account exists)
app.get('/api/auth/setup-status', (_req, res) => {
  const admins = db.users.filter(u => u.role === 'admin').length;
  ok(res, { needsAdmin: admins === 0, adminCount: admins });
});
app.post('/api/auth/setup-admin', (req, res) => {
  if (db.users.some(u => u.role === 'admin')) return bad(res, 'An administrator account already exists. Log in instead.', 409);
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return bad(res, 'Name, email and password are required.');
  if (String(password).length < 8) return bad(res, 'Password must be at least 8 characters.');
  const normEmail = String(email).toLowerCase().trim();
  if (db.users.some(u => u.email === normEmail)) return bad(res, 'An account with this email already exists.', 409);
  const user = createUser({ name, email: normEmail, password, role: 'admin' });
  saveDb(true);
  return ok(res, { token: signToken(user), user: publicUser(user) }, 201);
});

function tryResolveLocation(input) {
  if (!input || (!input.provinceId && !input.cityId && !input.communeId)) return null;
  return resolveLocation(input); // throws on inconsistent ids — callers translate to 400
}

function createUser({ name, email, password, role = 'user', profile = {}, location = null }) {
  const cleanProfile = {
    sex: profile.sex === 'female' ? 'female' : 'male',
    age: Number(profile.age) > 0 ? Number(profile.age) : 30,
    heightCm: Number(profile.heightCm) > 0 ? Number(profile.heightCm) : 170,
    weightKg: Number(profile.weightKg) > 0 ? Number(profile.weightKg) : 70,
    activity: profile.activity || 'moderate',
    goal: profile.goal || 'maintain'
  };
  const user = {
    id: uid(), name: String(name || 'Mabi member').trim(),
    email: email.toLowerCase().trim(),
    passwordHash: bcrypt.hashSync(String(password), 10),
    role, isActive: true, plan: 'free',
    profile: cleanProfile,
    location: location || null,
    targets: calculateGoals(cleanProfile).targets,
    dietaryPreferences: Array.isArray(profile.dietaryPreferences) ? profile.dietaryPreferences : [],
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  return user;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return bad(res, 'Name, email and password are required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(res, 'Please enter a valid email address.');
  if (String(password).length < 6) return bad(res, 'Password must be at least 6 characters.');
  const normEmail = String(email).toLowerCase().trim();
  if (db.users.some(u => u.email === normEmail)) return bad(res, 'An account with this email already exists. Try logging in.', 409);
  const goalInput = pickProfile(req.body);
  let location = null;
  try { location = tryResolveLocation(req.body.location || {}); }
  catch (e) { return bad(res, e.message); }
  const role = req.body?.accountType === 'owner' ? 'owner' : 'user';
  const user = createUser({ name, email: normEmail, password, role, profile: goalInput, location });
  saveDb(true);
  return ok(res, { token: signToken(user), user: publicUser(user) }, 201);
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return bad(res, 'Email and password are required.');
  const user = db.users.find(u => u.email === String(email).toLowerCase().trim());
  if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
    return bad(res, 'Invalid email or password.', 401);
  }
  if (user.isActive === false) return bad(res, 'This account has been disabled. Contact Mabi support.', 403);
  return ok(res, { token: signToken(user), user: publicUser(user) });
});

// Continue without an email — creates a real anonymous account so the diary persists.
app.post('/api/auth/guest', (req, res) => {
  const stamp = Date.now().toString(36);
  const email = `guest-${stamp}-${uid().slice(0, 8)}@mabi.local`;
  const user = createUser({
    name: (req.body?.name || 'Guest').toString().trim() || 'Guest',
    email, password: uid() + uid(), role: 'guest', profile: pickProfile(req.body || {})
  });
  saveDb(true);
  return ok(res, { token: signToken(user), user: publicUser(user) }, 201);
});

function pickProfile(body = {}) {
  const p = {};
  if (body.sex) p.sex = body.sex;
  if (body.age !== undefined) p.age = body.age;
  if (body.heightCm !== undefined) p.heightCm = body.heightCm;
  if (body.height !== undefined) p.heightCm = body.height;
  if (body.weightKg !== undefined) p.weightKg = body.weightKg;
  if (body.weight !== undefined) p.weightKg = body.weight;
  if (body.activity) p.activity = body.activity;
  if (body.goal) p.goal = body.goal;
  if (Array.isArray(body.dietaryPreferences)) p.dietaryPreferences = body.dietaryPreferences;
  return p;
}

app.get('/api/auth/me', authRequired, (req, res) => ok(res, { user: publicUser(req.user) }));

app.put('/api/auth/profile', authRequired, (req, res) => {
  const u = req.user;
  const changedProfile = pickProfile(req.body || {});
  if (req.body.name) u.name = String(req.body.name).trim().slice(0, 80);
  u.profile = { ...(u.profile || {}), ...changedProfile };
  if (Array.isArray(req.body.dietaryPreferences)) u.dietaryPreferences = req.body.dietaryPreferences;
  if (req.body.targetWeightKg !== undefined) u.profile.targetWeightKg = Number(req.body.targetWeightKg) || null;
  if (req.body.location !== undefined) {
    try { u.location = tryResolveLocation(req.body.location || {}); }
    catch (e) { return bad(res, e.message); }
  }
  // Recompute targets whenever body metrics change (or explicitly requested).
  u.targets = calculateGoals(u.profile).targets;
  if (req.body.targets && typeof req.body.targets === 'object' && !Object.keys(changedProfile).length) {
    // Allow advanced manual targets from the goals page.
    const t = u.targets;
    for (const k of ['calories', 'protein', 'carbs', 'fat', 'fiber', 'waterMl']) {
      const v = Number(req.body.targets[k]);
      if (Number.isFinite(v) && v > 0) t[k] = Math.round(v);
    }
    u.targets = t;
  }
  saveDb(true);
  return ok(res, { user: publicUser(u) });
});

app.delete('/api/auth/me', authRequired, (req, res) => {
  const id = req.user.id;
  db.users = db.users.filter(u => u.id !== id);
  for (const c of ['diaryEntries', 'waterEntries', 'weightEntries', 'exerciseLogs', 'plannerItems', 'favorites', 'dayNotes', 'subscriptions']) {
    db[c] = db[c].filter(r => r.userId !== id);
  }
  db.recipes = db.recipes.filter(r => !(r.ownerId === id));
  db.foods = db.foods.filter(f => f.ownerId !== id);
  for (const st of db.stores || []) if (st.ownerId === id) { st.ownerId = null; st.updatedAt = new Date().toISOString(); }
  saveDb(true);
  return ok(res, { message: 'Account and all personal data deleted.' });
});

// ---------------------------------------------------------------------------
// Goals calculator (public — used by the goals page before login too)
// ---------------------------------------------------------------------------
app.post('/api/goals/calculate', (req, res) => {
  const result = calculateGoals(pickProfile(req.body || {}));
  return ok(res, result);
});

// ---------------------------------------------------------------------------
// Foods database
// ---------------------------------------------------------------------------
app.get('/api/foods', optionalAuth, (req, res) => {
  const q = String(req.query.q || req.query.search || '').toLowerCase().trim();
  const category = String(req.query.category || '').trim();
  const tag = String(req.query.tag || '').trim();
  const organic = req.query.organic === 'true';
  const verifiedOnly = req.query.verified === 'true';
  const mine = req.query.mine === 'true';
  let list = db.foods.slice();

  if (mine && req.user) list = list.filter(f => f.ownerId === req.user.id);
  else if (!isAdminUser(req.user)) {
    // Public visitors see verified foods + their own custom foods.
    list = list.filter(f => f.verified || (req.user && f.ownerId === req.user.id));
  }
  if (q) list = list.filter(f =>
    f.name.toLowerCase().includes(q) ||
    (f.slug || '').includes(q) ||
    (f.tags || []).some(t => t.includes(q)) ||
    (f.barcode || '').includes(q)
  );
  if (category && category !== 'All') list = list.filter(f => f.category === category);
  if (tag) list = list.filter(f => (f.tags || []).includes(tag));
  if (organic) list = list.filter(f => f.isOrganic);
  if (verifiedOnly) list = list.filter(f => f.verified);
  // Province availability: foods with no regions are nationwide staples.
  const province = String(req.query.province || '').trim();
  if (province && province !== 'All') {
    list = list.filter(f => !f.regions?.length || f.regions.some(r => r.toLowerCase() === province.toLowerCase()));
  }

  const sort = String(req.query.sort || 'name');
  if (NUTRIENT_KEYS.includes(sort)) list.sort((a, b) => (b.nutrients?.[sort] || 0) - (a.nutrients?.[sort] || 0));
  else if (sort === 'calories-asc') list.sort((a, b) => (a.nutrients.calories || 0) - (b.nutrients.calories || 0));
  else list.sort((a, b) => a.name.localeCompare(b.name));

  const total = list.length;
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const page = list.slice(offset, offset + limit).map(f => foodView(f, req.user));
  return ok(res, { foods: page, total, categories: [...new Set(db.foods.map(f => f.category))].sort() });
});

app.get('/api/foods/barcode/:code', optionalAuth, (req, res) => {
  const code = String(req.params.code).trim();
  const food = db.foods.find(f => f.barcode === code && (f.verified || (req.user && (f.ownerId === req.user.id || isAdminUser(req.user)))));
  if (!food) return bad(res, `No verified food found for barcode “${code}”. Check the digits, or add it as a custom food.`, 404);
  return ok(res, { food: foodView(food, req.user) });
});

app.get('/api/foods/:id', optionalAuth, (req, res) => {
  const food = findById('foods', req.params.id) || db.foods.find(f => f.slug === req.params.id);
  if (!food) return bad(res, 'Food not found.', 404);
  if (!food.verified && !(req.user && (food.ownerId === req.user.id || isAdminUser(req.user)))) {
    return bad(res, 'Food not found.', 404);
  }
  return ok(res, { food: foodView(food, req.user) });
});

app.post('/api/foods', authRequired, (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (!name) return bad(res, 'Food name is required.');
  const nutrients = cleanNutrients(b.nutrients || {});
  if (!nutrients.calories && !nutrients.protein && !nutrients.carbs && !nutrients.fat) {
    return bad(res, 'Enter at least the calories (and ideally macros) per 100 g.');
  }
  const food = {
    id: uid(),
    slug: uniqueSlug(slugify(b.slug || name)),
    name: name.slice(0, 120),
    category: String(b.category || 'Custom').slice(0, 60),
    servingName: String(b.servingName || '100 g').slice(0, 60),
    servingGrams: Math.max(1, Number(b.servingGrams) || 100),
    barcode: b.barcode ? String(b.barcode).trim().slice(0, 32) : null,
    isOrganic: !!b.isOrganic,
    verified: isAdminUser(req.user) ? !!b.verified : false,
    ownerId: req.user.id,
    tags: Array.isArray(b.tags) ? b.tags.map(t => String(t).trim()).filter(Boolean).slice(0, 12) : [],
    regions: cleanRegions(b.regions),
    description: String(b.description || '').slice(0, 500),
    nutrients,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  db.foods.push(food);
  saveDb(true);
  return ok(res, { food: foodView(food, req.user) }, 201);
});

function updateFoodHandler(req, res) {
  const food = findById('foods', req.params.id);
  if (!food) return bad(res, 'Food not found.', 404);
  if (food.ownerId !== req.user.id && !isAdminUser(req.user)) return bad(res, 'You can only edit your own custom foods.', 403);
  const b = req.body || {};
  if (b.name) food.name = String(b.name).trim().slice(0, 120);
  if (b.category) food.category = String(b.category).slice(0, 60);
  if (b.servingName) food.servingName = String(b.servingName).slice(0, 60);
  if (b.servingGrams !== undefined) food.servingGrams = Math.max(1, Number(b.servingGrams) || 100);
  if (b.barcode !== undefined) food.barcode = b.barcode ? String(b.barcode).trim().slice(0, 32) : null;
  if (b.isOrganic !== undefined) food.isOrganic = !!b.isOrganic;
  if (b.description !== undefined) food.description = String(b.description).slice(0, 500);
  if (Array.isArray(b.tags)) food.tags = b.tags.map(t => String(t).trim()).filter(Boolean).slice(0, 12);
  if (Array.isArray(b.regions)) food.regions = cleanRegions(b.regions);
  if (b.nutrients) food.nutrients = cleanNutrients(b.nutrients);
  if (isAdminUser(req.user) && b.verified !== undefined) food.verified = !!b.verified;
  food.updatedAt = new Date().toISOString();
  saveDb(true);
  return ok(res, { food: foodView(food, req.user) });
}
app.put('/api/foods/:id', authRequired, updateFoodHandler);
app.patch('/api/foods/:id', authRequired, updateFoodHandler);

app.delete('/api/foods/:id', authRequired, (req, res) => {
  const food = findById('foods', req.params.id);
  if (!food) return bad(res, 'Food not found.', 404);
  if (food.ownerId !== req.user.id && !isAdminUser(req.user)) return bad(res, 'You can only delete your own custom foods.', 403);
  db.foods = db.foods.filter(f => f.id !== food.id);
  db.favorites = db.favorites.filter(f => f.foodId !== food.id);
  saveDb(true);
  return ok(res, { message: 'Food deleted.' });
});

// Favorites
app.get('/api/favorites', authRequired, (req, res) => {
  const favs = db.favorites.filter(f => f.userId === req.user.id);
  const foods = favs.map(f => findById('foods', f.foodId)).filter(Boolean).map(f => foodView(f, req.user));
  return ok(res, { foods, favoriteIds: favs.map(f => f.foodId) });
});
app.post('/api/favorites/toggle', authRequired, (req, res) => {
  const { foodId } = req.body || {};
  const food = findById('foods', foodId) || db.foods.find(f => f.slug === foodId);
  if (!food) return bad(res, 'Food not found.', 404);
  const idx = db.favorites.findIndex(f => f.userId === req.user.id && f.foodId === food.id);
  let isFavorite;
  if (idx >= 0) { db.favorites.splice(idx, 1); isFavorite = false; }
  else { db.favorites.push({ userId: req.user.id, foodId: food.id }); isFavorite = true; }
  saveDb(true);
  return ok(res, { isFavorite, foodId: food.id });
});

// ---------------------------------------------------------------------------
// Diary
// ---------------------------------------------------------------------------
app.get('/api/diary', authRequired, (req, res) => {
  const date = isValidDateStr(req.query.date) ? req.query.date : todayStr();
  return ok(res, { day: daySummary(req.user, date) });
});

app.post('/api/diary', authRequired, (req, res) => {
  const b = req.body || {};
  const date = isValidDateStr(b.date) ? b.date : todayStr();
  const meal = MEALS.includes(b.meal) ? b.meal : 'breakfast';
  let name = '', nutrientsPer100 = null, grams = 0, sourceType = 'food', foodId = null, recipeId = null, unitLabel = '';

  if (b.recipeId) {
    const recipe = findById('recipes', b.recipeId) || db.recipes.find(r => r.slug === b.recipeId);
    if (!recipe) return bad(res, 'Recipe not found.', 404);
    const servings = Math.max(0.1, Number(b.servings) || 1);
    const totalGrams = (recipe.ingredients || []).reduce((s, i) => s + (i.grams || 0), 0) || 100;
    grams = round2(servings * (totalGrams / Math.max(1, recipe.servings || 1)));
    const per100 = {};
    for (const k of NUTRIENT_KEYS) per100[k] = round2(((recipe.nutrientsTotal?.[k] || 0) / totalGrams) * 100);
    nutrientsPer100 = per100;
    name = `Recipe: ${recipe.name}`;
    sourceType = 'recipe'; recipeId = recipe.id;
    unitLabel = `${servings} serving${servings === 1 ? '' : 's'}`;
  } else if (b.custom && typeof b.custom === 'object') {
    name = String(b.custom.name || '').trim();
    if (!name) return bad(res, 'Custom entry needs a name.');
    nutrientsPer100 = cleanNutrients(b.custom.nutrients || {});
    grams = Math.max(1, Number(b.grams) || Number(b.custom.grams) || 100);
    sourceType = 'custom';
    unitLabel = `${grams} g`;
  } else {
    const food = findById('foods', b.foodId) || (b.foodId ? db.foods.find(f => f.slug === b.foodId) : null);
    if (!food) return bad(res, 'Choose a food from the database (or scan a barcode).', 404);
    name = food.name;
    nutrientsPer100 = food.nutrients;
    grams = Math.max(1, Number(b.grams) || food.servingGrams || 100);
    sourceType = 'food'; foodId = food.id;
    unitLabel = `${grams} g`;
  }

  const entry = {
    id: uid(), userId: req.user.id, date, meal, sourceType, foodId, recipeId,
    name, grams: round2(grams), unitLabel,
    nutrientsPer100, nutrients: scaleNutrients(nutrientsPer100, grams),
    createdAt: new Date().toISOString()
  };
  db.diaryEntries.push(entry);
  saveDb(true);
  return ok(res, { entry, day: daySummary(req.user, date) }, 201);
});

// NOTE: must be registered before PUT /api/diary/:id or "note" is read as an id.
app.put('/api/diary/note', authRequired, (req, res) => {
  const { date, note } = req.body || {};
  const d = isValidDateStr(date) ? date : todayStr();
  let row = db.dayNotes.find(n => n.userId === req.user.id && n.date === d);
  if (!row) { row = { userId: req.user.id, date: d, note: '' }; db.dayNotes.push(row); }
  row.note = String(note || '').slice(0, 1000);
  saveDb(true);
  return ok(res, { note: row.note });
});

app.put('/api/diary/:id', authRequired, (req, res) => {
  const entry = db.diaryEntries.find(e => e.id === req.params.id && e.userId === req.user.id);
  if (!entry) return bad(res, 'Diary entry not found.', 404);
  const b = req.body || {};
  if (b.meal && MEALS.includes(b.meal)) entry.meal = b.meal;
  if (isValidDateStr(b.date)) entry.date = b.date;
  const grams = Math.max(1, Number(b.grams) || entry.grams);
  entry.grams = round2(grams);
  entry.unitLabel = `${entry.grams} g`;
  entry.nutrients = scaleNutrients(entry.nutrientsPer100, entry.grams);
  saveDb(true);
  return ok(res, { entry, day: daySummary(req.user, entry.date) });
});

app.delete('/api/diary/:id', authRequired, (req, res) => {
  const entry = db.diaryEntries.find(e => e.id === req.params.id && e.userId === req.user.id);
  if (!entry) return bad(res, 'Diary entry not found.', 404);
  db.diaryEntries = db.diaryEntries.filter(e => e.id !== entry.id);
  saveDb(true);
  return ok(res, { day: daySummary(req.user, entry.date), message: 'Entry removed.' });
});

app.post('/api/diary/copy-from', authRequired, (req, res) => {
  const { fromDate, toDate, meal } = req.body || {};
  if (!isValidDateStr(fromDate) || !isValidDateStr(toDate)) return bad(res, 'Both fromDate and toDate are required.');
  const source = db.diaryEntries.filter(e => e.userId === req.user.id && e.date === fromDate && (!meal || e.meal === meal));
  if (!source.length) return bad(res, `Nothing to copy: ${fromDate} has no entries.`, 404);
  const copies = source.map(e => ({
    ...e, id: uid(), date: toDate,
    nutrients: { ...e.nutrients }, nutrientsPer100: { ...e.nutrientsPer100 },
    createdAt: new Date().toISOString()
  }));
  db.diaryEntries.push(...copies);
  saveDb(true);
  return ok(res, { copied: copies.length, day: daySummary(req.user, toDate) }, 201);
});

app.get('/api/diary/recent', authRequired, (req, res) => {
  const mine = db.diaryEntries
    .filter(e => e.userId === req.user.id && e.sourceType === 'food' && e.foodId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const seen = new Set();
  const recent = [];
  for (const e of mine) {
    if (seen.has(e.foodId)) continue;
    seen.add(e.foodId);
    const food = findById('foods', e.foodId);
    if (food) recent.push({ food: foodView(food, req.user), lastGrams: e.grams, lastDate: e.date });
    if (recent.length >= 12) break;
  }
  return ok(res, { recent });
});

// ---------------------------------------------------------------------------
// Water
// ---------------------------------------------------------------------------
app.get('/api/water', authRequired, (req, res) => {
  const date = isValidDateStr(req.query.date) ? req.query.date : todayStr();
  const entries = db.waterEntries.filter(w => w.userId === req.user.id && w.date === date)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const totalMl = entries.reduce((s, w) => s + w.amountMl, 0);
  return ok(res, { date, entries, totalMl, goalMl: userTargets(req.user).waterMl || 2000 });
});
app.post('/api/water', authRequired, (req, res) => {
  const date = isValidDateStr(req.body?.date) ? req.body.date : todayStr();
  const amountMl = Math.round(Number(req.body?.amountMl) || 0);
  if (!(amountMl >= 10 && amountMl <= 3000)) return bad(res, 'Enter an amount between 10 ml and 3000 ml.');
  const entry = {
    id: uid(), userId: req.user.id, date, amountMl,
    label: String(req.body?.label || '').slice(0, 60),
    createdAt: new Date().toISOString()
  };
  db.waterEntries.push(entry);
  saveDb(true);
  const entries = db.waterEntries.filter(w => w.userId === req.user.id && w.date === date);
  return ok(res, { entry, totalMl: entries.reduce((s, w) => s + w.amountMl, 0), goalMl: userTargets(req.user).waterMl || 2000 }, 201);
});
app.delete('/api/water/:id', authRequired, (req, res) => {
  const before = db.waterEntries.length;
  db.waterEntries = db.waterEntries.filter(w => !(w.id === req.params.id && w.userId === req.user.id));
  if (db.waterEntries.length === before) return bad(res, 'Water entry not found.', 404);
  saveDb(true);
  return ok(res, { message: 'Water entry removed.' });
});

// ---------------------------------------------------------------------------
// Weight
// ---------------------------------------------------------------------------
app.get('/api/weight', authRequired, (req, res) => {
  const entries = db.weightEntries.filter(w => w.userId === req.user.id).sort((a, b) => a.date.localeCompare(b.date));
  return ok(res, { entries });
});
app.post('/api/weight', authRequired, (req, res) => {
  const date = isValidDateStr(req.body?.date) ? req.body.date : todayStr();
  const kg = round2(Number(req.body?.kg) || 0);
  if (!(kg >= 20 && kg <= 400)) return bad(res, 'Enter a weight between 20 kg and 400 kg.');
  let row = db.weightEntries.find(w => w.userId === req.user.id && w.date === date);
  if (!row) {
    row = { id: uid(), userId: req.user.id, date, kg, note: String(req.body?.note || '').slice(0, 200), createdAt: new Date().toISOString() };
    db.weightEntries.push(row);
  } else {
    row.kg = kg;
    if (req.body?.note !== undefined) row.note = String(req.body.note).slice(0, 200);
  }
  saveDb(true);
  const entries = db.weightEntries.filter(w => w.userId === req.user.id).sort((a, b) => a.date.localeCompare(b.date));
  return ok(res, { entry: row, entries }, 201);
});
app.put('/api/weight/:id', authRequired, (req, res) => {
  const row = db.weightEntries.find(w => w.id === req.params.id && w.userId === req.user.id);
  if (!row) return bad(res, 'Weight entry not found.', 404);
  const kg = round2(Number(req.body?.kg) || row.kg);
  if (!(kg >= 20 && kg <= 400)) return bad(res, 'Enter a weight between 20 kg and 400 kg.');
  row.kg = kg;
  if (isValidDateStr(req.body?.date)) row.date = req.body.date;
  if (req.body?.note !== undefined) row.note = String(req.body.note).slice(0, 200);
  saveDb(true);
  return ok(res, { entry: row });
});
app.delete('/api/weight/:id', authRequired, (req, res) => {
  db.weightEntries = db.weightEntries.filter(w => !(w.id === req.params.id && w.userId === req.user.id));
  saveDb(true);
  return ok(res, { message: 'Weight entry deleted.' });
});

// ---------------------------------------------------------------------------
// Exercise
// ---------------------------------------------------------------------------
app.get('/api/exercises', (_req, res) => ok(res, { exercises: db.exercises }));

app.get('/api/exercise-logs', authRequired, (req, res) => {
  const date = isValidDateStr(req.query.date) ? req.query.date : todayStr();
  const logs = db.exerciseLogs.filter(x => x.userId === req.user.id && x.date === date);
  return ok(res, { date, logs, burned: Math.round(logs.reduce((s, x) => s + (x.caloriesBurned || 0), 0)) });
});

app.post('/api/exercise-logs', authRequired, (req, res) => {
  const b = req.body || {};
  const date = isValidDateStr(b.date) ? b.date : todayStr();
  const minutes = Math.max(1, Math.min(600, Number(b.minutes) || 0));
  if (!minutes) return bad(res, 'Enter the duration in minutes.');
  let name = '', met = 0;
  if (b.exerciseId) {
    const ex = db.exercises.find(x => x.id === b.exerciseId);
    if (!ex) return bad(res, 'Unknown exercise.', 404);
    name = ex.name; met = ex.met;
  } else {
    name = String(b.name || 'Exercise').slice(0, 80);
    met = Math.max(0.5, Math.min(20, Number(b.met) || 4));
  }
  const weightKg = Number(req.user.profile?.weightKg) || 70;
  const caloriesBurned = Math.round(met * weightKg * (minutes / 60));
  const log = {
    id: uid(), userId: req.user.id, date, name, met, minutes, weightKgUsed: weightKg,
    caloriesBurned, createdAt: new Date().toISOString()
  };
  db.exerciseLogs.push(log);
  saveDb(true);
  return ok(res, { log }, 201);
});

app.delete('/api/exercise-logs/:id', authRequired, (req, res) => {
  db.exerciseLogs = db.exerciseLogs.filter(x => !(x.id === req.params.id && x.userId === req.user.id));
  saveDb(true);
  return ok(res, { message: 'Exercise log removed.' });
});

// ---------------------------------------------------------------------------
// Recipes
// ---------------------------------------------------------------------------
app.get('/api/recipes', optionalAuth, (req, res) => {
  const q = String(req.query.q || req.query.search || '').toLowerCase().trim();
  const tag = String(req.query.tag || '').trim();
  let list = db.recipes.slice();
  if (!isAdminUser(req.user)) list = list.filter(r => !r.ownerId || r.ownerId === req.user?.id);
  if (q) list = list.filter(r => r.name.toLowerCase().includes(q) || (r.tags || []).some(t => t.includes(q)));
  if (tag) list = list.filter(r => (r.tags || []).includes(tag));
  list.sort((a, b) => a.name.localeCompare(b.name));
  return ok(res, { recipes: list.map(recipeView) });
});

app.get('/api/recipes/:id', optionalAuth, (req, res) => {
  const recipe = findById('recipes', req.params.id) || db.recipes.find(r => r.slug === req.params.id);
  if (!recipe) return bad(res, 'Recipe not found.', 404);
  return ok(res, { recipe: recipeView(recipe) });
});

app.post('/api/recipes', authRequired, (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (!name) return bad(res, 'Recipe name is required.');
  const { ingredients, totals, totalGrams } = computeRecipeFields(b.ingredients);
  if (!ingredients.length) return bad(res, 'Add at least one ingredient from the food database.');
  const servings = Math.max(1, Math.round(Number(b.servings) || 1));
  const perServing = {};
  for (const k of NUTRIENT_KEYS) perServing[k] = round2((totals[k] || 0) / servings);
  const recipe = {
    id: uid(), name: name.slice(0, 120), slug: slugify(name) + '-' + uid().slice(0, 6),
    description: String(b.description || '').slice(0, 1000),
    instructions: String(b.instructions || '').slice(0, 4000),
    servings, timeMinutes: Math.max(1, Number(b.timeMinutes) || 20),
    difficulty: ['Easy', 'Medium', 'Hard'].includes(b.difficulty) ? b.difficulty : 'Easy',
    tags: Array.isArray(b.tags) ? b.tags.map(t => String(t).trim()).filter(Boolean).slice(0, 12) : [],
    ownerId: req.user.id, ingredients,
    nutrientsTotal: totals, nutrientsPerServing: perServing, totalGrams,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  };
  db.recipes.push(recipe);
  saveDb(true);
  return ok(res, { recipe: recipeView(recipe) }, 201);
});

app.put('/api/recipes/:id', authRequired, (req, res) => {
  const recipe = findById('recipes', req.params.id);
  if (!recipe) return bad(res, 'Recipe not found.', 404);
  if (recipe.ownerId !== req.user.id && !isAdminUser(req.user)) return bad(res, 'You can only edit your own recipes.', 403);
  const b = req.body || {};
  if (b.name) recipe.name = String(b.name).trim().slice(0, 120);
  if (b.description !== undefined) recipe.description = String(b.description).slice(0, 1000);
  if (b.instructions !== undefined) recipe.instructions = String(b.instructions).slice(0, 4000);
  if (b.servings !== undefined) recipe.servings = Math.max(1, Math.round(Number(b.servings) || 1));
  if (b.timeMinutes !== undefined) recipe.timeMinutes = Math.max(1, Number(b.timeMinutes) || 20);
  if (b.difficulty) recipe.difficulty = ['Easy', 'Medium', 'Hard'].includes(b.difficulty) ? b.difficulty : recipe.difficulty;
  if (Array.isArray(b.tags)) recipe.tags = b.tags.map(t => String(t).trim()).filter(Boolean).slice(0, 12);
  if (Array.isArray(b.ingredients)) {
    const { ingredients, totals, totalGrams } = computeRecipeFields(b.ingredients);
    if (ingredients.length) {
      recipe.ingredients = ingredients;
      recipe.nutrientsTotal = totals;
      recipe.totalGrams = totalGrams;
    }
  }
  const perServing = {};
  for (const k of NUTRIENT_KEYS) perServing[k] = round2((recipe.nutrientsTotal?.[k] || 0) / Math.max(1, recipe.servings));
  recipe.nutrientsPerServing = perServing;
  recipe.updatedAt = new Date().toISOString();
  saveDb(true);
  return ok(res, { recipe: recipeView(recipe) });
});

app.delete('/api/recipes/:id', authRequired, (req, res) => {
  const recipe = findById('recipes', req.params.id);
  if (!recipe) return bad(res, 'Recipe not found.', 404);
  if (recipe.ownerId !== req.user.id && !isAdminUser(req.user)) return bad(res, 'You can only delete your own recipes.', 403);
  db.recipes = db.recipes.filter(r => r.id !== recipe.id);
  saveDb(true);
  return ok(res, { message: 'Recipe deleted.' });
});

// ---------------------------------------------------------------------------
// Meal planner + grocery list
// ---------------------------------------------------------------------------
function plannerItemView(item) { return { ...item }; }

app.get('/api/planner', authRequired, (req, res) => {
  const week = isValidDateStr(req.query.week) ? mondayOf(req.query.week) : mondayOf(todayStr());
  const end = shiftDate(week, 7);
  const items = db.plannerItems.filter(p => p.userId === req.user.id && p.date >= week && p.date < end);
  return ok(res, { weekStart: week, items: items.map(plannerItemView) });
});

app.put('/api/planner', authRequired, (req, res) => {
  const b = req.body || {};
  const date = isValidDateStr(b.date) ? b.date : todayStr();
  const meal = MEALS.includes(b.meal) ? b.meal : 'lunch';
  const refType = b.refType === 'recipe' ? 'recipe' : 'food';
  let item;
  if (refType === 'recipe') {
    const recipe = findById('recipes', b.refId) || db.recipes.find(r => r.slug === b.refId);
    if (!recipe) return bad(res, 'Recipe not found.', 404);
    item = {
      refType, refId: recipe.id, name: recipe.name, grams: Math.round((recipe.totalGrams || 100) / Math.max(1, recipe.servings)),
      nutrients: recipe.nutrientsPerServing,
      groceryItems: (recipe.ingredients || []).map(i => ({
        foodId: i.foodId, foodName: i.foodName,
        grams: round2((i.grams || 0) / Math.max(1, recipe.servings))
      }))
    };
  } else {
    const food = findById('foods', b.refId) || db.foods.find(f => f.slug === b.refId);
    if (!food) return bad(res, 'Food not found.', 404);
    const grams = Math.max(1, Number(b.grams) || food.servingGrams || 100);
    item = {
      refType, refId: food.id, name: food.name, grams,
      nutrients: scaleNutrients(food.nutrients, grams),
      groceryItems: [{ foodId: food.id, foodName: food.name, grams }]
    };
  }
  let row = db.plannerItems.find(p => p.userId === req.user.id && p.date === date && p.meal === meal);
  if (!row) {
    row = { id: uid(), userId: req.user.id, date, meal };
    db.plannerItems.push(row);
  }
  Object.assign(row, item, { updatedAt: new Date().toISOString() });
  saveDb(true);
  return ok(res, { item: plannerItemView(row) });
});

app.delete('/api/planner', authRequired, (req, res) => {
  const date = req.query.date || req.body?.date;
  const meal = req.query.meal || req.body?.meal;
  db.plannerItems = db.plannerItems.filter(p => !(p.userId === req.user.id && p.date === date && p.meal === meal));
  saveDb(true);
  return ok(res, { message: 'Planned meal cleared.' });
});

app.get('/api/planner/grocery', authRequired, (req, res) => {
  const week = isValidDateStr(req.query.week) ? mondayOf(req.query.week) : mondayOf(todayStr());
  const end = shiftDate(week, 7);
  const items = db.plannerItems.filter(p => p.userId === req.user.id && p.date >= week && p.date < end);
  const map = new Map();
  for (const item of items) {
    for (const g of item.groceryItems || []) {
      const cur = map.get(g.foodId) || { foodId: g.foodId, foodName: g.foodName, grams: 0 };
      cur.grams = round2(cur.grams + (g.grams || 0));
      map.set(g.foodId, cur);
    }
  }
  const grocery = [...map.values()].sort((a, b) => a.foodName.localeCompare(b.foodName));
  return ok(res, { weekStart: week, grocery, plannedMeals: items.length });
});

// ---------------------------------------------------------------------------
// Stats / progress
// ---------------------------------------------------------------------------
app.get('/api/stats/summary', authRequired, (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 14));
  const targets = userTargets(req.user);
  const today = todayStr();
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = shiftDate(today, -i);
    const entries = dayEntries(req.user.id, date);
    const totals = totalsOf(entries);
    const waterMl = db.waterEntries.filter(w => w.userId === req.user.id && w.date === date).reduce((s, w) => s + w.amountMl, 0);
    const weight = db.weightEntries.find(w => w.userId === req.user.id && w.date === date)?.kg ?? null;
    const burned = Math.round(db.exerciseLogs.filter(x => x.userId === req.user.id && x.date === date).reduce((s, x) => s + (x.caloriesBurned || 0), 0));
    series.push({ date, ...totals, waterMl, weightKg: weight, burned, logged: entries.length > 0 });
  }

  const loggedDays = series.filter(s => s.logged);
  const avgCalories = loggedDays.length ? Math.round(loggedDays.reduce((s, d) => s + d.calories, 0) / loggedDays.length) : 0;
  const onTargetDays = loggedDays.filter(d => targets.calories && Math.abs(d.calories - targets.calories) <= targets.calories * 0.15).length;

  // Streak: consecutive logged days ending today (or yesterday if today empty so far).
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const date = shiftDate(today, -i);
    const has = db.diaryEntries.some(e => e.userId === req.user.id && e.date === date);
    if (!has && i === 0) continue;
    if (!has) break;
    streak++;
  }

  const weights = db.weightEntries.filter(w => w.userId === req.user.id).sort((a, b) => a.date.localeCompare(b.date));
  const latestWeight = weights.length ? weights[weights.length - 1] : null;
  const oldestWeight = weights.length ? weights[0] : null;
  const weightChange = latestWeight && oldestWeight && weights.length > 1
    ? round2(latestWeight.kg - oldestWeight.kg) : null;

  const nutrientTotals = emptyNutrients();
  for (const d of loggedDays) for (const k of NUTRIENT_KEYS) nutrientTotals[k] = round2(nutrientTotals[k] + (d[k] || 0));

  return ok(res, {
    days, series, targets,
    avgCalories, onTargetDays, loggedDays: loggedDays.length, streak,
    latestWeight, weightChange, weights,
    nutrientTotals,
    totals: {
      diaryEntries: db.diaryEntries.filter(e => e.userId === req.user.id).length,
      recipes: db.recipes.filter(r => r.ownerId === req.user.id).length,
      customFoods: db.foods.filter(f => f.ownerId === req.user.id).length
    }
  });
});

// ---------------------------------------------------------------------------
// Subscription (pending → admin confirms → active)
// ---------------------------------------------------------------------------
app.post('/api/subscription/checkout', authRequired, (req, res) => {
  const plan = req.body?.plan === 'plus' ? 'plus' : 'free';
  if (plan === 'free') {
    req.user.plan = 'free';
    saveDb(true);
    return ok(res, { subscription: null, user: publicUser(req.user) });
  }
  let sub = db.subscriptions.find(s => s.userId === req.user.id && s.plan === 'plus' && s.status === 'pending');
  if (!sub) {
    sub = {
      id: uid(), userId: req.user.id, userEmail: req.user.email, plan: 'plus',
      amountUSD: 4.99, status: 'pending',
      paymentMethod: String(req.body?.paymentMethod || 'Mobile Money / Bank transfer').slice(0, 80),
      reference: String(req.body?.reference || '').slice(0, 120),
      createdAt: new Date().toISOString()
    };
    db.subscriptions.push(sub);
  }
  saveDb(true);
  return ok(res, { subscription: sub }, 201);
});

app.get('/api/subscription/me', authRequired, (req, res) => {
  const subs = db.subscriptions.filter(s => s.userId === req.user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return ok(res, { subscription: subs[0] || null, plan: req.user.plan || 'free' });
});

// ---------------------------------------------------------------------------
// Export (your data, as JSON — the client turns stats into CSV too)
// ---------------------------------------------------------------------------
app.get('/api/export', authRequired, (req, res) => {
  const id = req.user.id;
  const data = {
    exportedAt: new Date().toISOString(),
    user: publicUser(req.user),
    diaryEntries: db.diaryEntries.filter(e => e.userId === id),
    waterEntries: db.waterEntries.filter(w => w.userId === id),
    weightEntries: db.weightEntries.filter(w => w.userId === id),
    exerciseLogs: db.exerciseLogs.filter(x => x.userId === id),
    favorites: db.favorites.filter(f => f.userId === id),
    plannerItems: db.plannerItems.filter(p => p.userId === id),
    recipes: db.recipes.filter(r => r.ownerId === id),
    customFoods: db.foods.filter(f => f.ownerId === id)
  };
  res.setHeader('Content-Disposition', 'attachment; filename="mabi-export.json"');
  return ok(res, { data });
});

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
// Admin monitoring center — live KPIs, fleet positions, revenue series.
app.get('/api/admin/monitoring', authRequired, adminRequired, (_req, res) => {
  const today = todayStr();
  const days = [];
  for (let i = 13; i >= 0; i--) {
    days.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  }
  const ordersOn = date => db.orders.filter(o => String(o.createdAt || '').slice(0, 10) === date);
  const series = days.map(date => ({
    date,
    orders: ordersOn(date).length,
    revenue: round2(ordersOn(date).filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + (o.total || 0), 0))
  }));
  const byStatus = {};
  for (const o of db.orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const productQty = new Map();
  for (const o of db.orders) {
    if (o.status === 'cancelled') continue;
    for (const it of o.items || []) productQty.set(it.name, (productQty.get(it.name) || 0) + it.qty);
  }
  const topProducts = [...productQty.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, qty]) => ({ name, qty }));
  const nowMs = Date.now();
  const liveCouriers = db.couriers
    .filter(c => Number.isFinite(c.lat) && Number.isFinite(c.lng))
    .map(c => {
      const order = c.currentOrderId ? findById('orders', c.currentOrderId) : null;
      return {
        id: c.id, name: c.name, vehicle: c.vehicle, city: c.city, province: c.province,
        lat: c.lat, lng: c.lng, updatedAt: c.updatedAt || null, available: c.available !== false,
        order: order && order.customer ? {
          code: order.code, status: order.status,
          customerLat: order.customer.lat ?? null, customerLng: order.customer.lng ?? null
        } : null
      };
    });
  const validOrders = db.orders.filter(o => o.status !== 'cancelled');
  ok(res, {
    kpis: {
      users: db.users.length,
      admins: db.users.filter(u => u.role === 'admin').length,
      newUsersToday: db.users.filter(u => String(u.createdAt || '').slice(0, 10) === today).length,
      foods: db.foods.length, stores: db.stores.length, products: db.storeProducts.length,
      ordersTotal: db.orders.length,
      ordersToday: ordersOn(today).length,
      revenueTotal: round2(validOrders.reduce((sum, o) => sum + (o.total || 0), 0)),
      revenueToday: round2(ordersOn(today).filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + (o.total || 0), 0)),
      activeDeliveries: db.orders.filter(o => ['picked_up', 'on_the_way'].includes(o.status)).length,
      pendingOrders: db.orders.filter(o => o.status === 'pending').length,
      couriersTotal: db.couriers.length,
      couriersOnline: db.couriers.filter(c => c.updatedAt && nowMs - new Date(c.updatedAt).getTime() < 120000).length
    },
    series,
    ordersByStatus: byStatus,
    topProducts,
    liveCouriers,
    stores: db.stores.map(s2 => ({ id: s2.id, name: s2.name, city: s2.city, lat: s2.lat, lng: s2.lng })),
    recentOrders: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
    recentUsers: [...db.users]
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, 8)
      .map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role, plan: u.plan, createdAt: u.createdAt })),
    system: {
      storage: storageMode(),
      uptimeSec: Math.round(process.uptime()),
      memoryMB: Math.round(process.memoryUsage().rss / 1048576),
      serverTime: new Date().toISOString()
    }
  });
});

// Finance & management follow-up — revenue, payouts, alerts (admin only)
app.get('/api/admin/finance', authRequired, adminRequired, (req, res) => {
  const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
  ok(res, computeFinance(db, days));
});
app.put('/api/admin/finance/settings', authRequired, adminRequired, (req, res) => {
  const body = req.body || {};
  const commissionPct = Number(body.commissionPct);
  const courierFeeSharePct = Number(body.courierFeeSharePct);
  const lowStockThreshold = Number(body.lowStockThreshold);
  if (!Number.isFinite(commissionPct) || commissionPct < 0 || commissionPct > 100) return bad(res, 'commissionPct must be between 0 and 100.');
  if (!Number.isFinite(courierFeeSharePct) || courierFeeSharePct < 0 || courierFeeSharePct > 100) return bad(res, 'courierFeeSharePct must be between 0 and 100.');
  if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0 || lowStockThreshold > 1000) return bad(res, 'lowStockThreshold must be between 0 and 1000.');
  const s2 = ensureFinanceSettings(db);
  s2.commissionPct = commissionPct;
  s2.courierFeeSharePct = courierFeeSharePct;
  s2.lowStockThreshold = Math.floor(lowStockThreshold);
  s2.updatedAt = new Date().toISOString();
  saveDb(true);
  return ok(res, { settings: financeSettingsView(s2) });
});
app.get('/api/admin/finance/export-orders.csv', authRequired, adminRequired, (req, res) => {
  const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="mabi-orders-${days}d.csv"`);
  res.send(ordersCsv(db, days));
});
app.get('/api/admin/finance/export-payouts.csv', authRequired, adminRequired, (req, res) => {
  const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="mabi-payouts-${days}d.csv"`);
  res.send(payoutsCsv(db, days));
});

app.get('/api/admin/stats', authRequired, adminRequired, (_req, res) => {
  ok(res, {
    users: db.users.length,
    foods: db.foods.length,
    pendingFoods: db.foods.filter(f => !f.verified).length,
    recipes: db.recipes.length,
    diaryEntries: db.diaryEntries.length,
    pendingSubscriptions: db.subscriptions.filter(s => s.status === 'pending').length,
    subscriptions: db.subscriptions.length
  });
});

app.get('/api/admin/users', authRequired, adminRequired, (_req, res) => {
  ok(res, { users: db.users.map(publicUser) });
});

app.patch('/api/admin/users/:id', authRequired, adminRequired, (req, res) => {
  const user = findById('users', req.params.id);
  if (!user) return bad(res, 'User not found.', 404);
  const b = req.body || {};
  if (b.role && ['user', 'admin', 'guest', 'owner'].includes(b.role)) {
    if (user.id === req.user.id && b.role !== 'admin') return bad(res, 'You cannot demote your own admin account.');
    if (user.role === 'admin' && b.role !== 'admin' && db.users.filter(u => u.role === 'admin').length <= 1) {
      return bad(res, 'Mabi must keep at least one administrator.');
    }
    user.role = b.role;
  }
  if (b.isActive !== undefined) {
    if (user.id === req.user.id) return bad(res, 'You cannot disable your own account.');
    user.isActive = !!b.isActive;
  }
  if (b.plan && ['free', 'plus'].includes(b.plan)) user.plan = b.plan;
  saveDb(true);
  return ok(res, { user: publicUser(user) });
});

app.get('/api/admin/subscriptions', authRequired, adminRequired, (_req, res) => {
  const subs = db.subscriptions.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  ok(res, { subscriptions: subs });
});

app.patch('/api/admin/subscriptions/:id', authRequired, adminRequired, (req, res) => {
  const sub = db.subscriptions.find(s => s.id === req.params.id);
  if (!sub) return bad(res, 'Subscription order not found.', 404);
  const status = String(req.body?.status || '');
  if (!['active', 'pending', 'rejected'].includes(status)) return bad(res, 'Status must be active, pending or rejected.');
  sub.status = status;
  sub.updatedAt = new Date().toISOString();
  const user = findById('users', sub.userId);
  if (user) {
    user.plan = status === 'active' ? 'plus' : 'free';
    if (status === 'active') sub.endsAt = shiftDate(todayStr(), 30);
  }
  saveDb(true);
  return ok(res, { subscription: sub });
});

// ---------------------------------------------------------------------------
// Static client + SPA fallback
// ---------------------------------------------------------------------------
// Offline map tile packs (optional — generated by scripts/download-map-tiles.mjs)
app.use('/offline-tiles', express.static(TILES_DIR, { maxAge: '7d' }));
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-store');
    }
  }));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => res.json({
    success: true, service: 'Mabi API', tagline: 'eat healthy, eat organic',
    message: 'API is running. Build the client (npm run build) or run it in dev mode (npm run dev:client).',
    health: '/api/health'
  }));
}

// ---------------------------------------------------------------------------
// Market — supermarkets, orders & live GPS delivery tracking
// ---------------------------------------------------------------------------
function signCourierToken(courier) {
  return jwt.sign({ courierId: courier.id, type: 'courier' }, JWT_SECRET, { expiresIn: '7d' });
}
function courierRequired(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return bad(res, 'Courier authentication required.', 401);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.type !== 'courier' || !payload.courierId) return bad(res, 'Courier authentication required.', 401);
    const courier = findById('couriers', payload.courierId);
    if (!courier) return bad(res, 'Courier not found.', 401);
    req.courier = courier;
    next();
  } catch {
    return bad(res, 'Courier session expired. Please log in again.', 401);
  }
}
function courierView(c) {
  if (!c) return null;
  const { pinHash, ...safe } = c;
  return safe;
}
const STATUS_RANK = { pending: 0, confirmed: 1, preparing: 2, picked_up: 3, on_the_way: 4, delivered: 5, cancelled: 6 };
// Server-side GPS simulation: the biker keeps moving (and customers keep
// seeing live positions) even if the courier closes their browser tab.
const simTimers = new Map();
function stopSimulation(orderId) {
  const sim = simTimers.get(orderId);
  if (sim) { clearInterval(sim.timer); simTimers.delete(orderId); }
}
function setOrderStatus(order, status, note = '') {
  order.status = status;
  order.updatedAt = new Date().toISOString();
  order.timeline.push({ status, at: order.updatedAt, note });
  if (status === 'delivered' || status === 'cancelled') stopSimulation(order.id);
}
function restockOrder(order) {
  for (const li of order.items || []) {
    const prod = findById('storeProducts', li.productId);
    if (prod) prod.stock += li.qty;
  }
}
function releaseCourier(order) {
  if (order.courierId) {
    const c = findById('couriers', order.courierId);
    if (c && c.currentOrderId === order.id) { c.currentOrderId = null; c.updatedAt = new Date().toISOString(); }
  }
}
function orderPublicView(order) {
  const courier = order.courierId ? findById('couriers', order.courierId) : null;
  return {
    id: order.id, code: order.code, status: order.status,
    createdAt: order.createdAt, updatedAt: order.updatedAt,
    items: order.items, subtotal: order.subtotal, deliveryFee: order.deliveryFee,
    total: order.total, distanceKm: order.distanceKm, etaMinutes: order.etaMinutes,
    paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus,
    timeline: order.timeline,
    store: { name: order.storeName, city: order.storeCity, lat: order.storeLat, lng: order.storeLng },
    customer: {
      name: order.customer.name, province: order.customer.province,
      city: order.customer.city, commune: order.customer.commune,
      lat: order.customer.lat, lng: order.customer.lng
    },
    courier: courier ? {
      name: courier.name, vehicle: courier.vehicle,
      lat: order.delivery?.lat ?? null, lng: order.delivery?.lng ?? null,
      updatedAt: order.delivery?.updatedAt ?? null
    } : null
  };
}

// Stores (public catalogue)
app.get('/api/market/stores', optionalAuth, (req, res) => {
  const { province, city, q } = req.query;
  let list = db.stores.filter(st => st.isOpen !== false);
  if (province) list = list.filter(st => st.province === province);
  if (city) list = list.filter(st => st.city === city);
  if (q) {
    const needle = String(q).toLowerCase();
    list = list.filter(st => `${st.name} ${st.city} ${st.province}`.toLowerCase().includes(needle));
  }
  const stores = list.map(st => ({
    ...storePublicView(st, req.user),
    productCount: db.storeProducts.filter(pr => pr.storeId === st.id).length
  }));
  ok(res, { stores });
});

app.get('/api/market/stores/:id', optionalAuth, (req, res) => {
  const store = findById('stores', req.params.id);
  if (!store) return bad(res, 'Store not found.', 404);
  const products = db.storeProducts.filter(pr => pr.storeId === store.id);
  ok(res, { store: storePublicView(store, req.user), products });
});

// Create an order (guest or logged in). Prices always come from the server.
app.post('/api/market/orders', optionalAuth, (req, res) => {
  const { storeId, items, customer, paymentMethod, note } = req.body || {};
  const store = findById('stores', storeId);
  if (!store) return bad(res, 'Store not found.', 404);
  if (store.isOpen === false) return bad(res, 'This store is currently closed.', 400);
  if (!Array.isArray(items) || items.length === 0) return bad(res, 'Your cart is empty.', 400);
  if (!customer || !String(customer.name || '').trim() || !String(customer.phone || '').trim()) {
    return bad(res, 'Name and phone number are required for delivery.', 400);
  }
  const lineItems = [];
  let subtotal = 0;
  for (const it of items) {
    const product = findById('storeProducts', it.productId);
    if (!product || product.storeId !== store.id) {
      return bad(res, 'A product in your cart does not belong to this store.', 400);
    }
    const qty = Math.max(1, Math.min(999, parseInt(it.qty, 10) || 0));
    if (product.stock < qty) return bad(res, `Not enough stock for ${product.name} (only ${product.stock} left).`, 400);
    const lineTotal = round2(product.price * qty);
    subtotal = round2(subtotal + lineTotal);
    lineItems.push({ productId: product.id, foodId: product.foodId, name: product.name, qty, unitPrice: product.price, lineTotal });
  }
  const custLat = Number(customer.lat);
  const custLng = Number(customer.lng);
  const hasCoords = Number.isFinite(custLat) && Number.isFinite(custLng) && custLat !== 0 && custLng !== 0;
  const distanceKm = hasCoords ? haversineKm({ lat: store.lat, lng: store.lng }, { lat: custLat, lng: custLng }) : null;
  const deliveryFee = deliveryFeeFor(distanceKm, subtotal);
  const id = uid();
  const nowIso = new Date().toISOString();
  const order = {
    id, code: `MAB-${id.slice(0, 6).toUpperCase()}`,
    userId: req.user ? req.user.id : null,
    storeId: store.id, storeName: store.name, storeCity: store.city,
    storeLat: store.lat, storeLng: store.lng,
    customer: {
      name: String(customer.name).slice(0, 80), phone: String(customer.phone).slice(0, 30),
      address: String(customer.address || '').slice(0, 200),
      province: customer.province || '', city: customer.city || '', commune: customer.commune || '',
      lat: hasCoords ? custLat : null, lng: hasCoords ? custLng : null
    },
    items: lineItems, subtotal, deliveryFee, total: round2(subtotal + deliveryFee),
    distanceKm, etaMinutes: etaMinutesFor(distanceKm),
    paymentMethod: PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : 'Cash on delivery',
    paymentStatus: 'pending', status: 'pending',
    courierId: null, courierName: null,
    note: String(note || '').slice(0, 300),
    delivery: { lat: null, lng: null, updatedAt: null },
    timeline: [{ status: 'pending', at: nowIso, note: '' }],
    createdAt: nowIso, updatedAt: nowIso
  };
  for (const li of lineItems) {
    const prod = findById('storeProducts', li.productId);
    if (prod) prod.stock -= li.qty;
  }
  db.orders.push(order);
  saveDb(true);
  ok(res, { order }, 201);
});

// My orders (logged in)
app.get('/api/market/orders/mine', authRequired, (req, res) => {
  const orders = db.orders
    .filter(o => o.userId === req.user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  ok(res, { orders });
});

// Cancel a pending order (owner)
app.post('/api/market/orders/:id/cancel', authRequired, (req, res) => {
  const order = findById('orders', req.params.id);
  if (!order || order.userId !== req.user.id) return bad(res, 'Order not found.', 404);
  if (order.status !== 'pending') return bad(res, 'Only pending orders can be cancelled.', 400);
  restockOrder(order);
  setOrderStatus(order, 'cancelled', 'Cancelled by customer');
  saveDb(true);
  ok(res, { order });
});

// Public live tracking: order code + phone
app.get('/api/market/orders/track', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  const order = db.orders.find(o => o.code === code);
  if (!order) return bad(res, 'Order not found. Check the order code (e.g. MAB-AB12CD).', 404);
  if (!phonesMatch(order.customer.phone, req.query.phone || '')) {
    return bad(res, 'Phone number does not match this order.', 403);
  }
  ok(res, { order: orderPublicView(order) });
});

// Courier login (phone + PIN)
app.post('/api/market/courier/login', async (req, res) => {
  const { phone, pin } = req.body || {};
  const norm = String(phone || '').replace(/\D/g, '');
  const courier = db.couriers.find(c => {
    const n = String(c.phone || '').replace(/\D/g, '');
    return n && (n === norm || n.endsWith(norm.slice(-9)) || norm.endsWith(n.slice(-9)));
  });
  if (!courier) return bad(res, 'Courier not found. Check the phone number.', 404);
  const valid = await bcrypt.compare(String(pin || ''), courier.pinHash);
  if (!valid) return bad(res, 'Incorrect PIN.', 401);
  ok(res, { token: signCourierToken(courier), courier: courierView(courier) });
});

// Courier: my assigned orders
app.get('/api/courier/orders', courierRequired, (req, res) => {
  const orders = db.orders
    .filter(o => o.courierId === req.courier.id && !['delivered', 'cancelled'].includes(o.status))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  ok(res, { orders, courier: courierView(req.courier) });
});

// Courier: advance delivery status
app.post('/api/courier/orders/:id/status', courierRequired, (req, res) => {
  const order = findById('orders', req.params.id);
  if (!order || order.courierId !== req.courier.id) return bad(res, 'Order not found for this courier.', 404);
  const { status } = req.body || {};
  if (!['picked_up', 'on_the_way', 'delivered'].includes(status)) {
    return bad(res, 'Couriers can only set: picked_up, on_the_way, delivered.', 400);
  }
  if (['delivered', 'cancelled'].includes(order.status)) return bad(res, 'This order is already finished.', 400);
  if (STATUS_RANK[status] <= STATUS_RANK[order.status]) return bad(res, 'This step is already done.', 400);
  setOrderStatus(order, status, `By ${req.courier.name}`);
  if (status === 'delivered') {
    order.paymentStatus = 'paid';
    releaseCourier(order);
  }
  saveDb(true);
  ok(res, { order });
});

// Courier: live GPS position (browser geolocation or simulated route)
app.post('/api/courier/location', courierRequired, (req, res) => {
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return bad(res, 'Invalid GPS coordinates.', 400);
  }
  const nowIso = new Date().toISOString();
  req.courier.lat = lat;
  req.courier.lng = lng;
  req.courier.updatedAt = nowIso;
  const order = req.courier.currentOrderId ? findById('orders', req.courier.currentOrderId) : null;
  if (order && !['delivered', 'cancelled'].includes(order.status)) {
    order.delivery = { lat, lng, updatedAt: nowIso };
    order.updatedAt = nowIso;
  }
  const parcel = req.courier.currentParcelId ? findById('deliveries', req.courier.currentParcelId) : null;
  if (parcel && !['delivered', 'cancelled'].includes(parcel.status)) {
    pushTrail(parcel, lat, lng);
    parcel.updatedAt = nowIso;
  }
  saveDb();
  ok(res, { courier: courierView(req.courier) });
});

// Courier: server-side simulated delivery route (demo / no-GPS fallback).
// Moves the courier from the store to the customer every 2s (~80s trip);
// the customer tracking page polls these positions live.
app.post('/api/courier/orders/:id/simulate', courierRequired, (req, res) => {
  const order = findById('orders', req.params.id);
  if (!order || order.courierId !== req.courier.id) return bad(res, 'Order not found for this courier.', 404);
  if (['delivered', 'cancelled'].includes(order.status)) return bad(res, 'This order is already finished.', 400);
  const from = (order.storeLat != null && order.storeLng != null) ? [order.storeLat, order.storeLng] : null;
  const to = (order.customer.lat != null && order.customer.lng != null) ? [order.customer.lat, order.customer.lng] : null;
  if (!from || !to) return bad(res, 'GPS coordinates are missing for this delivery.', 400);
  if (STATUS_RANK[order.status] < STATUS_RANK.picked_up) setOrderStatus(order, 'picked_up', `By ${req.courier.name}`);
  if (STATUS_RANK[order.status] < STATUS_RANK.on_the_way) setOrderStatus(order, 'on_the_way', `By ${req.courier.name}`);
  stopSimulation(order.id);
  const TOTAL = 40;
  let step = 0;
  const timer = setInterval(() => {
    step += 1;
    const p2 = Math.min(1, step / TOTAL);
    const tIso = new Date().toISOString();
    req.courier.lat = from[0] + (to[0] - from[0]) * p2;
    req.courier.lng = from[1] + (to[1] - from[1]) * p2;
    req.courier.updatedAt = tIso;
    order.delivery = { lat: req.courier.lat, lng: req.courier.lng, updatedAt: tIso };
    order.updatedAt = tIso;
    saveDb();
    if (p2 >= 1) stopSimulation(order.id);
  }, 2000);
  simTimers.set(order.id, { timer });
  saveDb(true);
  ok(res, { simulating: true, order });
});
app.post('/api/courier/orders/:id/simulate/stop', courierRequired, (req, res) => {
  stopSimulation(req.params.id);
  ok(res, { simulating: false });
});


// ---------------------------------------------------------------------------
// Shop / supermarket owner workspace — same orders, products, couriers and
// finance data as the customer market + admin console, but strictly scoped
// to the stores linked to the signed-in owner (admins see every store).
// ---------------------------------------------------------------------------
function applyMarketOrderUpdate(order, body, note = 'Updated by admin') {
  const { status, courierId, paymentStatus } = body || {};
  let courier = null;
  if (courierId !== undefined && courierId !== null && courierId !== '') {
    courier = findById('couriers', courierId);
    if (!courier) return { error: 'Courier not found.', status: 404 };
    const busyOrder = courier.currentOrderId ? findById('orders', courier.currentOrderId) : null;
    if (courier.currentOrderId && courier.currentOrderId !== order.id && busyOrder && !['delivered', 'cancelled'].includes(busyOrder.status)) {
      return { error: 'This courier already has an active delivery.', status: 409 };
    }
    const busyParcel = courier.currentParcelId ? findById('deliveries', courier.currentParcelId) : null;
    if (busyParcel && !['delivered', 'cancelled'].includes(busyParcel.status)) {
      return { error: 'This courier already has an active parcel delivery.', status: 409 };
    }
  }
  if (paymentStatus !== undefined && !['pending', 'paid'].includes(paymentStatus)) {
    return { error: 'Invalid payment status.', status: 400 };
  }
  if (status !== undefined && !ORDER_STATUSES.includes(status)) {
    return { error: 'Invalid order status.', status: 400 };
  }

  if (courierId !== undefined) {
    if (courierId === null || courierId === '') {
      releaseCourier(order);
      order.courierId = null;
      order.courierName = null;
    } else {
      releaseCourier(order);
      order.courierId = courier.id;
      order.courierName = courier.name;
      courier.currentOrderId = order.id;
      courier.updatedAt = new Date().toISOString();
    }
  }
  if (paymentStatus !== undefined) order.paymentStatus = paymentStatus;
  if (status !== undefined && status !== order.status) {
    if (status === 'cancelled' && order.status !== 'cancelled') restockOrder(order);
    if (status === 'delivered' && paymentStatus === undefined) order.paymentStatus = 'paid';
    if (['delivered', 'cancelled'].includes(status)) releaseCourier(order);
    setOrderStatus(order, status, note);
  }
  order.updatedAt = new Date().toISOString();
  return {};
}

function ownerStoreView(store) {
  const owner = store.ownerId ? findById('users', store.ownerId) : null;
  const storeOrders = (db.orders || []).filter(o => o.storeId === store.id);
  return {
    ...storePublicView(store, { id: store.ownerId, role: 'admin' }),
    ownerId: store.ownerId || null,
    ownerName: owner?.name || null,
    ownerEmail: owner?.email || null,
    productCount: (db.storeProducts || []).filter(pr => pr.storeId === store.id).length,
    openOrderCount: storeOrders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length,
    pendingCount: storeOrders.filter(o => o.status === 'pending').length
  };
}

function resolveAccessibleStore(user, storeId) {
  const stores = accessibleStores(user);
  if (storeId) return stores.find(st => st.id === storeId) || null;
  return stores[0] || null;
}

function normalizeOwnerStoreBody(b, existing = null) {
  const cityRaw = b.city !== undefined ? b.city : existing?.city;
  const cityInfo = canonicalServeCity(cityRaw);
  if (cityRaw !== undefined && String(cityRaw || '').trim() && !cityInfo) {
    return { error: 'City not served. Mabi markets cover Kinshasa, Lubumbashi, Likasi, Kolwezi, Goma, Beni, Bukavu and Bunia only.', status: 400 };
  }
  const latRaw = b.lat !== undefined ? b.lat : existing?.lat;
  const lngRaw = b.lng !== undefined ? b.lng : existing?.lng;
  const lat = latRaw === null || latRaw === '' || latRaw === undefined ? null : Number(latRaw);
  const lng = lngRaw === null || lngRaw === '' || lngRaw === undefined ? null : Number(lngRaw);
  if ((lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180))) {
    return { error: 'Invalid GPS coordinates.', status: 400 };
  }
  const out = existing ? { ...existing } : {
    id: uid(), rating: 4.5, deliveryRadiusKm: 25, isOpen: true,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  };
  for (const k of ['name', 'province', 'city', 'commune', 'address', 'phone', 'hours']) {
    if (b[k] !== undefined) out[k] = String(b[k] ?? '').trim().slice(0, k === 'address' ? 200 : k === 'name' ? 120 : 60);
  }
  if (cityInfo) { out.city = cityInfo.name; out.province = cityInfo.province; }
  out.lat = lat;
  out.lng = lng;
  if (b.rating !== undefined) out.rating = Math.min(5, Math.max(0, Number(b.rating) || 0));
  if (b.deliveryRadiusKm !== undefined) out.deliveryRadiusKm = Math.max(0, Number(b.deliveryRadiusKm) || 0);
  if (b.isOpen !== undefined) out.isOpen = !!b.isOpen;
  out.updatedAt = new Date().toISOString();
  return { store: out };
}

function ownerCourierView(courier, store) {
  const currentOrder = courier.currentOrderId ? findById('orders', courier.currentOrderId) : null;
  const currentParcel = courier.currentParcelId ? findById('deliveries', courier.currentParcelId) : null;
  const busyOrder = currentOrder && !['delivered', 'cancelled'].includes(currentOrder.status) ? currentOrder : null;
  const busyParcel = currentParcel && !['delivered', 'cancelled'].includes(currentParcel.status) ? currentParcel : null;
  return {
    ...courierView(courier),
    sameCity: !!store && courier.city === store.city,
    sameProvince: !!store && courier.province === store.province,
    busy: !!busyOrder || !!busyParcel,
    busyKind: busyOrder ? 'order' : busyParcel ? 'parcel' : null,
    busyCode: busyOrder?.code || busyParcel?.code || null
  };
}

function sortedOwnerCouriers(store) {
  return (db.couriers || [])
    .map(c => ownerCourierView(c, store))
    .sort((a, b) =>
      Number(b.sameCity) - Number(a.sameCity) ||
      Number(b.sameProvince) - Number(a.sameProvince) ||
      Number(a.busy) - Number(b.busy) ||
      Number(b.available !== false) - Number(a.available !== false) ||
      a.name.localeCompare(b.name));
}

function buildOwnerProduct(store, b) {
  const food = b.foodId ? findById('foods', b.foodId) : null;
  if (b.foodId && !food) return { error: 'Food not found in the verified database.', status: 404 };
  const name = food ? food.name : String(b.name || '').trim();
  if (!name) return { error: 'Choose a verified food or enter a product name.', status: 400 };
  if (food && (db.storeProducts || []).some(pr => pr.storeId === store.id && pr.foodId === food.id)) {
    return { error: 'This food is already in your inventory — edit its price or stock instead.', status: 409 };
  }
  const price = Number(b.price);
  const stock = parseInt(b.stock, 10);
  if (!Number.isFinite(price) || price < 0) return { error: 'Invalid price.', status: 400 };
  if (!Number.isFinite(stock) || stock < 0) return { error: 'Invalid stock quantity.', status: 400 };
  const nowIso = new Date().toISOString();
  return {
    product: {
      id: uid(), storeId: store.id, foodId: food ? food.id : null, slug: food ? food.slug : null,
      name: name.slice(0, 160), category: food ? food.category : String(b.category || 'Other').slice(0, 60),
      servingName: food ? food.servingName : String(b.servingName || '').slice(0, 60),
      servingGrams: food ? food.servingGrams : Number(b.servingGrams) || 100,
      price: Math.max(0, price), currency: 'USD', stock,
      isOrganic: food ? !!food.isOrganic : !!b.isOrganic,
      createdAt: nowIso, updatedAt: nowIso
    }
  };
}

function applyOwnerProductUpdate(product, b) {
  const price = b.price !== undefined ? Number(b.price) : undefined;
  const stock = b.stock !== undefined ? parseInt(b.stock, 10) : undefined;
  if (price !== undefined && (!Number.isFinite(price) || price < 0)) return { error: 'Invalid price.', status: 400 };
  if (stock !== undefined && (!Number.isFinite(stock) || stock < 0)) return { error: 'Invalid stock quantity.', status: 400 };
  if (price !== undefined) product.price = Math.max(0, price);
  if (stock !== undefined) product.stock = stock;
  if (b.name !== undefined) product.name = String(b.name).slice(0, 160);
  if (b.isOpen !== undefined) product.isOpen = !!b.isOpen;
  product.updatedAt = new Date().toISOString();
  return {};
}

// Turn any signed-in account into a shop-owner account. Admins stay admins.
app.post('/api/owner/activate', authRequired, (req, res) => {
  if (req.user.role !== 'admin') req.user.role = 'owner';
  saveDb(true);
  ok(res, { user: publicUser(req.user) });
});

app.get('/api/owner/dashboard', authRequired, ownerRequired, (req, res) => {
  const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
  const stores = accessibleStores(req.user);
  const requestedId = String(req.query.storeId || '');
  let store = null;
  if (requestedId) {
    store = stores.find(st => st.id === requestedId) || null;
    if (!store) return bad(res, 'Store not found.', 404);
  } else {
    store = stores[0] || null;
  }
  const storeIds = store ? [store.id] : stores.map(st => st.id);
  const finance = computeOwnerFinance(db, storeIds, days);
  const products = store
    ? (db.storeProducts || []).filter(pr => pr.storeId === store.id).sort((a, b) => a.name.localeCompare(b.name))
    : [];
  const orders = store
    ? (db.orders || []).filter(o => o.storeId === store.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200)
    : [];
  const counts = {};
  for (const o of orders) counts[o.status] = (counts[o.status] || 0) + 1;
  const inventoryValue = round2(products.reduce((sum, pr) => sum + (Number(pr.price) || 0) * (Number(pr.stock) || 0), 0));
  ok(res, {
    role: req.user.role,
    isAdmin: isAdminUser(req.user),
    stores: stores.map(ownerStoreView),
    store: store ? ownerStoreView(store) : null,
    products,
    orders,
    couriers: sortedOwnerCouriers(store),
    foods: (db.foods || []).filter(f => f.verified).map(f => ({ id: f.id, slug: f.slug, name: f.name, category: f.category, servingName: f.servingName, servingGrams: f.servingGrams, isOrganic: !!f.isOrganic })).sort((a, b) => a.name.localeCompare(b.name)),
    summary: {
      ...finance.kpis,
      productCount: products.length,
      inventoryValue,
      lowStockCount: finance.lowStock.count,
      orderCounts: counts
    },
    finance
  });
});

app.get('/api/owner/stores', authRequired, ownerRequired, (req, res) => {
  ok(res, { stores: accessibleStores(req.user).map(ownerStoreView) });
});

app.post('/api/owner/stores', authRequired, ownerRequired, (req, res) => {
  const b = req.body || {};
  if (!String(b.name || '').trim()) return bad(res, 'Store name is required.', 400);
  if (!String(b.city || '').trim()) return bad(res, 'Store city is required.', 400);
  const normalized = normalizeOwnerStoreBody(b);
  if (normalized.error) return bad(res, normalized.error, normalized.status);
  const store = normalized.store;
  if (isAdminUser(req.user) && b.ownerId !== undefined) {
    const ownerCheck = validateOwnerId(b.ownerId);
    if (ownerCheck.error) return bad(res, ownerCheck.error, ownerCheck.status);
    store.ownerId = ownerCheck.value || req.user.id;
  } else {
    store.ownerId = req.user.id;
  }
  db.stores.push(store);
  saveDb(true);
  ok(res, { store: ownerStoreView(store) }, 201);
});

app.put('/api/owner/stores/:id', authRequired, ownerRequired, (req, res) => {
  const store = findById('stores', req.params.id);
  if (!store || !canManageStore(req.user, store)) return bad(res, 'Store not found.', 404);
  const b = req.body || {};
  const normalized = normalizeOwnerStoreBody(b, store);
  if (normalized.error) return bad(res, normalized.error, normalized.status);
  Object.assign(store, normalized.store);
  if (isAdminUser(req.user) && b.ownerId !== undefined) {
    const ownerCheck = validateOwnerId(b.ownerId);
    if (ownerCheck.error) return bad(res, ownerCheck.error, ownerCheck.status);
    store.ownerId = ownerCheck.value;
  }
  store.updatedAt = new Date().toISOString();
  saveDb(true);
  ok(res, { store: ownerStoreView(store) });
});

app.get('/api/owner/orders', authRequired, ownerRequired, (req, res) => {
  const requestedId = String(req.query.storeId || '');
  let orders;
  if (requestedId) {
    const store = resolveAccessibleStore(req.user, requestedId);
    if (!store) return bad(res, 'Store not found.', 404);
    orders = (db.orders || []).filter(o => o.storeId === store.id);
  } else {
    const ids = new Set(accessibleStores(req.user).map(st => st.id));
    orders = (db.orders || []).filter(o => ids.has(o.storeId));
  }
  if (req.query.status) orders = orders.filter(o => o.status === req.query.status);
  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  ok(res, { orders: orders.slice(0, 300) });
});

app.patch('/api/owner/orders/:id', authRequired, ownerRequired, (req, res) => {
  const order = findById('orders', req.params.id);
  const store = order ? findById('stores', order.storeId) : null;
  if (!order || !canManageStore(req.user, store)) return bad(res, 'Order not found.', 404);
  const result = applyMarketOrderUpdate(order, req.body || {}, 'Updated by shop owner');
  if (result.error) return bad(res, result.error, result.status);
  saveDb(true);
  ok(res, { order });
});

app.get('/api/owner/products', authRequired, ownerRequired, (req, res) => {
  const store = resolveAccessibleStore(req.user, String(req.query.storeId || ''));
  if (req.query.storeId && !store) return bad(res, 'Store not found.', 404);
  if (!store) return ok(res, { products: [] });
  const products = (db.storeProducts || []).filter(pr => pr.storeId === store.id).sort((a, b) => a.name.localeCompare(b.name));
  ok(res, { products, store: ownerStoreView(store) });
});

app.post('/api/owner/products', authRequired, ownerRequired, (req, res) => {
  const b = req.body || {};
  const store = resolveAccessibleStore(req.user, String(b.storeId || ''));
  if (!store) return bad(res, 'Store not found.', 404);
  const built = buildOwnerProduct(store, b);
  if (built.error) return bad(res, built.error, built.status);
  db.storeProducts.push(built.product);
  saveDb(true);
  ok(res, { product: built.product }, 201);
});

app.put('/api/owner/products/:id', authRequired, ownerRequired, (req, res) => {
  const product = findById('storeProducts', req.params.id);
  const store = product ? findById('stores', product.storeId) : null;
  if (!product || !canManageStore(req.user, store)) return bad(res, 'Product not found.', 404);
  const result = applyOwnerProductUpdate(product, req.body || {});
  if (result.error) return bad(res, result.error, result.status);
  saveDb(true);
  ok(res, { product });
});

app.delete('/api/owner/products/:id', authRequired, ownerRequired, (req, res) => {
  const product = findById('storeProducts', req.params.id);
  const store = product ? findById('stores', product.storeId) : null;
  if (!product || !canManageStore(req.user, store)) return bad(res, 'Product not found.', 404);
  db.storeProducts = db.storeProducts.filter(pr => pr.id !== product.id);
  saveDb(true);
  ok(res, { deleted: true });
});

app.get('/api/owner/couriers', authRequired, ownerRequired, (req, res) => {
  const requestedId = String(req.query.storeId || '');
  let store = null;
  if (requestedId) {
    store = resolveAccessibleStore(req.user, requestedId);
    if (!store) return bad(res, 'Store not found.', 404);
  }
  ok(res, { couriers: sortedOwnerCouriers(store) });
});

app.get('/api/owner/finance', authRequired, ownerRequired, (req, res) => {
  const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
  const requestedId = String(req.query.storeId || '');
  let storeIds;
  if (requestedId) {
    const store = resolveAccessibleStore(req.user, requestedId);
    if (!store) return bad(res, 'Store not found.', 404);
    storeIds = [store.id];
  } else {
    storeIds = accessibleStores(req.user).map(st => st.id);
  }
  ok(res, computeOwnerFinance(db, storeIds, days));
});


// ---------------------------------------------------------------------------
// Parcel deliveries A → B (pickup → drop-off, handover codes, live GPS trail)
// ---------------------------------------------------------------------------
function advanceParcel(d, status, note) {
  const tIso = new Date().toISOString();
  d.status = status;
  d.updatedAt = tIso;
  if (!Array.isArray(d.timeline)) d.timeline = [];
  d.timeline.push({ status, at: tIso, note: note || '' });
}
function parcelCourierView(d) {
  // Courier-facing view: handover codes are NEVER exposed (entry-only proof).
  const { pickupCode, dropoffCode, ...rest } = d;
  return rest;
}
function releaseParcelCourier(d) {
  if (d.courierId) {
    const c = findById('couriers', d.courierId);
    if (c && c.currentParcelId === d.id) c.currentParcelId = null;
  }
}
function activeParcelOf(courierId) {
  return (db.deliveries || []).find(x => x.courierId === courierId && ['assigned', 'picked_up', 'on_the_way'].includes(x.status)) || null;
}

app.post('/api/deliveries', (req, res) => {
  const b = req.body || {};
  const senderName = String(b.senderName || '').trim();
  const senderPhone = String(b.senderPhone || '').trim();
  const recipientName = String(b.recipientName || '').trim();
  const recipientPhone = String(b.recipientPhone || '').trim();
  const pickup = b.pickup || {};
  const dropoff = b.dropoff || {};
  if (!senderName || !senderPhone || !recipientName || !recipientPhone) return bad(res, 'Sender and recipient names and phones are required.');
  if (normalizePhone(senderPhone).length < 9 || normalizePhone(recipientPhone).length < 9) return bad(res, 'Valid sender and recipient phone numbers are required.');
  const pLat = Number(pickup.lat), pLng = Number(pickup.lng), dLat = Number(dropoff.lat), dLng = Number(dropoff.lng);
  if (![pLat, pLng, dLat, dLng].every(Number.isFinite)) return bad(res, 'Pickup and drop-off GPS points are required — use “Use my GPS” or enter coordinates.');
  if (pLat < -13 || pLat > 6 || dLat < -13 || dLat > 6 || pLng < 12 || pLng > 32 || dLng < 12 || dLng > 32) return bad(res, 'Points must be located in the DRC.');
  const distanceKm = haversineKm({ lat: pLat, lng: pLng }, { lat: dLat, lng: dLng });
  if (distanceKm == null) return bad(res, 'Could not compute the route distance.');
  if (distanceKm > 80) return bad(res, 'Delivery too far (80 km max between pickup and drop-off).');
  if (distanceKm < 0.05) return bad(res, 'Pickup and drop-off points are too close.');
  const paymentMethod = PAYMENT_METHODS.includes(b.paymentMethod) ? b.paymentMethod : 'Cash on delivery';
  const weightKg = Math.max(0, Math.min(200, Number(b.weightKg) || 0));
  const fee = parcelFeeFor(distanceKm, weightKg);
  let code = genTrackingCode();
  let guard = 0;
  while ((db.deliveries || []).some(x => x.code === code) && guard++ < 20) code = genTrackingCode();
  const pickupCode = genPin4();
  let dropoffCode = genPin4();
  let guard2 = 0;
  while (dropoffCode === pickupCode && guard2++ < 20) dropoffCode = genPin4();
  const nowIso = new Date().toISOString();
  const delivery = {
    id: uid(), code, status: 'requested',
    senderName, senderPhone, recipientName, recipientPhone,
    pickup: { label: String(pickup.label || '').trim(), lat: pLat, lng: pLng },
    dropoff: { label: String(dropoff.label || '').trim(), lat: dLat, lng: dLng },
    description: String(b.description || '').trim(),
    weightKg, declaredValue: Math.max(0, Number(b.declaredValue) || 0),
    distanceKm: round2(distanceKm), fee,
    paymentMethod, paymentStatus: 'unpaid',
    courierId: null, courierName: '',
    pickupCode, dropoffCode,
    trail: [], timeline: [{ status: 'requested', at: nowIso, note: 'Booked' }],
    createdAt: nowIso, updatedAt: nowIso
  };
  db.deliveries.push(delivery);
  saveDb(true);
  ok(res, { delivery }, 201);
});

app.get('/api/deliveries/track', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  const phone = normalizePhone(req.query.phone || '');
  const d = (db.deliveries || []).find(x => x.code === code);
  if (!d || !phone || ![normalizePhone(d.senderPhone), normalizePhone(d.recipientPhone)].includes(phone)) {
    return bad(res, 'Colis introuvable — vérifiez le code et le numéro. / Parcel not found — check the code and phone number.', 404);
  }
  const courier = d.courierId ? findById('couriers', d.courierId) : null;
  const courierPos = courier && courier.lat != null ? { lat: courier.lat, lng: courier.lng, updatedAt: courier.updatedAt } : null;
  const toDropoffKm = courierPos ? haversineKm(courierPos, d.dropoff) : null;
  const toPickupKm = courierPos ? haversineKm(courierPos, d.pickup) : null;
  ok(res, {
    delivery: d,
    trail: d.trail || [],
    courier: courier ? { id: courier.id, name: courier.name, phone: courier.phone, vehicle: courier.vehicle, lat: courier.lat ?? null, lng: courier.lng ?? null, updatedAt: courier.updatedAt } : null,
    courierPos,
    toPickupKm: toPickupKm != null ? round2(toPickupKm) : null,
    toDropoffKm: toDropoffKm != null ? round2(toDropoffKm) : null,
    etaMinutes: etaMinutesFor(toDropoffKm)
  });
});

app.post('/api/deliveries/:id/cancel', (req, res) => {
  const d = findById('deliveries', req.params.id);
  const phone = normalizePhone(req.body?.phone || '');
  if (!d || normalizePhone(d.senderPhone) !== phone) return bad(res, 'Parcel not found.', 404);
  if (['delivered', 'cancelled'].includes(d.status)) return bad(res, 'This parcel is already finished.', 400);
  if (['picked_up', 'on_the_way'].includes(d.status)) return bad(res, 'The parcel has already been picked up — call the biker to cancel.', 400);
  stopSimulation(d.id);
  advanceParcel(d, 'cancelled', 'Cancelled by sender');
  releaseParcelCourier(d);
  saveDb(true);
  ok(res, { delivery: d });
});

// Courier: available + active parcel jobs (handover codes never exposed)
app.get('/api/courier/parcels', courierRequired, (req, res) => {
  const from = req.courier.lat != null ? { lat: req.courier.lat, lng: req.courier.lng } : null;
  const withDist = (x) => {
    const distToPickupKm = from ? haversineKm(from, x.pickup) : null;
    return { ...parcelCourierView(x), distToPickupKm: distToPickupKm != null ? round2(distToPickupKm) : null };
  };
  const available = (db.deliveries || [])
    .filter(x => x.status === 'requested')
    .map(withDist)
    .sort((a, b2) => {
      if (a.distToPickupKm != null && b2.distToPickupKm != null) return a.distToPickupKm - b2.distToPickupKm;
      return String(a.createdAt).localeCompare(String(b2.createdAt));
    });
  const mine = activeParcelOf(req.courier.id);
  ok(res, { available, active: mine ? withDist(mine) : null, courier: courierView(req.courier) });
});

app.post('/api/courier/parcels/:id/accept', courierRequired, (req, res) => {
  const d = findById('deliveries', req.params.id);
  if (!d || d.status !== 'requested') return bad(res, 'Parcel no longer available.', 404);
  if (activeParcelOf(req.courier.id)) return bad(res, 'You already have an active parcel job — finish it first.', 409);
  d.courierId = req.courier.id;
  d.courierName = req.courier.name;
  req.courier.currentParcelId = d.id;
  advanceParcel(d, 'assigned', `Accepted by ${req.courier.name}`);
  saveDb(true);
  ok(res, { delivery: parcelCourierView(d) });
});

// Courier: advance parcel status — pickup/drop-off require the handover code
app.post('/api/courier/parcels/:id/status', courierRequired, (req, res) => {
  const d = findById('deliveries', req.params.id);
  if (!d || d.courierId !== req.courier.id) return bad(res, 'Parcel not found for this courier.', 404);
  const { status, code } = req.body || {};
  if (!['picked_up', 'on_the_way', 'delivered'].includes(status)) return bad(res, 'Couriers can only set: picked_up, on_the_way, delivered.', 400);
  if (['delivered', 'cancelled'].includes(d.status)) return bad(res, 'This parcel is already finished.', 400);
  if (PARCEL_RANK[status] <= PARCEL_RANK[d.status]) return bad(res, 'This step is already done.', 400);
  if (status === 'picked_up') {
    if (d.status !== 'assigned') return bad(res, 'Accept the parcel before pickup.', 400);
    if (String(code || '') !== String(d.pickupCode)) return bad(res, 'Code de ramassage invalide / Invalid pickup code.', 400);
    pushTrail(d, d.pickup.lat, d.pickup.lng);
  }
  if (status === 'delivered') {
    if (d.status !== 'on_the_way') return bad(res, 'Start the delivery before confirming drop-off.', 400);
    if (String(code || '') !== String(d.dropoffCode)) return bad(res, 'Code de livraison invalide / Invalid delivery code.', 400);
    pushTrail(d, d.dropoff.lat, d.dropoff.lng);
  }
  advanceParcel(d, status, `By ${req.courier.name}`);
  if (status === 'delivered') {
    d.paymentStatus = 'paid';
    d.deliveredAt = d.updatedAt;
    stopSimulation(d.id);
    releaseParcelCourier(d);
  }
  saveDb(true);
  ok(res, { delivery: parcelCourierView(d) });
});

// Courier: server-side simulated A → B ride (two legs: to pickup, then to drop)
app.post('/api/courier/parcels/:id/simulate', courierRequired, (req, res) => {
  const d = findById('deliveries', req.params.id);
  if (!d || d.courierId !== req.courier.id) return bad(res, 'Parcel not found for this courier.', 404);
  if (['delivered', 'cancelled'].includes(d.status)) return bad(res, 'This parcel is already finished.', 400);
  const pickup = d.pickup, drop = d.dropoff;
  if (!pickup || !drop) return bad(res, 'GPS coordinates are missing for this parcel.', 400);
  stopSimulation(d.id);
  const startPos = req.courier.lat != null ? [req.courier.lat, req.courier.lng] : [pickup.lat, pickup.lng];
  let phase = d.status === 'assigned' ? 1 : 2;
  let step = 0;
  const LEG1 = 16, LEG2 = 36;
  const timer = setInterval(() => {
    const tIso = new Date().toISOString();
    if (phase === 1) {
      step += 1;
      const pr = Math.min(1, step / LEG1);
      req.courier.lat = startPos[0] + (pickup.lat - startPos[0]) * pr;
      req.courier.lng = startPos[1] + (pickup.lng - startPos[1]) * pr;
      req.courier.updatedAt = tIso;
      pushTrail(d, req.courier.lat, req.courier.lng);
      if (pr >= 1) {
        if (d.status === 'assigned') {
          pushTrail(d, pickup.lat, pickup.lng);
          advanceParcel(d, 'picked_up', 'Simulated pickup at A');
        }
        phase = 2; step = 0;
      }
    } else {
      step += 1;
      const pr = Math.min(1, step / LEG2);
      if (d.status === 'picked_up') advanceParcel(d, 'on_the_way', 'Simulated A → B ride');
      req.courier.lat = pickup.lat + (drop.lat - pickup.lat) * pr;
      req.courier.lng = pickup.lng + (drop.lng - pickup.lng) * pr;
      req.courier.updatedAt = tIso;
      pushTrail(d, req.courier.lat, req.courier.lng);
      if (pr >= 1) stopSimulation(d.id);
    }
    d.updatedAt = tIso;
    saveDb();
  }, 1200);
  simTimers.set(d.id, { timer });
  saveDb(true);
  ok(res, { simulating: true, delivery: parcelCourierView(d) });
});
app.post('/api/courier/parcels/:id/simulate/stop', courierRequired, (req, res) => {
  stopSimulation(req.params.id);
  ok(res, { simulating: false });
});

// Admin: parcel follow-up
app.get('/api/admin/deliveries', authRequired, adminRequired, (req, res) => {
  let list = [...(db.deliveries || [])].sort((a, b2) => String(b2.createdAt).localeCompare(String(a.createdAt)));
  if (req.query.status) list = list.filter(x => x.status === req.query.status);
  ok(res, { deliveries: list.slice(0, 100) });
});
app.patch('/api/admin/deliveries/:id', authRequired, adminRequired, (req, res) => {
  const d = findById('deliveries', req.params.id);
  if (!d) return bad(res, 'Parcel not found.', 404);
  if (String(req.body?.status || '') !== 'cancelled') return bad(res, 'Admins can only cancel a parcel here.', 400);
  if (['delivered', 'cancelled'].includes(d.status)) return bad(res, 'This parcel is already finished.', 400);
  stopSimulation(d.id);
  advanceParcel(d, 'cancelled', 'Cancelled by admin');
  releaseParcelCourier(d);
  saveDb(true);
  ok(res, { delivery: d });
});

// Admin: orders management
app.get('/api/admin/market/orders', authRequired, adminRequired, (req, res) => {
  let orders = [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (req.query.status) orders = orders.filter(o => o.status === req.query.status);
  ok(res, { orders });
});

app.patch('/api/admin/market/orders/:id', authRequired, adminRequired, (req, res) => {
  const order = findById('orders', req.params.id);
  if (!order) return bad(res, 'Order not found.', 404);
  const result = applyMarketOrderUpdate(order, req.body || {}, 'Updated by admin');
  if (result.error) return bad(res, result.error, result.status);
  saveDb(true);
  ok(res, { order });
});

// Admin: stores CRUD
app.post('/api/admin/market/stores', authRequired, adminRequired, (req, res) => {
  const b = req.body || {};
  if (!String(b.name || '').trim()) return bad(res, 'Store name is required.', 400);
  const ownerCheck = validateOwnerId(b.ownerId);
  if (ownerCheck.error) return bad(res, ownerCheck.error, ownerCheck.status);
  const nowIso = new Date().toISOString();
  const store = {
    id: uid(), name: String(b.name).slice(0, 120),
    province: String(b.province || '').slice(0, 60), city: String(b.city || '').slice(0, 60),
    commune: String(b.commune || '').slice(0, 60), address: String(b.address || '').slice(0, 200),
    phone: String(b.phone || '').slice(0, 30), hours: String(b.hours || '07:00 – 22:00').slice(0, 40),
    lat: Number.isFinite(Number(b.lat)) ? Number(b.lat) : null,
    lng: Number.isFinite(Number(b.lng)) ? Number(b.lng) : null,
    rating: Number(b.rating) || 4.5, deliveryRadiusKm: Number(b.deliveryRadiusKm) || 25,
    isOpen: b.isOpen !== false, ownerId: ownerCheck.value || null, createdAt: nowIso, updatedAt: nowIso
  };
  db.stores.push(store);
  saveDb(true);
  ok(res, { store }, 201);
});
app.put('/api/admin/market/stores/:id', authRequired, adminRequired, (req, res) => {
  const store = findById('stores', req.params.id);
  if (!store) return bad(res, 'Store not found.', 404);
  const b = req.body || {};
  for (const k of ['name', 'province', 'city', 'commune', 'address', 'phone', 'hours']) {
    if (b[k] !== undefined) store[k] = String(b[k]);
  }
  if (b.lat !== undefined) store.lat = Number(b.lat);
  if (b.lng !== undefined) store.lng = Number(b.lng);
  if (b.rating !== undefined) store.rating = Number(b.rating);
  if (b.isOpen !== undefined) store.isOpen = !!b.isOpen;
  if (b.ownerId !== undefined) {
    const ownerCheck = validateOwnerId(b.ownerId);
    if (ownerCheck.error) return bad(res, ownerCheck.error, ownerCheck.status);
    store.ownerId = ownerCheck.value;
  }
  store.updatedAt = new Date().toISOString();
  saveDb(true);
  ok(res, { store });
});
app.delete('/api/admin/market/stores/:id', authRequired, adminRequired, (req, res) => {
  const idx = db.stores.findIndex(s2 => s2.id === req.params.id);
  if (idx === -1) return bad(res, 'Store not found.', 404);
  const [removed] = db.stores.splice(idx, 1);
  db.storeProducts = db.storeProducts.filter(pr => pr.storeId !== removed.id);
  saveDb(true);
  ok(res, { deleted: true });
});

// Admin: products CRUD
app.post('/api/admin/market/products', authRequired, adminRequired, (req, res) => {
  const b = req.body || {};
  const store = findById('stores', b.storeId);
  if (!store) return bad(res, 'Store not found.', 404);
  const food = b.foodId ? findById('foods', b.foodId) : null;
  const name = food ? food.name : String(b.name || '').trim();
  if (!name) return bad(res, 'Product name (or foodId) is required.', 400);
  const nowIso = new Date().toISOString();
  const product = {
    id: uid(), storeId: store.id, foodId: food ? food.id : null, slug: food ? food.slug : null,
    name: name.slice(0, 160), category: food ? food.category : String(b.category || 'Other'),
    servingName: food ? food.servingName : String(b.servingName || ''),
    servingGrams: food ? food.servingGrams : Number(b.servingGrams) || 100,
    price: Math.max(0, Number(b.price) || 0), currency: 'USD',
    stock: Math.max(0, parseInt(b.stock, 10) || 0),
    isOrganic: food ? !!food.isOrganic : !!b.isOrganic,
    createdAt: nowIso, updatedAt: nowIso
  };
  db.storeProducts.push(product);
  saveDb(true);
  ok(res, { product }, 201);
});
app.put('/api/admin/market/products/:id', authRequired, adminRequired, (req, res) => {
  const product = findById('storeProducts', req.params.id);
  if (!product) return bad(res, 'Product not found.', 404);
  const b = req.body || {};
  if (b.price !== undefined) product.price = Math.max(0, Number(b.price) || 0);
  if (b.stock !== undefined) product.stock = Math.max(0, parseInt(b.stock, 10) || 0);
  if (b.name !== undefined) product.name = String(b.name).slice(0, 160);
  if (b.isOpen !== undefined) product.isOpen = !!b.isOpen;
  product.updatedAt = new Date().toISOString();
  saveDb(true);
  ok(res, { product });
});
app.delete('/api/admin/market/products/:id', authRequired, adminRequired, (req, res) => {
  const idx = db.storeProducts.findIndex(pr => pr.id === req.params.id);
  if (idx === -1) return bad(res, 'Product not found.', 404);
  db.storeProducts.splice(idx, 1);
  saveDb(true);
  ok(res, { deleted: true });
});

// Admin: couriers CRUD
app.get('/api/admin/market/couriers', authRequired, adminRequired, (_req, res) => {
  ok(res, { couriers: db.couriers.map(courierView) });
});
app.post('/api/admin/market/couriers', authRequired, adminRequired, async (req, res) => {
  const b = req.body || {};
  if (!String(b.name || '').trim() || !String(b.phone || '').trim() || !String(b.pin || '').trim()) {
    return bad(res, 'Name, phone and PIN are required.', 400);
  }
  const nowIso = new Date().toISOString();
  const courier = {
    id: uid(), name: String(b.name).slice(0, 80), phone: String(b.phone).slice(0, 30),
    vehicle: String(b.vehicle || 'Moto').slice(0, 40),
    province: String(b.province || '').slice(0, 60), city: String(b.city || '').slice(0, 60),
    lat: Number.isFinite(Number(b.lat)) ? Number(b.lat) : null,
    lng: Number.isFinite(Number(b.lng)) ? Number(b.lng) : null,
    pinHash: await bcrypt.hash(String(b.pin), 10),
    available: true, currentOrderId: null, createdAt: nowIso, updatedAt: nowIso
  };
  db.couriers.push(courier);
  saveDb(true);
  ok(res, { courier: courierView(courier) }, 201);
});
app.put('/api/admin/market/couriers/:id', authRequired, adminRequired, async (req, res) => {
  const courier = findById('couriers', req.params.id);
  if (!courier) return bad(res, 'Courier not found.', 404);
  const b = req.body || {};
  for (const k of ['name', 'phone', 'vehicle', 'province', 'city']) {
    if (b[k] !== undefined) courier[k] = String(b[k]);
  }
  if (b.available !== undefined) courier.available = !!b.available;
  if (b.lat !== undefined) courier.lat = Number(b.lat);
  if (b.lng !== undefined) courier.lng = Number(b.lng);
  if (b.pin) courier.pinHash = await bcrypt.hash(String(b.pin), 10);
  courier.updatedAt = new Date().toISOString();
  saveDb(true);
  ok(res, { courier: courierView(courier) });
});
app.delete('/api/admin/market/couriers/:id', authRequired, adminRequired, (req, res) => {
  const idx = db.couriers.findIndex(c => c.id === req.params.id);
  if (idx === -1) return bad(res, 'Courier not found.', 404);
  db.couriers.splice(idx, 1);
  saveDb(true);
  ok(res, { deleted: true });
});

app.use('/api', (_req, res) => bad(res, 'API route not found.', 404));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[mabi] Unhandled error:', err);
  res.status(500).json({ success: false, error: 'Internal server error. Please try again.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(`  MABI — eat healthy, eat organic`);
  console.log(`  API + web app listening on http://0.0.0.0:${PORT}`);
  console.log(`  Foods: ${db.foods.length} verified · Recipes: ${db.recipes.length} · Users: ${db.users.length}`);
  console.log(`  Storage: ${storageMode()}`);
  console.log(`  DRC geography: ${geo.counts.provinces} provinces · ${geo.counts.cities} villes · ${geo.counts.communes} communes`);
  console.log(`====================================================`);
});
