// Mabi Market — supermarkets, ordering & GPS delivery.
//
// Seed data + helpers for the marketplace module. Stores stock the verified
// Mabi foods (linked by foodId) with a USD price per serving unit. Orders
// are fulfilled by a single store; couriers share live GPS positions that
// customers follow on a map (see TrackOrderPage).

import bcrypt from 'bcryptjs';
import { round2 } from './nutrients.js';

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
    name: 'Matadi Port Market', province: 'Kongo-Central', city: 'Matadi', commune: 'Matadi',
    address: 'Boulevard maritime, Matadi', phone: '+243 812 000 600', hours: '06:00 – 20:00',
    lat: -5.8150, lng: 13.4560, rating: 4.4, deliveryRadiusKm: 20,
    slugs: [...STAPLES, 'plantain', 'mango', 'papaya', 'cassava-cooked', 'tilapia', 'banana-matoke', 'pineapple', 'avocado']
  },
  {
    name: 'Mbuji-Mayi Central', province: 'Kasaï-Oriental', city: 'Mbuji-Mayi', commune: 'Diulu',
    address: 'Avenue Inga, Diulu', phone: '+243 850 000 700', hours: '06:30 – 21:00',
    lat: -6.1440, lng: 23.6050, rating: 4.5, deliveryRadiusKm: 25,
    slugs: [...STAPLES, 'cassava-cooked', 'groundnuts', 'maize-ugali', 'sweet-potato-orange', 'pumpkin', 'mango', 'plantain', 'spinach-amaranth']
  },
  {
    name: 'Kisangani Fresh', province: 'Tshopo', city: 'Kisangani', commune: 'Makiso',
    address: 'Boulevard de la Tshopo, Makiso', phone: '+243 810 000 800', hours: '06:00 – 20:30',
    lat: 0.5150, lng: 25.1910, rating: 4.6, deliveryRadiusKm: 25,
    slugs: [...STAPLES, 'plantain', 'banana-matoke', 'papaya', 'pineapple', 'cassava-cooked', 'tilapia', 'avocado', 'pumpkin-seeds', 'mango']
  }
];

// Demo couriers (PIN 1234 — change them from the admin panel).
export const SEED_COURIERS = [
  { name: 'Jean Mukendi', phone: '+243 810 000 001', vehicle: 'Moto', province: 'Kinshasa', city: 'Kinshasa', lat: -4.3000, lng: 15.3000 },
  { name: 'Amina Furaha', phone: '+243 970 000 002', vehicle: 'Moto', province: 'Nord-Kivu', city: 'Goma', lat: -1.6700, lng: 29.2200 },
  { name: 'Divine Mbuyi', phone: '+243 850 000 003', vehicle: 'Vélo cargo', province: 'Kasaï-Oriental', city: 'Mbuji-Mayi', lat: -6.1400, lng: 23.6000 },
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
  if (!Array.isArray(db.stores) || db.stores.length === 0) {
    const now = new Date().toISOString();
    const bySlug = new Map((db.foods || []).map(f => [f.slug, f]));
    const stores = [];
    const products = [];
    for (const s of SEED_STORES) {
      const store = {
        id: uid(), name: s.name, province: s.province, city: s.city, commune: s.commune || '',
        address: s.address, phone: s.phone, hours: s.hours,
        lat: s.lat, lng: s.lng, rating: s.rating, deliveryRadiusKm: s.deliveryRadiusKm,
        isOpen: true, createdAt: now, updatedAt: now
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
    db.couriers = SEED_COURIERS.map(c => ({
      id: uid(), name: c.name, phone: c.phone, vehicle: c.vehicle,
      province: c.province, city: c.city, lat: c.lat, lng: c.lng,
      pinHash: bcrypt.hashSync('1234', 10),
      available: true, currentOrderId: null, createdAt: now, updatedAt: now
    }));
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
