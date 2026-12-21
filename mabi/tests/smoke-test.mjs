// Mabi API smoke test — boots the server (if needed) and exercises every
// main workflow end-to-end over HTTP. Run: npm run test:api
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const PORT = process.env.MABI_TEST_PORT || 5199;
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0, failed = 0;
const results = [];
function check(name, cond, extra = '') {
  if (cond) { passed++; results.push(`  ✓ ${name}`); }
  else { failed++; results.push(`  ✗ ${name} ${extra}`); }
}

async function req(method, urlPath, { token, body } = {}) {
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch { /* non-json */ }
  return { status: res.status, data };
}

async function waitForHealth(tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 500));
  }
  return false;
}

let server = null;
let spawned = false;

async function main() {
  // Reuse an already-running server on our test port, otherwise boot one.
  let up = false;
  try { up = (await fetch(`${BASE}/api/health`)).ok; } catch { up = false; }
  if (!up) {
    spawned = true;
    server = spawn(process.execPath, ['server/index.js'], {
      cwd: root,
      env: { ...process.env, PORT: String(PORT), SUPABASE_URL: '', SUPABASE_SERVICE_KEY: '' }, // JSON-file mode for this suite
      stdio: ['ignore', 'pipe', 'pipe']
    });
    server.stderr.on('data', d => process.stderr.write(`[server] ${d}`));
    up = await waitForHealth();
    check('server boots', up);
    if (!up) throw new Error('Server did not start');
  }

  const stamp = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);

  // Health + meta
  let r = await req('GET', '/api/health');
  check('GET /api/health', r.status === 200 && r.data.counts.foods >= 40, JSON.stringify(r.data));
  r = await req('GET', '/api/meta');
  check('GET /api/meta categories+plans', r.status === 200 && r.data.categories.length >= 5 && r.data.plans.length === 2);

  // Foods database
  r = await req('GET', '/api/foods?limit=300');
  const foods = r.data.foods || [];
  check('GET /api/foods returns 40+ verified foods', foods.length >= 40 && foods.every(f => f.verified !== undefined));
  check('seeded foods are mostly organic', foods.filter(f => f.isOrganic).length >= 25);
  const avocado = foods.find(f => f.slug === 'avocado');
  check('avocado seeded with nutrients per 100g', !!avocado && avocado.nutrients.calories === 160, JSON.stringify(avocado?.nutrients));
  r = await req('GET', '/api/foods/avocado');
  check('GET /api/foods/:slug', r.status === 200 && r.data.food.name.includes('Avocado'));
  r = await req('GET', '/api/foods?q=quinoa');
  check('food search q=', r.status === 200 && r.data.foods.some(f => f.slug === 'quinoa-cooked'));
  r = await req('GET', '/api/foods?sort=vitaminC&limit=3');
  check('food sort by nutrient', r.status === 200 && r.data.foods.length === 3 && (r.data.foods[0].nutrients.vitaminC || 0) >= (r.data.foods[2].nutrients.vitaminC || 0));
  r = await req('GET', '/api/foods/barcode/6291041500001');
  check('barcode lookup finds avocado', r.status === 200 && r.data.food.slug === 'avocado', JSON.stringify(r.data));
  r = await req('GET', '/api/foods/barcode/0000000000000');
  check('unknown barcode → 404 with message', r.status === 404 && !!r.data.error);

  // Goals calculator (public)
  r = await req('POST', '/api/goals/calculate', { body: { sex: 'female', age: 28, heightCm: 165, weightKg: 64, activity: 'moderate', goal: 'lose' } });
  check('POST /api/goals/calculate returns BMR/TDEE/targets', r.status === 200 && r.data.bmr > 1000 && r.data.tdee > r.data.bmr && r.data.targets.calories === r.data.tdee - 500, JSON.stringify(r.data?.targets));

  // Auth: register / me / profile
  const email = `test-${stamp}@mabi.local`;
  r = await req('POST', '/api/auth/register', { body: { name: 'Test Eater', email, password: 'secret123', sex: 'female', age: 28, heightCm: 165, weightKg: 64, activity: 'moderate', goal: 'lose' } });
  check('POST /api/auth/register', r.status === 201 && !!r.data.token, JSON.stringify(r.data));
  const token = r.data.token;
  const userId = r.data.user?.id;
  r = await req('GET', '/api/auth/me', { token });
  check('GET /api/auth/me', r.status === 200 && r.data.user.email === email && !!r.data.user.targets);
  r = await req('POST', '/api/auth/login', { body: { email, password: 'wrong-password' } });
  check('login with wrong password → 401', r.status === 401);
  r = await req('POST', '/api/auth/login', { body: { email, password: 'secret123' } });
  check('POST /api/auth/login', r.status === 200 && !!r.data.token);
  r = await req('PUT', '/api/auth/profile', { token, body: { weightKg: 62, goal: 'maintain' } });
  check('PUT /api/auth/profile recalculates targets', r.status === 200 && r.data.user.profile.weightKg === 62 && r.data.user.targets.calories > 0);

  // Guest
  r = await req('POST', '/api/auth/guest', { body: {} });
  check('POST /api/auth/guest creates persistent guest', r.status === 201 && r.data.user.role === 'guest');
  const guestToken = r.data.token;

  // Custom food + favorite
  r = await req('POST', '/api/foods', { token, body: { name: `Test Granola ${stamp}`, category: 'Grains & Cereals', servingName: '1/2 cup', servingGrams: 45, isOrganic: true, tags: ['test'], nutrients: { calories: 420, protein: 9, carbs: 58, fat: 16, fiber: 7 } } });
  check('POST /api/foods (custom, unverified)', r.status === 201 && r.data.food.verified === false, JSON.stringify(r.data));
  const customFoodId = r.data.food?.id;
  r = await req('POST', '/api/favorites/toggle', { token, body: { foodId: 'avocado' } });
  check('POST /api/favorites/toggle on', r.status === 200 && r.data.isFavorite === true);
  r = await req('GET', '/api/favorites', { token });
  check('GET /api/favorites lists avocado', r.status === 200 && r.data.foods.some(f => f.slug === 'avocado'));

  // Diary: add food, day totals, edit grams, custom entry
  r = await req('POST', '/api/diary', { token, body: { date: yesterday, meal: 'breakfast', foodId: 'avocado', grams: 150 } });
  check('POST /api/diary food entry', r.status === 201 && r.data.entry.nutrients.calories === 240, JSON.stringify(r.data?.entry?.nutrients));
  const entryId = r.data.entry?.id;
  r = await req('GET', `/api/diary?date=${yesterday}`, { token });
  check('GET /api/diary day totals', r.status === 200 && r.data.day.totals.calories === 240 && r.data.day.meals[0].entries.length === 1);
  r = await req('PUT', `/api/diary/${entryId}`, { token, body: { grams: 75 } });
  check('PUT /api/diary/:id rescales nutrients', r.status === 200 && r.data.entry.nutrients.calories === 120, JSON.stringify(r.data?.entry?.nutrients));
  r = await req('POST', '/api/diary', { token, body: { date: yesterday, meal: 'snacks', grams: 100, custom: { name: 'Homemade soup', nutrients: { calories: 85, protein: 4, carbs: 9, fat: 3 } } } });
  check('POST /api/diary custom entry', r.status === 201 && r.data.entry.nutrients.calories === 85);
  r = await req('POST', '/api/diary/copy-from', { token, body: { fromDate: yesterday, toDate: today } });
  check('POST /api/diary/copy-from copies yesterday', r.status === 201 && r.data.copied === 2, JSON.stringify(r.data));
  r = await req('GET', '/api/diary/recent', { token });
  check('GET /api/diary/recent', r.status === 200 && r.data.recent.length >= 1);
  r = await req('PUT', '/api/diary/note', { token, body: { date: today, note: 'Great day' } });
  check('PUT /api/diary/note', r.status === 200 && r.data.note === 'Great day');

  // Water + weight + exercise
  r = await req('POST', '/api/water', { token, body: { date: today, amountMl: 250 } });
  check('POST /api/water', r.status === 201 && r.data.totalMl === 250);
  r = await req('POST', '/api/water', { token, body: { date: today, amountMl: 500 } });
  check('water accumulates', r.status === 201 && r.data.totalMl === 750);
  r = await req('POST', '/api/weight', { token, body: { date: today, kg: 62.5 } });
  check('POST /api/weight', r.status === 201 && r.data.entry.kg === 62.5);
  r = await req('GET', '/api/exercises');
  check('GET /api/exercises catalog', r.status === 200 && r.data.exercises.length >= 10);
  const walking = r.data.exercises.find(e => e.name.includes('Walking'));
  r = await req('POST', '/api/exercise-logs', { token, body: { date: today, exerciseId: walking.id, minutes: 60 } });
  // 3.5 MET × 62 kg × 1h ≈ 217 kcal
  check('POST /api/exercise-logs burns MET×kg×h', r.status === 201 && r.data.log.caloriesBurned >= 200 && r.data.log.caloriesBurned <= 235, JSON.stringify(r.data?.log));

  // Recipes: create from seeded foods, log to diary
  r = await req('GET', '/api/recipes');
  check('GET /api/recipes seeded recipes', r.status === 200 && r.data.recipes.length >= 6);
  const seededRecipe = r.data.recipes[0];
  check('seeded recipe has per-serving nutrients', !!seededRecipe && seededRecipe.nutrientsPerServing.calories > 0);
  r = await req('POST', '/api/recipes', { token, body: {
    name: `Test Bowl ${stamp}`, description: 'smoke test', servings: 2, timeMinutes: 15, difficulty: 'Easy', tags: ['test'],
    instructions: '1. Mix everything.\n2. Serve.',
    ingredients: [{ foodId: 'avocado', grams: 150 }, { foodId: 'quinoa-cooked', grams: 185 }]
  } });
  check('POST /api/recipes computes nutrients', r.status === 201 && r.data.recipe.nutrientsTotal.calories === 462, JSON.stringify(r.data?.recipe?.nutrientsTotal));
  const recipeId = r.data.recipe?.id;
  r = await req('POST', '/api/diary', { token, body: { date: today, meal: 'lunch', recipeId, servings: 1 } });
  check('log recipe serving to diary', r.status === 201 && r.data.entry.sourceType === 'recipe' && r.data.entry.nutrients.calories === 231, JSON.stringify(r.data?.entry?.nutrients));

  // Planner + grocery
  const monday = today; // any valid date works; server normalises to its Monday
  r = await req('PUT', '/api/planner', { token, body: { date: today, meal: 'dinner', refType: 'recipe', refId: recipeId } });
  check('PUT /api/planner recipe', r.status === 200 && r.data.item.name.includes('Test Bowl'), JSON.stringify(r.data));
  r = await req('GET', `/api/planner/grocery?week=${monday}`, { token });
  check('GET grocery aggregates ingredients per serving', r.status === 200 && r.data.grocery.some(g => g.foodSlug !== undefined || g.foodName) && r.data.grocery.find(g => g.foodName.includes('Avocado'))?.grams === 75, JSON.stringify(r.data.grocery));

  // Stats + export
  r = await req('GET', '/api/stats/summary?days=7', { token });
  check('GET /api/stats/summary streak+series', r.status === 200 && Array.isArray(r.data.series) && r.data.series.length === 7 && r.data.latestWeight?.kg === 62.5, JSON.stringify({ logged: r.data.loggedDays, streak: r.data.streak }));
  r = await req('GET', '/api/export', { token });
  check('GET /api/export contains user data', r.status === 200 && !!r.data.data.diaryEntries && r.data.data.user.email === email);

  // Subscription checkout → pending
  r = await req('POST', '/api/subscription/checkout', { token, body: { plan: 'plus', reference: 'TXN-TEST-1', paymentMethod: 'Mobile Money' } });
  check('POST /api/subscription/checkout pending order', r.status === 201 && r.data.subscription.status === 'pending');
  const subId = r.data.subscription?.id;

  // Auth guard
  r = await req('GET', '/api/diary');
  check('diary without token → 401', r.status === 401);

  // Admin bootstrap (only on a fresh install)
  r = await req('GET', '/api/auth/setup-status');
  if (r.data.needsAdmin) {
    r = await req('POST', '/api/auth/setup-admin', { body: { name: 'Mabi Admin', email: `admin-${stamp}@mabi.local`, password: 'admin-password-1' } });
    check('POST /api/auth/setup-admin (first install)', r.status === 201 && r.data.user.role === 'admin', JSON.stringify(r.data));
    const adminToken = r.data.token;
    r = await req('GET', '/api/admin/stats', { token: adminToken });
    check('GET /api/admin/stats', r.status === 200 && r.data.users >= 3);
    r = await req('PATCH', `/api/foods/${customFoodId}`, { token: adminToken, body: { verified: true } });
    check('admin verifies custom food', r.status === 200 && r.data.food.verified === true);
    r = await req('PATCH', `/api/admin/subscriptions/${subId}`, { token: adminToken, body: { status: 'active' } });
    check('admin confirms Plus subscription', r.status === 200 && r.data.subscription.status === 'active');
    r = await req('GET', '/api/subscription/me', { token });
    check('member plan now plus', r.status === 200 && r.data.plan === 'plus', JSON.stringify(r.data));
  } else {
    results.push('  • admin bootstrap skipped (admin already exists) — covered on fresh installs');
  }

  // ---- DRC geography (big cities only: 6 provinces · 8 villes · communes) + user location ----
  r = await req('GET', '/api/geography/provinces');
  check('GET /api/geography/provinces → 6 big-city provinces', r.status === 200 && r.data.provinces?.length === 6, JSON.stringify((r.data.provinces || []).map(pr => pr.name)));
  const kinshasa = r.data.provinces?.find(pr => pr.name === 'Kinshasa');
  check('Kinshasa province present', !!kinshasa);
  r = await req('GET', `/api/geography/cities?provinceId=${kinshasa.id}`);
  check('GET cities of Kinshasa', r.status === 200 && r.data.cities?.some(c => c.name === 'Kinshasa'));
  const kinCity = r.data.cities?.find(c => c.name === 'Kinshasa');
  r = await req('GET', `/api/geography/communes?cityId=${kinCity.id}`);
  check('GET communes of Kinshasa (24)', r.status === 200 && r.data.communes?.length === 24);
  r = await req('GET', '/api/geography/communes');
  check('communes without cityId → 400 bilingual', r.status === 400 && /ville/.test(r.data.error || ''));
  r = await req('GET', '/api/geography/search?q=Goma');
  check('geography search Goma', r.status === 200 && r.data.cities?.some(c => c.name === 'Goma'));
  r = await req('GET', '/api/geography/cities?provinceId=prov-18');
  check('Haut-Katanga serves only Lubumbashi + Likasi', r.status === 200 && (r.data.cities || []).map(c => c.name).sort().join(',') === 'Likasi,Lubumbashi', JSON.stringify(r.data.cities));
  r = await req('POST', '/api/auth/register', { body: { name: 'Small Town', email: `small-${stamp}@mabi.local`, password: 'secret123', location: { provinceId: 'prov-15', cityId: 'city-drc-6134' } } });
  check('unsupported duplicate Beni entry → 400 (big cities only)', r.status === 400, JSON.stringify(r.data));
  // ---- Offline map packs: manifest + service worker + city ZIP endpoint ----
  r = await req('GET', '/api/offline-maps');
  check('GET /api/offline-maps lists the 8 big cities', r.status === 200 && r.data.cities?.length === 8 && r.data.cities.some(c => c.slug === 'kinshasa'), JSON.stringify(r.data.cities?.map(c => c.slug)));
  {
    const swRes = await fetch(`${BASE}/sw.js`);
    const swText = swRes.ok ? await swRes.text() : '';
    check('service worker served at /sw.js', swRes.ok && swText.includes('mabi-tiles'), `HTTP ${swRes.status}`);
    const kin = r.data.cities?.find(c => c.slug === 'kinshasa');
    const zipRes = await fetch(`${BASE}/api/offline-maps/kinshasa.zip`);
    check('city ZIP pack endpoint', kin && kin.tiles > 0
      ? zipRes.status === 200 && (zipRes.headers.get('content-type') || '').includes('zip')
      : zipRes.status === 404, `HTTP ${zipRes.status}`);
    await zipRes.arrayBuffer().catch(() => {});
  }
  // Foods filtered by province: regional + nationwide staples only
  r = await req('GET', '/api/foods?province=Kinshasa&limit=100');
  const kinFoods = r.data.foods || [];
  check('GET foods?province=Kinshasa filters', r.status === 200 && kinFoods.length > 0 && kinFoods.length < 49);
  // Register with a full DRC location (Nord-Kivu → Goma → Goma)
  r = await req('POST', '/api/auth/register', { body: { name: 'Geo Tester', email: `geo-${stamp}@mabi.local`, password: 'secret123', location: { provinceId: 'prov-15', cityId: 'city-goma', communeId: 'commune-drc-613101' } } });
  check('register stores resolved location', r.status === 201 && r.data.user?.location?.province === 'Nord-Kivu' && r.data.user?.location?.city === 'Goma' && r.data.user?.location?.commune === 'Goma', JSON.stringify(r.data.user?.location));
  const geoToken = r.data.token;
  r = await req('POST', '/api/auth/register', { body: { name: 'Bad Geo', email: `geo-bad-${stamp}@mabi.local`, password: 'secret123', location: { provinceId: 'prov-15', cityId: 'city-kinshasa' } } });
  check('inconsistent location → 400', r.status === 400);
  if (geoToken) await req('DELETE', '/api/auth/me', { token: geoToken }).catch(() => {});

  // ---- Market: stores, orders & live GPS delivery ----
  r = await req('GET', '/api/market/stores?province=Kinshasa');
  const kinStores = r.data.stores || [];
  check('GET market stores (Kinshasa) with GPS coords', r.status === 200 && kinStores.length >= 1 && kinStores.every(s2 => s2.lat != null && s2.lng != null), JSON.stringify(kinStores.map(s2 => s2.name)));
  r = await req('GET', '/api/market/stores');
  check('GET all market stores >= 8 (across the DRC)', r.status === 200 && (r.data.stores || []).length >= 8);
  const kinStore = kinStores[0];
  r = await req('GET', `/api/market/stores/${kinStore.id}`);
  const kinProducts = r.data.products || [];
  check('GET store detail with products', r.status === 200 && kinProducts.length >= 20);
  const eggProd = kinProducts.find(p => p.slug === 'egg' && p.stock >= 2);
  check('store product has price + stock', !!eggProd && eggProd.price > 0);
  const mktPhone = '+243 810 555 010';
  r = await req('POST', '/api/market/orders', { body: {
    storeId: kinStore.id,
    items: [{ productId: eggProd.id, qty: 2 }],
    customer: { name: 'Market Tester', phone: mktPhone, address: '1, Bd du 30 Juin', province: 'Kinshasa', city: 'Kinshasa', commune: 'Gombe', lat: -4.31, lng: 15.29 },
    paymentMethod: 'Mobile Money (M-Pesa)'
  }});
  const mktOrder = r.data.order || {};
  check('POST market order computes totals + code', r.status === 201 && /^MAB-[0-9A-F]{6}$/.test(mktOrder.code || '') && mktOrder.subtotal === 0.8 && mktOrder.total >= mktOrder.subtotal && mktOrder.deliveryFee >= 0, JSON.stringify(mktOrder));
  r = await req('GET', `/api/market/orders/track?code=${mktOrder.code}&phone=+243999000111`);
  check('track with wrong phone → 403', r.status === 403);
  r = await req('GET', `/api/market/orders/track?code=${mktOrder.code}&phone=${encodeURIComponent(mktPhone)}`);
  check('track order by code+phone (no courier yet)', r.status === 200 && r.data.order.code === mktOrder.code && r.data.order.courier === null);
  r = await req('POST', '/api/market/courier/login', { body: { phone: '+243 810 000 001', pin: '1234' } });
  const courierToken = r.data.token;
  check('courier login phone+PIN', r.status === 200 && !!courierToken && r.data.courier.name === 'Jean Mukendi', JSON.stringify(r.data?.courier));
  // Reuse the admin created by this suite's own bootstrap (same stamp) if present
  r = await req('POST', '/api/auth/login', { body: { email: `admin-${stamp}@mabi.local`, password: 'admin-password-1' } });
  const mktAdminToken = r.status === 200 && r.data.user?.role === 'admin' ? r.data.token : null;
  if (mktAdminToken && courierToken) {
    r = await req('GET', '/api/admin/market/couriers', { token: mktAdminToken });
    const mktCouriers = r.data.couriers || [];
    const jean = mktCouriers.find(c => c.name === 'Jean Mukendi');
    check('admin lists market couriers', r.status === 200 && mktCouriers.length >= 4 && !!jean);
    r = await req('GET', '/api/admin/monitoring', { token: mktAdminToken });
    check('GET admin monitoring (KPIs + 14d series + fleet)', r.status === 200 && r.data.kpis.stores >= 8 && r.data.kpis.users >= 3 && Array.isArray(r.data.series) && r.data.series.length === 14 && typeof r.data.ordersByStatus === 'object' && Array.isArray(r.data.liveCouriers) && !!r.data.system.storage, JSON.stringify(r.data?.kpis));
    r = await req('GET', '/api/admin/monitoring', { token });
    check('monitoring requires admin → 403 for users', r.status === 403);
    r = await req('PATCH', `/api/admin/market/orders/${mktOrder.id}`, { token: mktAdminToken, body: { courierId: jean.id, status: 'preparing' } });
    check('admin assigns courier + preparing', r.status === 200 && r.data.order.courierName === 'Jean Mukendi' && r.data.order.status === 'preparing', JSON.stringify(r.data?.order?.courierName));
    r = await req('POST', '/api/courier/location', { token: courierToken, body: { lat: -4.315, lng: 15.295 } });
    check('courier posts live GPS position', r.status === 200 && Math.abs((r.data.courier?.lat || 0) - -4.315) < 0.001, JSON.stringify(r.data?.courier?.lat));
    r = await req('GET', `/api/market/orders/track?code=${mktOrder.code}&phone=${encodeURIComponent(mktPhone)}`);
    check('customer tracking shows live courier position', r.status === 200 && !!r.data.order.courier && Math.abs((r.data.order.courier.lat || 0) - -4.315) < 0.001);
    r = await req('POST', `/api/courier/orders/${mktOrder.id}/status`, { token: courierToken, body: { status: 'on_the_way' } });
    check('courier marks on_the_way', r.status === 200 && r.data.order.status === 'on_the_way', JSON.stringify(r.data));
    r = await req('POST', `/api/courier/orders/${mktOrder.id}/status`, { token: courierToken, body: { status: 'delivered' } });
    check('courier delivers → payment paid', r.status === 200 && r.data.order.status === 'delivered' && r.data.order.paymentStatus === 'paid');
    // ---- Finance & management (admin only): KPIs, settings, CSV export ----
    r = await req('GET', '/api/admin/finance?days=30');
    check('finance requires auth → 401', r.status === 401, `HTTP ${r.status}`);
    r = await req('GET', '/api/admin/finance?days=30', { token });
    check('finance requires admin → 403 for users', r.status === 403, `HTTP ${r.status}`);
    r = await req('GET', '/api/admin/finance?days=30', { token: mktAdminToken });
    check('GET admin finance (KPIs + 30d series + settings + alerts)', r.status === 200 && r.data.kpis?.revenue > 0 && r.data.series?.length === 30 && typeof r.data.settings?.commissionPct === 'number' && Array.isArray(r.data.courierPayouts) && !!r.data.alerts && !!r.data.lowStock, JSON.stringify(r.data?.kpis));
    r = await req('PUT', '/api/admin/finance/settings', { token: mktAdminToken, body: { commissionPct: 15, courierFeeSharePct: 70, lowStockThreshold: 3 } });
    check('PUT finance settings', r.status === 200 && r.data.settings?.commissionPct === 15 && r.data.settings?.courierFeeSharePct === 70, JSON.stringify(r.data));
    r = await req('PUT', '/api/admin/finance/settings', { token: mktAdminToken, body: { commissionPct: 150, courierFeeSharePct: 70, lowStockThreshold: 3 } });
    check('invalid finance settings → 400', r.status === 400, `HTTP ${r.status}`);
    {
      const csvRes = await fetch(`${BASE}/api/admin/finance/export-orders.csv?days=30`, { headers: { Authorization: `Bearer ${mktAdminToken}` } });
      const csvText = csvRes.ok ? await csvRes.text() : '';
      check('finance orders CSV export', csvRes.ok && (csvRes.headers.get('content-type') || '').includes('text/csv') && csvText.includes('code') && csvText.includes(mktOrder.code), `HTTP ${csvRes.status}`);
    }
    // ---- Shop owner workspace: linked store, scoped orders/stock/money ----
    r = await req('POST', '/api/auth/register', { body: { name: 'Direct Owner', email: `owner-direct-${stamp}@mabi.local`, password: 'owner-password-1', accountType: 'owner' } });
    check('register with shop-owner account type', r.status === 201 && r.data.user?.role === 'owner', JSON.stringify(r.data?.user?.role));
    if (r.data.token) await req('DELETE', '/api/auth/me', { token: r.data.token }).catch(() => {});
    r = await req('POST', '/api/auth/register', { body: { name: 'Owner Tester', email: `owner-${stamp}@mabi.local`, password: 'owner-password-1' } });
    const ownerToken = r.data.token;
    const ownerId = r.data.user?.id;
    r = await req('GET', '/api/owner/dashboard', { token });
    check('regular user is blocked from Owner HQ → 403', r.status === 403, `HTTP ${r.status}`);
    r = await req('POST', '/api/owner/activate', { token: ownerToken, body: {} });
    check('activate owner workspace', r.status === 200 && r.data.user?.role === 'owner', JSON.stringify(r.data?.user?.role));
    r = await req('GET', '/api/owner/dashboard', { token: ownerToken });
    check('new owner starts with no linked store', r.status === 200 && (r.data.stores || []).length === 0 && r.data.store === null, JSON.stringify(r.data?.stores?.length));
    r = await req('PUT', `/api/admin/market/stores/${kinStore.id}`, { token: mktAdminToken, body: { ownerId } });
    check('admin links store to shop owner', r.status === 200 && r.data.store?.ownerId === ownerId, JSON.stringify(r.data?.store?.ownerId));
    r = await req('GET', `/api/market/stores/${kinStore.id}`);
    check('public store view hides ownerId', r.status === 200 && !('ownerId' in (r.data.store || {})), JSON.stringify(Object.keys(r.data.store || {})));
    r = await req('GET', `/api/owner/dashboard?storeId=${kinStore.id}`, { token: ownerToken });
    check('owner dashboard is scoped to linked store', r.status === 200 && (r.data.stores || []).length === 1 && r.data.store?.id === kinStore.id && (r.data.products || []).length >= 20 && (r.data.couriers || []).length >= 4 && (r.data.foods || []).length >= 40 && !!r.data.finance?.kpis, JSON.stringify({ stores: r.data.stores?.length, products: r.data.products?.length, couriers: r.data.couriers?.length }));
    r = await req('GET', '/api/market/stores');
    const otherStore = (r.data.stores || []).find(st => st.id !== kinStore.id);
    r = await req('GET', `/api/owner/dashboard?storeId=${otherStore.id}`, { token: ownerToken });
    check('owner cannot open another shop dashboard → 404', r.status === 404, `HTTP ${r.status}`);
    r = await req('PUT', `/api/owner/stores/${otherStore.id}`, { token: ownerToken, body: { name: 'Hijacked shop' } });
    check('owner cannot edit another shop → 404', r.status === 404, `HTTP ${r.status}`);
    r = await req('GET', '/api/foods?limit=300');
    const sorghumFood = (r.data.foods || []).find(f => f.slug === 'sorghum');
    r = await req('POST', '/api/owner/products', { token: ownerToken, body: { storeId: kinStore.id, foodId: sorghumFood?.id, price: 1.11, stock: 17 } });
    const ownerProduct = r.data.product || {};
    check('owner adds product to linked inventory', r.status === 201 && ownerProduct.price === 1.11 && ownerProduct.stock === 17, JSON.stringify(ownerProduct));
    r = await req('PUT', `/api/owner/products/${ownerProduct.id}`, { token: ownerToken, body: { price: 1.23, stock: 19 } });
    check('owner updates own price + stock', r.status === 200 && r.data.product?.price === 1.23 && r.data.product?.stock === 19, JSON.stringify(r.data?.product));
    r = await req('POST', '/api/market/orders', { body: {
      storeId: kinStore.id,
      items: [{ productId: eggProd.id, qty: 1 }],
      customer: { name: 'Owner Flow Tester', phone: '+243 810 555 013', province: 'Kinshasa', city: 'Kinshasa', commune: 'Gombe', lat: -4.31, lng: 15.29 },
      paymentMethod: 'Cash on delivery'
    }});
    const ownerOrder = r.data.order || {};
    r = await req('PATCH', `/api/owner/orders/${ownerOrder.id}`, { token: ownerToken, body: { courierId: jean.id, status: 'preparing' } });
    check('owner assigns courier + prepares linked order', r.status === 200 && r.data.order?.courierId === jean.id && r.data.order?.status === 'preparing', JSON.stringify(r.data?.order?.status));
    r = await req('GET', `/api/owner/finance?storeId=${kinStore.id}&days=30`, { token: ownerToken });
    check('owner finance is scoped to linked store', r.status === 200 && r.data.kpis?.ordersPlaced >= 1 && r.data.kpis?.revenue > 0 && typeof r.data.settings?.commissionPct === 'number' && !!r.data.lowStock, JSON.stringify(r.data?.kpis));
    r = await req('PATCH', `/api/owner/orders/${ownerOrder.id}`, { token: ownerToken, body: { status: 'cancelled' } });
    check('owner cancels linked order (cleanup)', r.status === 200 && r.data.order?.status === 'cancelled', JSON.stringify(r.data?.order?.status));
    r = await req('DELETE', `/api/owner/products/${ownerProduct.id}`, { token: ownerToken });
    check('owner deletes own test product (cleanup)', r.status === 200 && r.data.deleted === true, `HTTP ${r.status}`);
    await req('PUT', `/api/admin/market/stores/${kinStore.id}`, { token: mktAdminToken, body: { ownerId: null } }).catch(() => {});
    if (ownerToken) await req('DELETE', '/api/auth/me', { token: ownerToken }).catch(() => {});

    // ---- Parcel A→B: book, track, accept, handover codes, deliver ----
    r = await req('POST', '/api/deliveries', { body: {
      senderName: 'Parcel Sender', senderPhone: '+243 810 777 001',
      recipientName: 'Parcel Recipient', recipientPhone: '+243 810 777 002',
      pickup: { label: 'Gombe depot', lat: -4.315, lng: 15.312 },
      dropoff: { label: 'Ngaliema home', lat: -4.360, lng: 15.270 },
      description: 'Documents', weightKg: 2, paymentMethod: 'Cash on delivery'
    }});
    const parcel = r.data.delivery || {};
    check('POST delivery creates A→B parcel with handover codes + fee', r.status === 201 && /^PKG-/.test(parcel.code || '') && /^\d{4}$/.test(parcel.pickupCode || '') && /^\d{4}$/.test(parcel.dropoffCode || '') && parcel.fee > 0 && parcel.distanceKm > 1, JSON.stringify(parcel));
    r = await req('GET', `/api/deliveries/track?code=${parcel.code}&phone=%2B243810777999`);
    check('parcel tracking with wrong phone → 404', r.status === 404, `HTTP ${r.status}`);
    r = await req('GET', `/api/deliveries/track?code=${parcel.code}&phone=${encodeURIComponent('+243 810 777 001')}`);
    check('parcel tracking shows requested + GPS trail', r.status === 200 && r.data.delivery?.status === 'requested' && Array.isArray(r.data.trail), JSON.stringify(r.data?.delivery?.status));
    r = await req('POST', `/api/courier/parcels/${parcel.id}/accept`, { token: courierToken });
    check('courier accepts parcel (codes never exposed)', r.status === 200 && r.data.delivery?.status === 'assigned' && !('pickupCode' in (r.data.delivery || {})) && !('dropoffCode' in (r.data.delivery || {})), JSON.stringify(r.data?.delivery?.status));
    r = await req('POST', `/api/courier/parcels/${parcel.id}/status`, { token: courierToken, body: { status: 'picked_up', code: '0000' } });
    check('wrong pickup code → 400', r.status === 400, `HTTP ${r.status}`);
    r = await req('POST', `/api/courier/parcels/${parcel.id}/status`, { token: courierToken, body: { status: 'picked_up', code: parcel.pickupCode } });
    if (r.status === 200) r = await req('POST', `/api/courier/parcels/${parcel.id}/status`, { token: courierToken, body: { status: 'on_the_way' } });
    check('correct pickup code + start delivery', r.status === 200 && r.data.delivery?.status === 'on_the_way', JSON.stringify(r.data?.delivery?.status));
    r = await req('POST', `/api/courier/parcels/${parcel.id}/status`, { token: courierToken, body: { status: 'delivered', code: '0000' } });
    check('wrong delivery code → 400', r.status === 400, `HTTP ${r.status}`);
    r = await req('POST', `/api/courier/parcels/${parcel.id}/status`, { token: courierToken, body: { status: 'delivered', code: parcel.dropoffCode } });
    check('correct delivery code → delivered + paid', r.status === 200 && r.data.delivery?.status === 'delivered' && r.data.delivery?.paymentStatus === 'paid', JSON.stringify(r.data?.delivery?.status));
    // Second order: server-side GPS simulation moves the biker live
    r = await req('POST', '/api/market/orders', { body: {
      storeId: kinStore.id,
      items: [{ productId: eggProd.id, qty: 1 }],
      customer: { name: 'Sim Tester', phone: '+243 810 555 012', province: 'Kinshasa', city: 'Kinshasa', commune: 'Gombe', lat: -4.29, lng: 15.27 },
      paymentMethod: 'Cash on delivery'
    }});
    const simOrder = r.data.order || {};
    r = await req('PATCH', `/api/admin/market/orders/${simOrder.id}`, { token: mktAdminToken, body: { courierId: jean.id, status: 'preparing' } });
    r = await req('POST', `/api/courier/orders/${simOrder.id}/simulate`, { token: courierToken, body: {} });
    check('courier starts server-side GPS simulation', r.status === 200 && r.data.simulating === true && r.data.order.status === 'on_the_way', JSON.stringify(r.data?.order?.status));
    await new Promise(res2 => setTimeout(res2, 4500));
    r = await req('GET', `/api/market/orders/track?code=${simOrder.code}&phone=${encodeURIComponent('+243 810 555 012')}`);
    const simPos = r.data.order?.courier;
    check('tracking shows biker moving (simulation)', r.status === 200 && !!simPos && Math.abs((simPos.lat || 0) - -4.3241) > 0.0005 && Math.abs((simPos.lat || 0) - -4.29) < 0.04, JSON.stringify(simPos));
    r = await req('POST', `/api/courier/orders/${simOrder.id}/simulate/stop`, { token: courierToken, body: {} });
    check('courier stops simulation', r.status === 200 && r.data.simulating === false);
  } else {
    results.push('  • market courier flow skipped (no fresh admin token) — covered on fresh installs');
  }
  r = await req('POST', '/api/market/orders', { token, body: {
    storeId: kinStore.id,
    items: [{ productId: eggProd.id, qty: 1 }],
    customer: { name: 'Mine Tester', phone: '+243 810 555 011', province: 'Kinshasa', city: 'Kinshasa', commune: 'Gombe', lat: -4.32, lng: 15.31 },
    paymentMethod: 'Cash on delivery'
  }});
  const mineCode = r.data.order?.code;
  check('logged-in user creates order', r.status === 201 && !!mineCode);
  r = await req('GET', '/api/market/orders/mine', { token });
  check('GET my orders lists the order', r.status === 200 && (r.data.orders || []).some(o => o.code === mineCode), JSON.stringify((r.data.orders || []).map(o => o.code)));

  // Cleanup our test user data (keeps the sample database tidy)
  await req('DELETE', '/api/auth/me', { token }).catch(() => {});
  await req('DELETE', '/api/auth/me', { token: guestToken }).catch(() => {});

  console.log(results.join('\n'));
  console.log(`\nMabi API smoke test: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch(err => { console.error('Smoke test crashed:', err); process.exitCode = 1; })
  .finally(() => { if (spawned && server) server.kill(); });
