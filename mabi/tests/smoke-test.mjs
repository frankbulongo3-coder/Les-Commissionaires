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

  // ---- DRC geography (26 provinces · villes · communes) + user location ----
  r = await req('GET', '/api/geography/provinces');
  check('GET /api/geography/provinces → 26', r.status === 200 && r.data.provinces?.length === 26);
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
