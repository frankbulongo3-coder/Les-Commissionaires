// Nutrient definitions, scaling helpers and goal/TDEE calculations for Mabi.
// All seeded food nutrients are expressed per 100 g.

export const NUTRIENT_KEYS = [
  'calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar',
  'sodium', 'potassium', 'calcium', 'iron', 'magnesium', 'phosphorus', 'zinc',
  'vitaminC', 'vitaminA', 'vitaminD', 'vitaminB12', 'folate'
];

export const NUTRIENT_META = {
  calories: { label: 'Calories', unit: 'kcal' },
  protein: { label: 'Protein', unit: 'g' },
  carbs: { label: 'Carbohydrate', unit: 'g' },
  fat: { label: 'Fat', unit: 'g' },
  fiber: { label: 'Fiber', unit: 'g' },
  sugar: { label: 'Sugars', unit: 'g' },
  sodium: { label: 'Sodium', unit: 'mg' },
  potassium: { label: 'Potassium', unit: 'mg' },
  calcium: { label: 'Calcium', unit: 'mg' },
  iron: { label: 'Iron', unit: 'mg' },
  magnesium: { label: 'Magnesium', unit: 'mg' },
  phosphorus: { label: 'Phosphorus', unit: 'mg' },
  zinc: { label: 'Zinc', unit: 'mg' },
  vitaminC: { label: 'Vitamin C', unit: 'mg' },
  vitaminA: { label: 'Vitamin A', unit: 'mcg' },
  vitaminD: { label: 'Vitamin D', unit: 'mcg' },
  vitaminB12: { label: 'Vitamin B12', unit: 'mcg' },
  folate: { label: 'Folate', unit: 'mcg' }
};

export function emptyNutrients() {
  const out = {};
  for (const k of NUTRIENT_KEYS) out[k] = 0;
  return out;
}

export function cleanNutrients(input = {}) {
  const out = emptyNutrients();
  for (const k of NUTRIENT_KEYS) {
    const v = Number(input?.[k]);
    out[k] = Number.isFinite(v) && v > 0 ? round2(v) : 0;
  }
  return out;
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/** Scale per-100g nutrients to a given gram amount. */
export function scaleNutrients(per100, grams) {
  const f = (Number(grams) || 0) / 100;
  const out = emptyNutrients();
  for (const k of NUTRIENT_KEYS) out[k] = round2((Number(per100?.[k]) || 0) * f);
  return out;
}

export function addNutrients(a, b) {
  const out = emptyNutrients();
  for (const k of NUTRIENT_KEYS) out[k] = round2((Number(a?.[k]) || 0) + (Number(b?.[k]) || 0));
  return out;
}

/** Total nutrients for a recipe's ingredients: [{ nutrientsPer100, grams }] */
export function recipeNutrients(ingredients) {
  let total = emptyNutrients();
  for (const ing of ingredients || []) {
    total = addNutrients(total, scaleNutrients(ing.nutrientsPer100 || ing.nutrients, ing.grams));
  }
  return total;
}

export const ACTIVITY_LEVELS = {
  sedentary: { label: 'Sedentary (desk job, little exercise)', factor: 1.2 },
  light: { label: 'Lightly active (1–3 days/week)', factor: 1.375 },
  moderate: { label: 'Moderately active (3–5 days/week)', factor: 1.55 },
  active: { label: 'Very active (6–7 days/week)', factor: 1.725 },
  athlete: { label: 'Athlete (2x per day)', factor: 1.9 }
};

export const GOAL_TYPES = {
  lose: { label: 'Lose weight', kcalDelta: -500 },
  maintain: { label: 'Maintain weight', kcalDelta: 0 },
  gain: { label: 'Gain weight (healthy)', kcalDelta: 300 },
  muscle: { label: 'Build muscle', kcalDelta: 250 }
};

/**
 * Mifflin–St Jeor BMR, activity-adjusted TDEE and macro/water targets.
 * body: { sex, age, heightCm, weightKg, activity, goal }
 */
export function calculateGoals(body = {}) {
  const sex = body.sex === 'female' ? 'female' : 'male';
  const age = clampNum(body.age, 10, 100, 30);
  const heightCm = clampNum(body.heightCm ?? body.height, 100, 230, 170);
  const weightKg = clampNum(body.weightKg ?? body.weight, 30, 300, 70);
  const activityKey = ACTIVITY_LEVELS[body.activity] ? body.activity : 'moderate';
  const goalKey = GOAL_TYPES[body.goal] ? body.goal : 'maintain';

  let bmr = 10 * weightKg + 6.25 * heightCm - 5 * age;
  bmr += sex === 'male' ? 5 : -161;
  bmr = Math.max(800, Math.round(bmr));

  const tdee = Math.round(bmr * ACTIVITY_LEVELS[activityKey].factor);
  const targetCalories = Math.max(1200, Math.round(tdee + GOAL_TYPES[goalKey].kcalDelta));

  const proteinPerKg = goalKey === 'lose' ? 1.8 : goalKey === 'maintain' ? 1.4 : 1.6;
  const protein = Math.round(weightKg * proteinPerKg);
  const fat = Math.round((targetCalories * 0.3) / 9);
  const carbs = Math.max(0, Math.round((targetCalories - protein * 4 - fat * 9) / 4));
  const waterMl = Math.round(weightKg * 33);
  const fiber = Math.round((targetCalories / 1000) * 14);

  return {
    bmr,
    tdee,
    targetCalories,
    targets: {
      calories: targetCalories,
      protein,
      carbs,
      fat,
      fiber,
      waterMl
    },
    activityLabel: ACTIVITY_LEVELS[activityKey].label,
    goalLabel: GOAL_TYPES[goalKey].label,
    profile: { sex, age, heightCm, weightKg, activity: activityKey, goal: goalKey }
  };
}

export function clampNum(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'];
export const MEAL_LABELS = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks'
};

export function isValidDateStr(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T12:00:00Z'));
}

export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function shiftDate(dateStr, deltaDays) {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing dateStr (ISO week start). */
export function mondayOf(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  const day = (d.getUTCDay() + 6) % 7; // Mon=0
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}
