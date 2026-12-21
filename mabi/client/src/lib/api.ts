// Mabi API client. All data flows through the real backend (/api/v1-style JSON API).

export const TOKEN_KEY = 'mabi_token';

export type Nutrients = Record<string, number>;

export interface Food {
  id: string;
  slug: string;
  name: string;
  category: string;
  servingName: string;
  servingGrams: number;
  barcode?: string | null;
  isOrganic: boolean;
  verified: boolean;
  ownerId?: string | null;
  tags: string[];
  regions?: string[];
  description?: string;
  nutrients: Nutrients;
  isFavorite?: boolean;
}

export interface Store {
  id: string; name: string; province: string; city: string; commune?: string;
  address: string; phone: string; hours: string;
  lat: number | null; lng: number | null; rating: number;
  deliveryRadiusKm: number; isOpen: boolean; productCount?: number;
  ownerId?: string | null; ownerName?: string | null; ownerEmail?: string | null;
  openOrderCount?: number; pendingCount?: number;
}

export interface StoreProduct {
  id: string; storeId: string; foodId: string | null; slug?: string | null;
  name: string; category: string; servingName: string; servingGrams: number;
  price: number; currency: string; stock: number; isOrganic: boolean;
}

export interface OrderItem {
  productId: string; foodId: string | null; name: string;
  qty: number; unitPrice: number; lineTotal: number;
}

export interface MarketOrder {
  id: string; code: string; status: string;
  storeId?: string; storeName?: string; storeCity?: string;
  storeLat?: number | null; storeLng?: number | null;
  store?: { name: string; city: string; lat: number | null; lng: number | null };
  customer: {
    name: string; phone?: string; address?: string;
    province: string; city: string; commune: string;
    lat: number | null; lng: number | null;
  };
  items: OrderItem[]; subtotal: number; deliveryFee: number; total: number;
  distanceKm: number | null; etaMinutes: number | null;
  paymentMethod: string; paymentStatus: string;
  courierId?: string | null; courierName?: string | null;
  courier?: { name: string; vehicle: string; lat: number | null; lng: number | null; updatedAt: string | null } | null;
  delivery?: { lat: number | null; lng: number | null; updatedAt: string | null };
  timeline: { status: string; at: string; note?: string }[];
  createdAt: string; updatedAt: string; userId?: string | null;
}

export interface Courier {
  id: string; name: string; phone: string; vehicle: string;
  province: string; city: string;
  lat: number | null; lng: number | null;
  available: boolean; currentOrderId: string | null; currentParcelId?: string | null;
  sameCity?: boolean; sameProvince?: boolean; busy?: boolean;
  busyKind?: 'order' | 'parcel' | null; busyCode?: string | null;
}

export interface OwnerFoodOption {
  id: string; slug: string; name: string; category: string;
  servingName: string; servingGrams: number; isOrganic: boolean;
}

export interface OwnerFinance {
  period: { days: number; from: string; to: string };
  settings: { commissionPct: number; courierFeeSharePct: number; lowStockThreshold: number; updatedAt?: string | null };
  kpis: {
    revenue: number; subtotal: number; deliveryFees: number;
    ordersDelivered: number; ordersPlaced: number; avgBasket: number;
    commissionEst: number; courierPayoutsEst: number;
    pendingValue: number; pendingCount: number; unassignedPending: number;
    cancelledCount: number; cancelledValue: number;
  };
  series: { date: string; revenue: number; orders: number; placed: number; fees: number }[];
  byPayment: { method: string; revenue: number; orders: number }[];
  courierPayouts: { courierId: string; name: string; phone: string; city: string; vehicle: string; deliveries: number; feesCollected: number; revenue: number; payoutEst: number }[];
  lowStock: { threshold: number; count: number; items: { productId: string; name: string; storeName: string; city: string; stock: number; price: number }[] };
  alerts: {
    pendingOld: { code: string; status: string; city?: string; customer?: string; phone?: string; total: number; ageHours: number }[];
    stuck: { code: string; status: string; city?: string; courierName?: string; total: number; ageHours: number }[];
    pendingOldCount: number; stuckCount: number;
  };
}

export interface OwnerDashboard {
  role: string;
  isAdmin: boolean;
  stores: Store[];
  store: Store | null;
  products: StoreProduct[];
  orders: MarketOrder[];
  couriers: Courier[];
  foods: OwnerFoodOption[];
  summary: OwnerFinance['kpis'] & {
    productCount: number; inventoryValue: number; lowStockCount: number;
    orderCounts: Record<string, number>;
  };
  finance: OwnerFinance;
}

export interface Recipe {
  id: string;
  slug: string;
  name: string;
  description: string;
  instructions: string;
  servings: number;
  timeMinutes: number;
  difficulty: string;
  tags: string[];
  ownerId?: string | null;
  totalGrams?: number;
  nutrientsTotal: Nutrients;
  nutrientsPerServing: Nutrients;
  ingredients: { foodId: string; foodSlug?: string; foodName: string; grams: number }[];
}

export interface UserProfile {
  id?: string;
  name: string;
  email: string;
  role: string;
  plan?: string;
  isActive?: boolean;
  profile?: {
    sex?: string; age?: number; heightCm?: number; weightKg?: number;
    activity?: string; goal?: string; targetWeightKg?: number | null;
  };
  targets?: { calories: number; protein: number; carbs: number; fat: number; fiber: number; waterMl: number };
  dietaryPreferences?: string[];
  location?: {
    provinceId: string | null; province: string | null;
    cityId: string | null; city: string | null;
    communeId: string | null; commune: string | null;
  } | null;
  createdAt?: string;
}

const getToken = () => localStorage.getItem(TOKEN_KEY);

async function request(path: string, options: RequestInit = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...((options.headers as Record<string, string>) || {}) };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Server unavailable (HTTP ${res.status}). Please try again in a moment.`);
  }
  const data = await res.json();
  if (!res.ok || data.success === false) {
    throw new Error(data.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

const body = (data: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(data) });

export const COURIER_TOKEN_KEY = 'mabi_courier_token';

// Courier endpoints use their own token (phone + PIN login), never the user JWT.
async function courierRequest(path: string, options: RequestInit = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...((options.headers as Record<string, string>) || {}) };
  const token = localStorage.getItem(COURIER_TOKEN_KEY);
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Server unavailable (HTTP ${res.status}). Please try again in a moment.`);
  }
  const data = await res.json();
  if (res.status === 401) localStorage.removeItem(COURIER_TOKEN_KEY);
  if (!res.ok || data.success === false) {
    throw new Error(data.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

export interface ParcelPoint {
  label?: string;
  lat: number;
  lng: number;
}

export interface ParcelTimelineEntry {
  status: string;
  at: string;
  note?: string;
}

export interface ParcelDelivery {
  id: string;
  code: string;
  status: string;
  senderName: string;
  senderPhone: string;
  recipientName: string;
  recipientPhone: string;
  pickup: ParcelPoint;
  dropoff: ParcelPoint;
  description?: string;
  weightKg?: number;
  declaredValue?: number;
  distanceKm: number;
  fee: number;
  paymentMethod: string;
  paymentStatus: string;
  courierId?: string | null;
  courierName?: string;
  pickupCode?: string;
  dropoffCode?: string;
  distToPickupKm?: number | null;
  createdAt: string;
  updatedAt: string;
  timeline?: ParcelTimelineEntry[];
}

export interface OfflineCityPack {
  slug: string; name: string; center: [number, number];
  bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  tiles: number; sizeBytes: number;
}

export interface OfflineMapsManifest {
  success?: boolean;
  zooms: number[];
  bundled: boolean;
  generatedAt: string | null;
  source?: string;
  cities: OfflineCityPack[];
}

export const api = {
  health: () => request('/api/health'),
  meta: () => request('/api/meta'),
  offlineMaps: () => request('/api/offline-maps'),
  parcels: {
    create: (data: Record<string, unknown>) => request('/api/deliveries', body(data)),
    track: (code: string, phone: string) =>
      request(`/api/deliveries/track?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`),
    cancel: (id: string, phone: string) =>
      request(`/api/deliveries/${encodeURIComponent(id)}/cancel`, body({ phone }))
  },

  auth: {
    register: (data: Record<string, unknown>) => request('/api/auth/register', body(data)),
    login: (data: Record<string, unknown>) => request('/api/auth/login', body(data)),
    guest: (data: Record<string, unknown> = {}) => request('/api/auth/guest', body(data)),
    me: () => request('/api/auth/me'),
    updateProfile: (data: Record<string, unknown>) =>
      request('/api/auth/profile', { method: 'PUT', body: JSON.stringify(data) }),
    deleteAccount: () => request('/api/auth/me', { method: 'DELETE' }),
    setupStatus: () => request('/api/auth/setup-status'),
    setupAdmin: (data: Record<string, unknown>) => request('/api/auth/setup-admin', body(data))
  },

  goals: {
    calculate: (data: Record<string, unknown>) => request('/api/goals/calculate', body(data))
  },

  foods: {
    list: (params: Record<string, string> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/foods${qs ? `?${qs}` : ''}`);
    },
    get: (id: string) => request(`/api/foods/${encodeURIComponent(id)}`),
    byBarcode: (code: string) => request(`/api/foods/barcode/${encodeURIComponent(code.trim())}`),
    create: (data: Record<string, unknown>) => request('/api/foods', body(data)),
    update: (id: string, data: Record<string, unknown>) =>
      request(`/api/foods/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: string) => request(`/api/foods/${id}`, { method: 'DELETE' })
  },

  favorites: {
    list: () => request('/api/favorites'),
    toggle: (foodId: string) => request('/api/favorites/toggle', body({ foodId }))
  },

  diary: {
    day: (date: string) => request(`/api/diary?date=${date}`),
    add: (data: Record<string, unknown>) => request('/api/diary', body(data)),
    update: (id: string, data: Record<string, unknown>) =>
      request(`/api/diary/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: string) => request(`/api/diary/${id}`, { method: 'DELETE' }),
    copyFrom: (data: Record<string, unknown>) => request('/api/diary/copy-from', body(data)),
    note: (data: Record<string, unknown>) =>
      request('/api/diary/note', { method: 'PUT', body: JSON.stringify(data) }),
    recent: () => request('/api/diary/recent')
  },

  water: {
    day: (date: string) => request(`/api/water?date=${date}`),
    add: (data: Record<string, unknown>) => request('/api/water', body(data)),
    remove: (id: string) => request(`/api/water/${id}`, { method: 'DELETE' })
  },

  weight: {
    list: () => request('/api/weight'),
    add: (data: Record<string, unknown>) => request('/api/weight', body(data)),
    update: (id: string, data: Record<string, unknown>) =>
      request(`/api/weight/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: string) => request(`/api/weight/${id}`, { method: 'DELETE' })
  },

  exercise: {
    catalog: () => request('/api/exercises'),
    day: (date: string) => request(`/api/exercise-logs?date=${date}`),
    add: (data: Record<string, unknown>) => request('/api/exercise-logs', body(data)),
    remove: (id: string) => request(`/api/exercise-logs/${id}`, { method: 'DELETE' })
  },

  recipes: {
    list: (params: Record<string, string> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/recipes${qs ? `?${qs}` : ''}`);
    },
    get: (id: string) => request(`/api/recipes/${encodeURIComponent(id)}`),
    create: (data: Record<string, unknown>) => request('/api/recipes', body(data)),
    update: (id: string, data: Record<string, unknown>) =>
      request(`/api/recipes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: string) => request(`/api/recipes/${id}`, { method: 'DELETE' }),
    logToDiary: (id: string, data: Record<string, unknown>) =>
      request('/api/diary', body({ recipeId: id, ...data }))
  },

  planner: {
    week: (week: string) => request(`/api/planner?week=${week}`),
    set: (data: Record<string, unknown>) =>
      request('/api/planner', { method: 'PUT', body: JSON.stringify(data) }),
    clear: (date: string, meal: string) =>
      request(`/api/planner?date=${date}&meal=${meal}`, { method: 'DELETE' }),
    grocery: (week: string) => request(`/api/planner/grocery?week=${week}`)
  },

  stats: {
    summary: (days = 14) => request(`/api/stats/summary?days=${days}`)
  },

  subscription: {
    me: () => request('/api/subscription/me'),
    checkout: (data: Record<string, unknown>) => request('/api/subscription/checkout', body(data))
  },

  exportData: () => request('/api/export'),

  market: {
    stores: (params: Record<string, string> = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/market/stores${qs ? `?${qs}` : ''}`);
    },
    store: (id: string) => request(`/api/market/stores/${encodeURIComponent(id)}`),
    createOrder: (data: Record<string, unknown>) => request('/api/market/orders', body(data)),
    mine: () => request('/api/market/orders/mine'),
    track: (code: string, phone: string) =>
      request(`/api/market/orders/track?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`),
    cancelOrder: (id: string) => request(`/api/market/orders/${encodeURIComponent(id)}/cancel`, body({})),
    courierLogin: (data: Record<string, unknown>) => request('/api/market/courier/login', body(data)),
    courierOrders: () => courierRequest('/api/courier/orders'),
    courierSetStatus: (id: string, status: string) =>
      courierRequest(`/api/courier/orders/${encodeURIComponent(id)}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
    courierLocation: (lat: number, lng: number) =>
      courierRequest('/api/courier/location', { method: 'POST', body: JSON.stringify({ lat, lng }) }),
    courierSimulate: (id: string) =>
      courierRequest(`/api/courier/orders/${encodeURIComponent(id)}/simulate`, { method: 'POST', body: JSON.stringify({}) }),
    courierStopSimulate: (id: string) =>
      courierRequest(`/api/courier/orders/${encodeURIComponent(id)}/simulate/stop`, { method: 'POST', body: JSON.stringify({}) }),
    courierParcels: () => courierRequest('/api/courier/parcels'),
    courierParcelAccept: (id: string) =>
      courierRequest(`/api/courier/parcels/${encodeURIComponent(id)}/accept`, { method: 'POST', body: JSON.stringify({}) }),
    courierParcelStatus: (id: string, status: string, code?: string) =>
      courierRequest(`/api/courier/parcels/${encodeURIComponent(id)}/status`, { method: 'POST', body: JSON.stringify({ status, code }) }),
    courierParcelSimulate: (id: string) =>
      courierRequest(`/api/courier/parcels/${encodeURIComponent(id)}/simulate`, { method: 'POST', body: JSON.stringify({}) }),
    courierParcelStopSimulate: (id: string) =>
      courierRequest(`/api/courier/parcels/${encodeURIComponent(id)}/simulate/stop`, { method: 'POST', body: JSON.stringify({}) }),
    adminMonitoring: () => request('/api/admin/monitoring'),
    adminOrders: () => request('/api/admin/market/orders'),
    adminUpdateOrder: (id: string, data: Record<string, unknown>) =>
      request(`/api/admin/market/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }),
    adminCouriers: () => request('/api/admin/market/couriers'),
    adminCreateCourier: (data: Record<string, unknown>) => request('/api/admin/market/couriers', body(data)),
    adminUpdateCourier: (id: string, data: Record<string, unknown>) =>
      request(`/api/admin/market/couriers/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
    adminDeleteCourier: (id: string) => request(`/api/admin/market/couriers/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    adminCreateStore: (data: Record<string, unknown>) => request('/api/admin/market/stores', body(data)),
    adminUpdateStore: (id: string, data: Record<string, unknown>) =>
      request(`/api/admin/market/stores/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
    adminDeleteStore: (id: string) => request(`/api/admin/market/stores/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    adminCreateProduct: (data: Record<string, unknown>) => request('/api/admin/market/products', body(data)),
    adminUpdateProduct: (id: string, data: Record<string, unknown>) =>
      request(`/api/admin/market/products/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
    adminDeleteProduct: (id: string) => request(`/api/admin/market/products/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },

  owner: {
    activate: () => request('/api/owner/activate', body({})),
    dashboard: (storeId?: string, days = 30) => {
      const params = new URLSearchParams({ days: String(days) });
      if (storeId) params.set('storeId', storeId);
      return request(`/api/owner/dashboard?${params.toString()}`);
    },
    stores: () => request('/api/owner/stores'),
    createStore: (data: Record<string, unknown>) => request('/api/owner/stores', body(data)),
    updateStore: (id: string, data: Record<string, unknown>) =>
      request(`/api/owner/stores/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
    orders: (storeId?: string, status?: string) => {
      const params = new URLSearchParams();
      if (storeId) params.set('storeId', storeId);
      if (status) params.set('status', status);
      const qs = params.toString();
      return request(`/api/owner/orders${qs ? `?${qs}` : ''}`);
    },
    updateOrder: (id: string, data: Record<string, unknown>) =>
      request(`/api/owner/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }),
    products: (storeId?: string) => request(`/api/owner/products${storeId ? `?storeId=${encodeURIComponent(storeId)}` : ''}`),
    createProduct: (data: Record<string, unknown>) => request('/api/owner/products', body(data)),
    updateProduct: (id: string, data: Record<string, unknown>) =>
      request(`/api/owner/products/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteProduct: (id: string) => request(`/api/owner/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    couriers: (storeId?: string) => request(`/api/owner/couriers${storeId ? `?storeId=${encodeURIComponent(storeId)}` : ''}`),
    finance: (storeId?: string, days = 30) => {
      const params = new URLSearchParams({ days: String(days) });
      if (storeId) params.set('storeId', storeId);
      return request(`/api/owner/finance?${params.toString()}`);
    }
  },

  geography: {
    provinces: () => request('/api/geography/provinces'),
    cities: (provinceId: string) => request(`/api/geography/cities?provinceId=${encodeURIComponent(provinceId)}`),
    communes: (cityId: string) => request(`/api/geography/communes?cityId=${encodeURIComponent(cityId)}`),
    search: (q: string) => request(`/api/geography/search?q=${encodeURIComponent(q)}`)
  },

  admin: {
    stats: () => request('/api/admin/stats'),
    users: () => request('/api/admin/users'),
    updateUser: (id: string, data: Record<string, unknown>) =>
      request(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    subscriptions: () => request('/api/admin/subscriptions'),
    updateSubscription: (id: string, data: Record<string, unknown>) =>
      request(`/api/admin/subscriptions/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    finance: (days: number) => request(`/api/admin/finance?days=${days}`),
    updateFinanceSettings: (data: Record<string, unknown>) =>
      request('/api/admin/finance/settings', { method: 'PUT', body: JSON.stringify(data) })
  }
};

// ---- shared helpers -------------------------------------------------------

export const NUTRIENT_META: Record<string, { label: string; unit: string }> = {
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

export const NUTRIENT_KEYS = Object.keys(NUTRIENT_META);

export function scaleNutrients(per100: Nutrients, grams: number): Nutrients {
  const out: Nutrients = {};
  for (const k of NUTRIENT_KEYS) out[k] = Math.round(((per100?.[k] || 0) * grams) / 100 * 100) / 100;
  return out;
}

export function fmt(n: number | undefined | null, digits = 0): string {
  const v = Number(n) || 0;
  return v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function shiftDate(dateStr: string, deltaDays: number): string {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function mondayOf(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00Z');
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

export function prettyDate(dateStr: string, locale?: string): string {
  let loc = locale;
  if (!loc) {
    try {
      const saved = localStorage.getItem('mabi_lang');
      loc = saved === 'en' ? 'en-GB' : saved === 'fr' ? 'fr-FR' : (navigator.language?.toLowerCase().startsWith('fr') ? 'fr-FR' : 'en-GB');
    } catch { loc = 'fr-FR'; }
  }
  return new Date(dateStr + 'T12:00:00').toLocaleDateString(loc, {
    weekday: 'short', day: 'numeric', month: 'short'
  });
}

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
export const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks'
};
