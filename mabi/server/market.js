// Mabi Market — supermarkets, ordering & GPS delivery.
//
// Seed data + helpers for the marketplace module. Stores stock the verified
// Mabi foods (linked by foodId) with a USD price per serving unit. Orders
// are fulfilled by a single store; couriers share live GPS positions that
// customers follow on a map (see TrackOrderPage).

import bcrypt from 'bcryptjs';
import { round2 } from './nutrients.js';
import { BIG_CITY_NAMES } from './geography.js';

// USD price per serving unit (as defined for each food in seed.js).
export const PRICE_BY_SLUG = {
  'avocado': 1.20, 'kale-sukuma': 0.80, 'spinach-amaranth': 0.70, 'broccoli': 1.50,
  'tomato': 0.40, 'carrot': 0.35, 'sweet-potato-orange': 0.60, 'irish-potato': 0.50,
  'pumpkin': 0.90, 'cucumber': 0.50, 'beetroot': 0.60, 'cauliflower': 1.40,
  'banana-matoke': 0.70, 'plantain': 0.60, 'mango': 0.80, 'papaya': 1.10,
  'passion-fruit': 0.50, 'pineapple': 1.80, 'watermelon': 2.50, 'lemon': 0.30,
  'orange': 0.50, 'tree-tomato': 0.45, 'quinoa-cooked': 1.60, 'brown-rice': 0.90,
  'oats': 0.80, 'sorghum': 0.55, 'millet': 0.55, 'whole-wheat-bread': 1.20,
  'maize-ugali': 0.65, 'red-beans-cooked': 0.75, 'lentils': 0.85, 'chickpeas': 0.85,
  'soybeans-tofu': 1.10, 'groundnuts': 0.70, 'pumpkin-seeds': 1.30, 'almonds': 2.20,
  'greek-yogurt': 1.40, 'egg': 0.40, 'milk': 0.90, 'fresh-cheese': 1.60,
  'chicken-breast': 2.80, 'tilapia': 3.20, 'tuna': 2.40, 'beef-lean': 3.50,
  'olive-oil': 3.00, 'chia-seeds': 1.80, 'green-tea': 1.20, 'honey': 2.60,
  'cassava-cooked': 0.55
};

const STAPLES = [
  'tomato', 'carrot', 'cucumber', 'lemon', 'orange', 'egg', 'milk', 'brown-rice',
  'oats', 'whole-wheat-bread', 'olive-oil', 'honey', 'red-beans-cooked', 'lentils'
];

export const SEED_STORES = [
  {
    name: 'Kin Mart — Gombe', province: 'Kinshasa', city: 'Kinshasa', commune: 'Gombe',
    address: 'Boulevard du 30 Juin, Gombe', phone: '+243 810 000 100', hours: '07:00 – 22:00',
    lat: -4.3241, lng: 15.3134, rating: 4.8, deliveryRadiusKm: 25,
    slugs: [...STAPLES, 'avocado', 'kale-sukuma', 'spinach-amaranth', 'broccoli', 'cauliflower', 'banana-matoke', 'mango', 'pineapple', 'papaya', 'chicken-breast', 'tilapia', 'tuna', 'greek-yogurt', 'fresh-cheese', 'almonds', 'chia-seeds', 'quinoa-cooked', 'green-tea', 'watermelon', 'sweet-potato-orange']
  },
  {
    name: 'Kivu Fresh Market — Goma', province: 'Nord-Kivu', city: 'Goma', commune: 'Goma',
    address: 'Avenue du Lac, Goma', phone: '+243 970 000 200', hours: '06:30 – 21:30',
    lat: -1.6790, lng: 29.2310, rating: 4.7, deliveryRadiusKm: 30,
    slugs: [...STAPLES, 'avocado', 'irish-potato', 'sweet-potato-orange', 'pumpkin', 'beetroot', 'banana-matoke', 'passion-fruit', 'tree-tomato', 'kale-sukuma', 'spinach-amaranth', 'pumpkin-seeds', 'soybeans-tofu', 'chickpeas', 'mango']
  },
  {
    name: 'Kivu Fresh Market — Bukavu', province: 'Sud-Kivu', city: 'Bukavu', commune: 'Ibanda',
    address: 'Avenue Patrice Lumumba, Ibanda', phone: '+243 970 000 300', hours: '06:30 – 21:00',
    lat: -2.5098, lng: 28.8567, rating: 4.6, deliveryRadiusKm: 25,
    slugs: [...STAPLES, 'banana-matoke', 'plantain', 'papaya', 'pineapple', 'avocado', 'sweet-potato-orange', 'passion-fruit', 'pumpkin', 'groundnuts']
  },
  {
    name: 'Katanga Super — Lubumbashi', province: 'Haut-Katanga', city: 'Lubumbashi', commune: 'Lubumbashi',
    address: 'Avenue Kasa-Vubu, Lubumbashi', phone: '+243 990 000 400', hours: '07:00 – 22:00',
    lat: -11.6647, lng: 27.4792, rating: 4.7, deliveryRadiusKm: 35,
    slugs: [...STAPLES, 'maize-ugali', 'sorghum', 'millet', 'cassava-cooked', 'groundnuts', 'kale-sukuma', 'mango', 'pumpkin', 'beef-lean', 'chicken-breast', 'spinach-amaranth', 'sweet-potato-orange']
  },
  {
    name: 'Katanga Super — Kolwezi', province: 'Lualaba', city: 'Kolwezi', commune: 'Kolwezi',
    address: 'Avenue de la République, Kolwezi', phone: '+243 990 000 500', hours: '07:00 – 21:30',
    lat: -10.7140, lng: 25.4740, rating: 4.5, deliveryRadiusKm: 30,
    slugs: [...STAPLES, 'maize-ugali', 'cassava-cooked', 'groundnuts', 'sorghum', 'millet', 'kale-sukuma', 'sweet-potato-orange', 'mango']
  },
  {
    name: 'Katanga Super — Likasi', province: 'Haut-Katanga', city: 'Likasi', commune: 'Likasi',
    address: 'Avenue du 30 Juin, Likasi', phone: '+243 990 000 600', hours: '07:00 – 21:00',
    lat: -10.9811, lng: 26.7332, rating: 4.5, deliveryRadiusKm: 25,
    slugs: [...STAPLES, 'maize-ugali', 'cassava-cooked', 'groundnuts', 'sorghum', 'millet', 'kale-sukuma', 'sweet-potato-orange', 'mango', 'pumpkin-seeds']
  },
  {
    name: 'Bunia Fresh Market', province: 'Ituri', city: 'Bunia', commune: 'Bunia',
    address: 'Boulevard du Lac, Bunia', phone: '+243 850 000 700', hours: '06:30 – 21:00',
    lat: 1.5667, lng: 30.2500, rating: 4.6, deliveryRadiusKm: 25,
    slugs: [...STAPLES, 'plantain', 'banana-matoke', 'papaya', 'pineapple', 'cassava-cooked', 'tilapia', 'avocado', 'pumpkin-seeds', 'mango']
  },
  {
    name: 'Kivu Fresh Market — Beni', province: 'Nord-Kivu', city: 'Beni', commune: 'Beni',
    address: 'Grande Avenue, Beni', phone: '+243 970 000 800', hours: '06:30 – 21:00',
    lat: 0.4953, lng: 29.4675, rating: 4.6, deliveryRadiusKm: 25,
    slugs: [...STAPLES, 'avocado', 'banana-matoke', 'irish-potato', 'sweet-potato-orange', 'pumpkin', 'passion-fruit', 'tree-tomato', 'red-beans-cooked', 'soybeans-tofu', 'kale-sukuma']
  }
];

// Demo couriers (PIN 1234 — change them from the admin panel).
export const SEED_COURIERS = [
  { name: 'Jean Mukendi', phone: '+243 810 000 001', vehicle: 'Moto', province: 'Kinshasa', city: 'Kinshasa', lat: -4.3000, lng: 15.3000 },
  { name: 'Amina Furaha', phone: '+243 970 000 002', vehicle: 'Moto', province: 'Nord-Kivu', city: 'Goma', lat: -1.6700, lng: 29.2200 },
  { name: 'Divine Mbuyi', phone: '+243 850 000 003', vehicle: 'Vélo cargo', province: 'Ituri', city: 'Bunia', lat: 1.5667, lng: 30.2500 },
  { name: 'Patrick Ilunga', phone: '+243 990 000 004', vehicle: 'Tricycle', province: 'Haut-Katanga', city: 'Lubumbashi', lat: -11.6600, lng: 27.4700 }
];

export const ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'picked_up', 'on_the_way', 'delivered', 'cancelled'];
export const PAYMENT_METHODS = ['Mobile Money (M-Pesa)', 'Orange Money', 'Airtel Money', 'Cash on delivery'];

function pseudoStock(seedStr) {
  let h = 0;
  for (const ch of seedStr) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return 15 + (h % 110);
}

/** Fill empty market collections (stores / products / couriers) with seeds. */
export function seedMarketInto(db, uid) {
  const needsReseed = !Array.isArray(db.stores) || db.stores.length === 0 ||
    db.stores.some(s2 => !BIG_CITY_NAMES.includes(s2.city));
  if (needsReseed) {
    const now = new Date().toISOString();
    const bySlug = new Map((db.foods || []).map(f => [f.slug, f]));
    const stores = [];
    const products = [];
    for (const s of SEED_STORES) {
      const store = {
        id: uid(), name: s.name, province: s.province, city: s.city, commune: s.commune || '',
        address: s.address, phone: s.phone, hours: s.hours,
        lat: s.lat, lng: s.lng, rating: s.rating, deliveryRadiusKm: s.deliveryRadiusKm,
        isOpen: true, ownerId: null, createdAt: now, updatedAt: now
      };
      stores.push(store);
      for (const slug of s.slugs) {
        const food = bySlug.get(slug);
        if (!food) continue;
        products.push({
          id: uid(), storeId: store.id, foodId: food.id, slug: food.slug,
          name: food.name, category: food.category,
          servingName: food.servingName, servingGrams: food.servingGrams,
          price: PRICE_BY_SLUG[slug] || 1.0, currency: 'USD',
          stock: pseudoStock(store.id + slug), isOrganic: !!food.isOrganic,
          createdAt: now, updatedAt: now
        });
      }
    }
    db.stores = stores;
    db.storeProducts = products;
    // Preserve existing couriers (same phone = same person, keeps order links)
    const oldByPhone = new Map((db.couriers || []).map(c => [String(c.phone).replace(/\D/g, ''), c]));
    db.couriers = SEED_COURIERS.map(c => {
      const old = oldByPhone.get(String(c.phone).replace(/\D/g, ''));
      if (old) return { ...old, name: c.name, vehicle: c.vehicle, province: c.province, city: c.city };
      return {
        id: uid(), name: c.name, phone: c.phone, vehicle: c.vehicle,
        province: c.province, city: c.city, lat: c.lat, lng: c.lng,
        pinHash: bcrypt.hashSync('1234', 10),
        available: true, currentOrderId: null, createdAt: now, updatedAt: now
      };
    });
    if (!Array.isArray(db.orders)) db.orders = [];
    return true;
  }
  return false;
}

export function haversineKm(a, b) {
  if (!a || !b || ![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) return null;
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const la1 = a.lat * Math.PI / 180;
  const la2 = b.lat * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return round2(2 * R * Math.asin(Math.sqrt(h)));
}

/** Delivery fee (USD): free from $60, else base + per-km; flat rate without GPS coords. */
export function deliveryFeeFor(distanceKm, subtotal) {
  if (subtotal >= 60) return 0;
  if (distanceKm == null || !Number.isFinite(distanceKm)) return 3.5;
  return Math.min(25, Math.max(2, round2(1.5 + distanceKm * 0.6)));
}

export function etaMinutesFor(distanceKm) {
  if (distanceKm == null || !Number.isFinite(distanceKm)) return null;
  return Math.max(5, Math.round((distanceKm / 25) * 60)); // ~25 km/h in town
}

export function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

export function phonesMatch(a, b) {
  const na = normalizePhone(a);
  const nb = normalizePhone(b);
  if (!na || !nb) return false;
  return na === nb || na.endsWith(nb.slice(-9)) || nb.endsWith(na.slice(-9));
}


// Demo seed (only when MABI_DEMO_SEED=1, e.g. the live preview): creates a
// demo admin, a demo buyer and one live on-the-way delivery so the full
// seller -> buyer -> biker -> GPS tracking loop can be tried immediately.
// Production deployments should NOT set MABI_DEMO_SEED.
export function seedDemoData(db, uid) {
  if (!db.users || db.users.length > 0) return false;
  if (!db.stores?.length || !db.couriers?.length || !db.storeProducts?.length) return false;
  const r5 = n => Math.round(n * 1e5) / 1e5;
  const now = Date.now();
  const iso = t => new Date(t).toISOString();
  const admin = {
    id: uid(), name: 'Mabi Admin', email: 'admin@mabi.test',
    passwordHash: bcrypt.hashSync('admin12345', 10),
    role: 'admin', plan: 'free', isActive: true,
    profile: { weightKg: 72, heightCm: 176, age: 32, gender: 'male', activityLevel: 'moderate' },
    location: null, createdAt: iso(now - 86400000)
  };
  const owner = {
    id: uid(), name: 'Demo Shop Owner', email: 'owner@mabi.test',
    passwordHash: bcrypt.hashSync('owner12345', 10),
    role: 'owner', plan: 'free', isActive: true,
    profile: { weightKg: 70, heightCm: 172, age: 35, gender: 'male', activityLevel: 'moderate' },
    location: { provinceId: 'prov-1', province: 'Kinshasa', cityId: 'city-kinshasa', city: 'Kinshasa', communeId: '', commune: 'Gombe' },
    createdAt: iso(now - 129600000)
  };
  const buyer = {
    id: uid(), name: 'Demo Buyer', email: 'buyer@mabi.test',
    passwordHash: bcrypt.hashSync('buyer12345', 10),
    role: 'user', plan: 'free', isActive: true,
    profile: { weightKg: 65, heightCm: 168, age: 28, gender: 'female', activityLevel: 'light' },
    location: { provinceId: 'prov-1', province: 'Kinshasa', cityId: 'city-kinshasa', city: 'Kinshasa', communeId: '', commune: 'Gombe' },
    createdAt: iso(now - 43200000)
  };
  db.users.push(admin, buyer, owner);

  const store = db.stores.find(s2 => s2.name.includes('Kin Mart')) || db.stores[0];
  store.ownerId = owner.id;
  store.updatedAt = iso(now);
  const prods = db.storeProducts.filter(pr => pr.storeId === store.id);
  const items = [];
  const addItem = (slug, qty) => {
    const pr = prods.find(x => x.slug === slug);
    if (pr) items.push({ productId: pr.id, foodId: pr.foodId, name: pr.name, qty, unitPrice: pr.price, lineTotal: round2(pr.price * qty) });
  };
  addItem('egg', 6);
  addItem('avocado', 2);
  addItem('milk', 1);
  addItem('tomato', 4);
  const subtotal = round2(items.reduce((sum, i) => sum + i.lineTotal, 0));

  const customer = {
    name: 'Demo Buyer', phone: '+243 810 100 200', address: '12, avenue de la Nation',
    province: 'Kinshasa', city: 'Kinshasa', commune: 'Gombe', lat: -4.29, lng: 15.27
  };
  const distanceKm = haversineKm({ lat: store.lat, lng: store.lng }, { lat: customer.lat, lng: customer.lng });
  const deliveryFee = deliveryFeeFor(distanceKm, subtotal);
  const courier = db.couriers.find(c => String(c.phone).includes('810 000 001')) || db.couriers[0];
  const at = mins => iso(now - mins * 60000);
  const id = uid();
  const order = {
    id, code: `MAB-${id.slice(0, 6).toUpperCase()}`, userId: buyer.id,
    storeId: store.id, storeName: store.name, storeCity: store.city,
    storeLat: store.lat, storeLng: store.lng,
    customer, items, subtotal, deliveryFee,
    total: round2(subtotal + deliveryFee),
    distanceKm, etaMinutes: etaMinutesFor(distanceKm),
    paymentMethod: 'Mobile Money (M-Pesa)', paymentStatus: 'pending',
    status: 'on_the_way', courierId: courier.id, courierName: courier.name,
    note: 'Demo order — follow the biker live on the tracking page!',
    delivery: {
      lat: r5(store.lat + (customer.lat - store.lat) * 0.35),
      lng: r5(store.lng + (customer.lng - store.lng) * 0.35),
      updatedAt: at(1)
    },
    timeline: [
      { status: 'pending', at: at(18), note: '' },
      { status: 'confirmed', at: at(15), note: '' },
      { status: 'preparing', at: at(11), note: '' },
      { status: 'picked_up', at: at(6), note: `By ${courier.name}` },
      { status: 'on_the_way', at: at(5), note: `By ${courier.name}` }
    ],
    createdAt: at(18), updatedAt: at(1)
  };
  courier.currentOrderId = order.id;
  courier.lat = order.delivery.lat;
  courier.lng = order.delivery.lng;
  courier.updatedAt = at(1);
  if (!Array.isArray(db.orders)) db.orders = [];
  db.orders.push(order);
  return true;
}
