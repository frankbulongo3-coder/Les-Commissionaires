// Mabi verified food database seed.
// Nutrients are per 100 g (USDA-style values, rounded). Verified = checked by
// Mabi staff against published food-composition tables before publishing.

const KEYS = [
  'calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium', 'potassium',
  'calcium', 'iron', 'magnesium', 'phosphorus', 'zinc', 'vitaminC', 'vitaminA',
  'vitaminD', 'vitaminB12', 'folate'
];

function n(arr) {
  const out = {};
  KEYS.forEach((k, i) => { out[k] = arr[i] || 0; });
  return out;
}

function food(slug, name, category, servingName, servingGrams, barcode, isOrganic, tags, arr) {
  return {
    slug, name, category, servingName, servingGrams,
    barcode: barcode || null, isOrganic: !!isOrganic, verified: true,
    ownerId: null, tags, nutrients: n(arr),
    description: ''
  };
}

export const SEED_FOODS = [
  // ---- Vegetables ----
  food('avocado', 'Avocado (Hass)', 'Vegetables', '1 medium fruit', 150, '6291041500001', true, ['healthy-fat', 'fiber-rich'], [160, 2, 8.5, 14.7, 6.7, 0.7, 7, 485, 12, 0.6, 29, 52, 0.6, 10, 146, 0, 0, 81]),
  food('kale-sukuma', 'Kale / Sukuma Wiki (fresh)', 'Vegetables', '1 cup chopped', 67, null, true, ['leafy-green', 'calcium'], [35, 2.9, 4.4, 1.5, 3.6, 0.8, 53, 491, 150, 1.5, 47, 92, 0.4, 93, 500, 0, 0, 62]),
  food('spinach-amaranth', 'Spinach / Amaranth Leaves (Dodo)', 'Vegetables', '1 cup cooked', 180, null, true, ['leafy-green', 'iron'], [23, 2.9, 3.6, 0.4, 2.2, 0.4, 79, 558, 136, 3.6, 87, 56, 0.8, 28, 469, 0, 0, 263]),
  food('broccoli', 'Broccoli', 'Vegetables', '1 cup', 91, '6291041500018', true, ['cruciferous'], [34, 2.8, 6.6, 0.4, 2.6, 1.7, 33, 316, 47, 0.7, 21, 66, 0.4, 89, 31, 0, 0, 63]),
  food('tomato', 'Tomato (fresh)', 'Vegetables', '1 medium', 123, null, true, ['vitamin-c'], [18, 0.9, 3.9, 0.2, 1.2, 2.6, 5, 237, 10, 0.3, 11, 24, 0.2, 14, 42, 0, 0, 15]),
  food('carrot', 'Carrot', 'Vegetables', '1 medium', 61, null, true, ['vitamin-a'], [41, 0.9, 9.6, 0.2, 2.8, 4.7, 69, 320, 33, 0.3, 12, 35, 0.2, 5.9, 835, 0, 0, 19]),
  food('sweet-potato-orange', 'Sweet Potato, Orange Flesh', 'Vegetables', '1 medium', 130, null, true, ['vitamin-a', 'fiber-rich'], [86, 1.6, 20.1, 0.1, 3, 4.2, 55, 337, 30, 0.6, 25, 47, 0.3, 2.4, 709, 0, 0, 11]),
  food('irish-potato', 'Irish Potato (boiled)', 'Vegetables', '1 medium', 150, null, true, ['potassium'], [87, 1.9, 20.1, 0.1, 1.8, 0.9, 6, 421, 15, 0.8, 23, 57, 0.3, 19.7, 2, 0, 0, 12]),
  food('pumpkin', 'Pumpkin (cooked)', 'Vegetables', '1 cup mashed', 245, null, true, ['vitamin-a'], [26, 1, 6.5, 0.1, 2.2, 3.1, 1, 205, 37, 0.8, 12, 44, 0.3, 4, 426, 0, 0, 16]),
  food('cucumber', 'Cucumber', 'Vegetables', '1/2 medium', 150, null, true, ['hydrating'], [15, 0.7, 3.6, 0.1, 0.5, 1.7, 2, 147, 16, 0.3, 13, 24, 0.2, 2.8, 5, 0, 0, 7]),
  food('beetroot', 'Beetroot', 'Vegetables', '1 medium', 82, null, true, ['folate'], [43, 1.6, 9.6, 0.2, 2.8, 6.8, 78, 325, 16, 0.8, 23, 40, 0.4, 3.6, 2, 0, 0, 109]),
  food('cauliflower', 'Cauliflower', 'Vegetables', '1 cup', 107, null, true, ['cruciferous'], [25, 1.9, 5, 0.3, 2, 1.9, 30, 299, 22, 0.4, 15, 44, 0.3, 48, 0, 0, 0, 57]),

  // ---- Fruits ----
  food('banana-matoke', 'Banana / Matoke (ripe)', 'Fruits', '1 medium', 118, '6291041500025', true, ['potassium', 'energy'], [89, 1.1, 22.8, 0.3, 2.6, 12.2, 1, 358, 5, 0.3, 27, 22, 0.2, 8.7, 3, 0, 0, 20]),
  food('plantain', 'Plantain (cooked)', 'Fruits', '1 medium', 179, null, true, ['potassium', 'energy'], [122, 1.3, 31.9, 0.4, 2.3, 15, 1, 499, 3, 0.6, 37, 34, 0.2, 18.4, 56, 0, 0, 22]),
  food('mango', 'Mango', 'Fruits', '1 cup pieces', 165, '6291041500032', true, ['vitamin-a', 'vitamin-c'], [60, 0.8, 15, 0.4, 1.6, 13.7, 1, 168, 11, 0.2, 10, 14, 0.1, 36, 54, 0, 0, 43]),
  food('papaya', 'Papaya / Pawpaw', 'Fruits', '1 cup pieces', 145, null, true, ['vitamin-c', 'vitamin-a'], [43, 0.5, 10.8, 0.4, 1.7, 7.8, 8, 182, 20, 0.3, 21, 10, 0.1, 60.9, 47, 0, 0, 37]),
  food('passion-fruit', 'Passion Fruit', 'Fruits', '2 fruit', 100, null, true, ['fiber-rich'], [97, 2.2, 23.4, 0.7, 10.4, 11.2, 28, 348, 12, 1.6, 29, 68, 0.9, 30, 64, 0, 0, 14]),
  food('pineapple', 'Pineapple', 'Fruits', '1 cup pieces', 165, null, true, ['vitamin-c'], [50, 0.5, 13.1, 0.1, 1.4, 9.9, 1, 109, 13, 0.3, 12, 8, 0.1, 47.8, 3, 0, 0, 18]),
  food('watermelon', 'Watermelon', 'Fruits', '1 cup diced', 152, null, true, ['hydrating'], [30, 0.6, 7.6, 0.2, 0.4, 6.2, 1, 112, 7, 0.2, 10, 11, 0.1, 8.1, 28, 0, 0, 3]),
  food('lemon', 'Lemon (fresh)', 'Fruits', '1 fruit', 84, null, true, ['vitamin-c'], [29, 1.1, 9.3, 0.3, 2.8, 2.5, 2, 138, 26, 0.6, 8, 16, 0.1, 53, 1, 0, 0, 11]),
  food('orange', 'Orange', 'Fruits', '1 fruit', 131, null, true, ['vitamin-c'], [47, 0.9, 11.8, 0.1, 2.4, 9.4, 0, 181, 40, 0.1, 10, 14, 0.1, 53.2, 11, 0, 0, 30]),
  food('tree-tomato', 'Tree Tomato / Tamarillo', 'Fruits', '1 fruit', 80, null, true, ['vitamin-c', 'fiber-rich'], [31, 1.5, 5.1, 0.3, 3.3, 3.5, 3, 322, 10, 0.9, 27, 42, 0.2, 25, 40, 0, 0, 12]),

  // ---- Grains & Cereals ----
  food('quinoa-cooked', 'Quinoa (cooked)', 'Grains & Cereals', '1 cup cooked', 185, '6291041500049', true, ['complete-protein', 'fiber-rich'], [120, 4.4, 21.3, 1.9, 2.8, 0.9, 7, 172, 17, 1.5, 64, 152, 1.1, 0, 1, 0, 0, 42]),
  food('brown-rice', 'Brown Rice (cooked)', 'Grains & Cereals', '1 cup cooked', 202, null, true, ['whole-grain'], [112, 2.3, 23, 0.9, 1.8, 0.4, 7, 83, 10, 0.4, 43, 103, 0.6, 0, 0, 0, 0, 9]),
  food('oats', 'Rolled Oats (dry)', 'Grains & Cereals', '1/2 cup dry', 40, '6291041500056', true, ['fiber-rich', 'whole-grain'], [389, 16.9, 66.3, 6.9, 10.6, 0.9, 2, 429, 54, 4.7, 177, 523, 4, 0, 0, 0, 0, 56]),
  food('sorghum', 'Sorghum (cooked)', 'Grains & Cereals', '1 cup cooked', 190, null, true, ['whole-grain', 'gluten-free'], [143, 3.4, 28.7, 1.4, 2, 0.7, 3, 124, 13, 1.3, 81, 90, 1.4, 0, 0, 0, 0, 11]),
  food('millet', 'Millet (cooked)', 'Grains & Cereals', '1 cup cooked', 174, null, true, ['whole-grain'], [119, 3.5, 23.7, 1, 1.3, 0.2, 2, 62, 3, 1.1, 40, 73, 0.7, 0, 0, 0, 0, 22]),
  food('whole-wheat-bread', 'Whole Wheat Bread', 'Grains & Cereals', '1 slice', 28, '6291041500063', false, ['whole-grain'], [247, 13, 41, 3.4, 5.9, 5.7, 291, 259, 107, 2.3, 65, 109, 1.3, 0, 1, 0, 0, 38]),
  food('maize-ugali', 'Maize Meal / Ugali (cooked)', 'Grains & Cereals', '1 cup cooked', 240, null, true, ['energy'], [156, 3.4, 33, 1.4, 2.4, 0.4, 6, 105, 5, 1.1, 55, 115, 0.9, 0, 0, 0, 0, 20]),

  // ---- Legumes & Nuts ----
  food('red-beans-cooked', 'Red Kidney Beans (cooked)', 'Legumes & Nuts', '1 cup cooked', 177, null, true, ['protein', 'fiber-rich'], [127, 8.7, 22.8, 0.5, 7.4, 0.3, 2, 717, 28, 2.9, 45, 138, 1.9, 1.2, 0, 0, 0, 44]),
  food('lentils', 'Lentils (cooked)', 'Legumes & Nuts', '1 cup cooked', 198, '6291041500070', true, ['protein', 'folate'], [116, 9, 20.1, 0.4, 7.9, 1.8, 2, 369, 19, 3.3, 71, 122, 1.3, 1.5, 1, 0, 0, 181]),
  food('chickpeas', 'Chickpeas (cooked)', 'Legumes & Nuts', '1 cup cooked', 164, null, true, ['protein', 'fiber-rich'], [164, 8.9, 27.4, 2.6, 7.6, 4.8, 7, 291, 49, 2.9, 48, 168, 1.5, 1.3, 1, 0, 0, 172]),
  food('soybeans-tofu', 'Tofu (firm)', 'Legumes & Nuts', '100 g', 100, null, true, ['protein', 'calcium'], [76, 8.1, 1.9, 4.8, 0.3, 0.3, 14, 121, 350, 1.6, 30, 237, 0.9, 0, 0, 0, 0, 15]),
  food('groundnuts', 'Groundnuts / Peanuts (dry roasted)', 'Legumes & Nuts', '1 small handful', 28, null, true, ['healthy-fat', 'protein'], [571, 25.8, 16.1, 49.2, 8.5, 4.7, 18, 705, 92, 4.6, 168, 376, 3.3, 0, 0, 0, 0, 240]),
  food('pumpkin-seeds', 'Pumpkin Seeds (pepitas)', 'Legumes & Nuts', '1 tbsp', 16, null, true, ['magnesium', 'healthy-fat'], [559, 30.2, 10.7, 49, 6, 1.4, 7, 809, 46, 8.8, 592, 1233, 7.8, 1.9, 2, 0, 0, 58]),
  food('almonds', 'Almonds (raw)', 'Legumes & Nuts', '1 small handful', 28, '6291041500087', true, ['healthy-fat', 'vitamin-e'], [579, 21.2, 21.6, 49.9, 12.5, 4.4, 1, 733, 269, 3.7, 270, 481, 3.1, 0, 0, 0, 0, 44]),

  // ---- Dairy & Eggs ----
  food('greek-yogurt', 'Greek Yogurt (plain, 2% fat)', 'Dairy & Eggs', '170 g tub', 170, '6291041500094', true, ['protein', 'probiotic'], [97, 9, 3.6, 5, 0, 3.2, 36, 141, 110, 0.1, 11, 135, 0.5, 0, 5, 0, 0.5, 7]),
  food('egg', 'Egg (boiled)', 'Dairy & Eggs', '1 large', 50, null, true, ['protein', 'vitamin-d'], [155, 12.6, 1.1, 10.6, 0, 1.1, 124, 126, 50, 1.2, 10, 172, 1.3, 0, 160, 2.2, 0.6, 44]),
  food('milk', 'Cow Milk (whole)', 'Dairy & Eggs', '1 cup', 244, '6291041500100', true, ['calcium', 'protein'], [64, 3.2, 4.8, 3.3, 0, 5.1, 43, 132, 113, 0, 10, 84, 0.4, 0, 46, 1.3, 0.5, 5]),
  food('fresh-cheese', 'Fresh Cheese / Fromage Blanc', 'Dairy & Eggs', '30 g slice', 30, null, true, ['calcium', 'protein'], [264, 14, 3, 21, 0, 1, 316, 98, 700, 0.4, 21, 491, 0.4, 0, 265, 0.6, 0.9, 8]),

  // ---- Proteins ----
  food('chicken-breast', 'Chicken Breast (grilled)', 'Proteins', '100 g', 100, null, true, ['protein', 'lean'], [165, 31, 0, 3.6, 0, 0, 74, 256, 15, 1.2, 29, 228, 1, 0, 4, 0.3, 0.3, 4]),
  food('tilapia', 'Tilapia (grilled)', 'Proteins', '1 fillet', 150, null, true, ['lean', 'protein'], [128, 26, 0, 2.7, 0, 0, 56, 380, 17, 0.7, 33, 170, 0.6, 0, 41, 3.8, 0, 5]),
  food('tuna', 'Tuna (canned in water)', 'Proteins', '1/2 can', 120, '6291041500117', false, ['protein', 'vitamin-d'], [116, 25.5, 0, 0.8, 0, 0, 617, 239, 8, 1.2, 23, 200, 0.6, 0, 13, 5.6, 2.4, 5]),
  food('beef-lean', 'Lean Beef (grilled)', 'Proteins', '100 g', 100, null, true, ['protein', 'iron'], [250, 26, 0, 15, 0, 0, 72, 318, 18, 2.6, 21, 198, 6.4, 0, 2, 0.1, 2.3, 7]),

  // ---- Healthy Fats ----
  food('olive-oil', 'Olive Oil (extra virgin)', 'Healthy Fats', '1 tbsp', 14, '6291041500124', true, ['healthy-fat'], [884, 0, 0, 100, 0, 0, 2, 1, 1, 0.6, 0, 0, 0, 0, 0, 0, 0, 0]),
  food('chia-seeds', 'Chia Seeds (dry)', 'Healthy Fats', '1 tbsp', 12, null, true, ['fiber-rich', 'omega-3'], [486, 16.5, 42.1, 30.7, 34.4, 0, 16, 407, 631, 7.7, 335, 860, 4.6, 1.6, 0, 0, 0, 49]),

  // ---- Drinks & extras ----
  food('green-tea', 'Green Tea (unsweetened)', 'Drinks', '1 cup', 240, null, true, ['antioxidant'], [1, 0, 0, 0, 0, 0, 1, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  food('honey', 'Honey (raw)', 'Drinks', '1 tbsp', 21, '6291041500131', true, ['natural-sweetener'], [304, 0.3, 82.4, 0, 0.2, 82.1, 4, 52, 6, 0.4, 2, 4, 0.2, 0.5, 0, 0, 0, 2]),
  food('cassava-cooked', 'Cassava Root (cooked)', 'Grains & Cereals', '1 cup pieces', 206, null, true, ['energy'], [160, 1.4, 38.1, 0.3, 1.8, 1.7, 14, 271, 16, 0.3, 21, 27, 0.3, 14, 1, 0, 0, 27])
];

export const SEED_EXERCISES = [
  { name: 'Walking (brisk)', met: 3.5, category: 'Cardio' },
  { name: 'Running / Jogging', met: 9.8, category: 'Cardio' },
  { name: 'Cycling', met: 7.5, category: 'Cardio' },
  { name: 'Swimming', met: 8.0, category: 'Cardio' },
  { name: 'Yoga', met: 2.5, category: 'Mind & Body' },
  { name: 'Strength Training', met: 6.0, category: 'Strength' },
  { name: 'Dancing', met: 5.0, category: 'Cardio' },
  { name: 'Hiking', met: 6.0, category: 'Outdoor' },
  { name: 'Football', met: 7.0, category: 'Sport' },
  { name: 'Skipping Rope', met: 12.0, category: 'Cardio' },
  { name: 'Housework / Gardening', met: 3.5, category: 'Daily Activity' },
  { name: 'Stretching', met: 2.3, category: 'Mind & Body' }
];

// Recipes reference seeded foods by slug; nutrients are computed server-side.
export const SEED_RECIPES = [
  {
    name: 'Quinoa Buddha Bowl with Avocado', slug: 'quinoa-buddha-bowl',
    description: 'Colourful bowl of quinoa, avocado, chickpeas, kale and sweet potato with a light lemon-tahini style dressing. Filling, fibre-rich and naturally organic.',
    servings: 2, timeMinutes: 30, difficulty: 'Easy', tags: ['vegan', 'gluten-free', 'high-fiber'],
    instructions: '1. Cook the quinoa in salted water for 15 minutes and fluff with a fork.\n2. Roast sweet potato cubes at 200°C for 20 minutes until tender.\n3. Warm the chickpeas with paprika and a pinch of salt.\n4. Massage kale with lemon juice and a drizzle of olive oil.\n5. Assemble bowls, top with avocado slices and serve.',
    ingredients: [
      { foodSlug: 'quinoa-cooked', grams: 185 }, { foodSlug: 'avocado', grams: 150 },
      { foodSlug: 'chickpeas', grams: 164 }, { foodSlug: 'sweet-potato-orange', grams: 200 },
      { foodSlug: 'kale-sukuma', grams: 67 }, { foodSlug: 'olive-oil', grams: 7 }
    ]
  },
  {
    name: 'Avocado & Egg Breakfast Toast', slug: 'avocado-egg-toast',
    description: 'Whole-wheat toast topped with smashed avocado, a boiled egg, tomato and lemon — a protein-rich start to the day.',
    servings: 1, timeMinutes: 10, difficulty: 'Easy', tags: ['vegetarian', 'high-protein'],
    instructions: '1. Toast the bread until golden.\n2. Smash avocado with lemon juice and a pinch of salt.\n3. Boil the egg for 8 minutes, peel and slice.\n4. Spread avocado on toast, add egg and tomato slices.',
    ingredients: [
      { foodSlug: 'whole-wheat-bread', grams: 56 }, { foodSlug: 'avocado', grams: 75 },
      { foodSlug: 'egg', grams: 50 }, { foodSlug: 'tomato', grams: 60 }, { foodSlug: 'lemon', grams: 10 }
    ]
  },
  {
    name: 'Red Lentil & Vegetable Soup', slug: 'lentil-vegetable-soup',
    description: 'A warming, iron- and folate-rich soup of red lentils, carrot, tomato and leafy greens. Budget-friendly and perfect for batch cooking.',
    servings: 4, timeMinutes: 35, difficulty: 'Easy', tags: ['vegan', 'high-fiber', 'meal-prep'],
    instructions: '1. Sauté chopped onion, carrot and tomato in olive oil for 5 minutes.\n2. Add rinsed lentils and 1.2 L water; simmer 20 minutes.\n3. Stir in chopped spinach/amaranth for the last 3 minutes.\n4. Season with salt, black pepper and lemon juice to taste.',
    ingredients: [
      { foodSlug: 'lentils', grams: 400 }, { foodSlug: 'carrot', grams: 120 },
      { foodSlug: 'tomato', grams: 246 }, { foodSlug: 'spinach-amaranth', grams: 180 },
      { foodSlug: 'olive-oil', grams: 14 }
    ]
  },
  {
    name: 'Tropical Mango & Passion Smoothie Bowl', slug: 'tropical-smoothie-bowl',
    description: 'Thick-blended mango, banana and passion fruit topped with chia seeds — tastes like dessert, tracks like a superfood.',
    servings: 1, timeMinutes: 8, difficulty: 'Easy', tags: ['vegan', 'no-cook', 'vitamin-c'],
    instructions: '1. Blend mango, half the banana, passion-fruit pulp and a splash of water until thick.\n2. Pour into a bowl.\n3. Top with banana slices and chia seeds. Serve immediately.',
    ingredients: [
      { foodSlug: 'mango', grams: 165 }, { foodSlug: 'banana-matoke', grams: 118 },
      { foodSlug: 'passion-fruit', grams: 100 }, { foodSlug: 'chia-seeds', grams: 12 }
    ]
  },
  {
    name: 'Grilled Tilapia with Greens & Sweet Potato', slug: 'tilapia-greens-plate',
    description: 'Lean grilled tilapia served with sukuma wiki and roasted orange sweet potato — a balanced East-African plate.',
    servings: 2, timeMinutes: 25, difficulty: 'Medium', tags: ['high-protein', 'gluten-free'],
    instructions: '1. Season tilapia with lemon, garlic, salt and pepper; grill 4–5 minutes per side.\n2. Sauté kale with a little oil until wilted.\n3. Roast sweet potato wedges at 200°C for 20 minutes.\n4. Plate together and finish with a squeeze of lemon.',
    ingredients: [
      { foodSlug: 'tilapia', grams: 300 }, { foodSlug: 'kale-sukuma', grams: 134 },
      { foodSlug: 'sweet-potato-orange', grams: 260 }, { foodSlug: 'lemon', grams: 20 },
      { foodSlug: 'olive-oil', grams: 7 }
    ]
  },
  {
    name: 'Bean & Sweet Potato Stew', slug: 'bean-sweet-potato-stew',
    description: 'Hearty red kidney beans simmered with sweet potato and tomato. Plant protein, slow carbs and deep flavour in one pot.',
    servings: 4, timeMinutes: 40, difficulty: 'Easy', tags: ['vegan', 'meal-prep', 'high-fiber'],
    instructions: '1. Simmer beans in lightly salted water until tender (or use pre-cooked).\n2. Add sweet-potato cubes and chopped tomato; cook 15 minutes.\n3. Stir in spinach for the final minutes and season well.\n4. Serve over brown rice if you like.',
    ingredients: [
      { foodSlug: 'red-beans-cooked', grams: 532 }, { foodSlug: 'sweet-potato-orange', grams: 390 },
      { foodSlug: 'tomato', grams: 246 }, { foodSlug: 'spinach-amaranth', grams: 180 },
      { foodSlug: 'olive-oil', grams: 14 }
    ]
  }
];
