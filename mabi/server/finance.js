// Finance & management follow-up for the admin system page.
// Everything is computed live from the orders/stores/couriers/products
// collections — no cached aggregates that could drift. Revenue is recognised
// on delivered orders (day of delivery); courier payouts and the platform
// commission are estimates driven by the editable settings record
// (db.settings, id 'main', synced to Supabase when configured).

import { round2 } from './nutrients.js';
import { haversineKm } from './market.js';
import { CITY_BOXES } from './offlineMaps.js';

export function defaultFinanceSettings() {
  return {
    id: 'main',
    commissionPct: 10, // platform commission, % of the items subtotal
    courierFeeSharePct: 80, // courier share of the delivery fee, %
    lowStockThreshold: 5,
    updatedAt: new Date().toISOString()
  };
}

/** Guarantee the singleton settings record exists; returns it. */
export function ensureFinanceSettings(db) {
  if (!Array.isArray(db.settings)) db.settings = [];
  let s = db.settings.find(x => x.id === 'main');
  if (!s) {
    s = defaultFinanceSettings();
    db.settings = [s, ...db.settings.filter(x => x.id !== 'main')];
  }
  return s;
}

export function financeSettingsView(s) {
  const src = s || defaultFinanceSettings();
  return {
    commissionPct: Number(src.commissionPct ?? 10),
    courierFeeSharePct: Number(src.courierFeeSharePct ?? 80),
    lowStockThreshold: Number(src.lowStockThreshold ?? 5),
    updatedAt: src.updatedAt || null
  };
}

function dayStr(d) { return new Date(d).toISOString().slice(0, 10); }

export function deliveredAtOf(order) {
  if (!order) return null;
  if (order.deliveredAt) return order.deliveredAt;
  const entry = (order.timeline || []).find(t => t.status === 'delivered');
  if (entry && entry.at) return entry.at;
  return order.status === 'delivered' ? (order.updatedAt || order.createdAt || null) : null;
}

function cancelledAtOf(order) {
  if (!order || order.status !== 'cancelled') return null;
  const entry = (order.timeline || []).find(t => t.status === 'cancelled');
  if (entry && entry.at) return entry.at;
  return order.updatedAt || order.createdAt || null;
}

function subtotalOf(o) {
  if (o.subtotal != null && Number.isFinite(Number(o.subtotal))) return Number(o.subtotal);
  return round2((Number(o.total) || 0) - (Number(o.deliveryFee) || 0));
}

function startOfPeriod(days, now) {
  const d = new Date(now);
  d.setDate(d.getDate() - (days - 1));
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Delivered orders inside the last `days` days (revenue basis). */
export function deliveredOrders(db, days = 30, now = new Date()) {
  const from = startOfPeriod(days, now);
  const fromStr = dayStr(from);
  const list = [];
  for (const o of db.orders || []) {
    if (o.status !== 'delivered') continue;
    const at = deliveredAtOf(o);
    if (!at) continue;
    if (dayStr(at) >= fromStr) list.push(o);
  }
  list.sort((a, b) => String(deliveredAtOf(a)).localeCompare(String(deliveredAtOf(b))));
  return { list, from, fromStr };
}

/** Delivered A→B parcels inside the period (their fee is revenue). */
export function deliveredParcels(db, days = 30, now = new Date()) {
  const fromStr = dayStr(startOfPeriod(days, now));
  const list = [];
  for (const p of db.deliveries || []) {
    if (p.status !== 'delivered') continue;
    const at = p.deliveredAt || deliveredAtOf(p);
    if (!at) continue;
    if (dayStr(at) >= fromStr) list.push(p);
  }
  list.sort((a, b) => String(deliveredAtOf(a)).localeCompare(String(deliveredAtOf(b))));
  return list;
}

function nearestCityName(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '—';
  let best = null, bestD = Infinity;
  for (const c of CITY_BOXES) {
    const d = haversineKm({ lat, lng }, { lat: c.center[0], lng: c.center[1] });
    if (d != null && d < bestD) { bestD = d; best = c.name; }
  }
  return bestD <= 60 ? best : '—';
}

export function computeFinance(db, days = 30, now = new Date()) {
  const settings = financeSettingsView(ensureFinanceSettings(db));
  const from = startOfPeriod(days, now);
  const fromStr = dayStr(from);
  const toStr = dayStr(now);

  // Day buckets for the chart series.
  const series = [];
  const byDay = new Map();
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    const cell = { date: dayStr(d), revenue: 0, orders: 0, placed: 0, fees: 0, parcels: 0 };
    byDay.set(cell.date, cell);
    series.push(cell);
  }

  const storesById = new Map((db.stores || []).map(s => [s.id, s]));
  const couriersById = new Map((db.couriers || []).map(c => [c.id, c]));

  let ordersPlaced = 0;
  let cancelledCount = 0;
  let cancelledValue = 0;
  for (const o of db.orders || []) {
    const createdDay = o.createdAt ? dayStr(o.createdAt) : null;
    if (createdDay && byDay.has(createdDay) && o.status !== 'cancelled') {
      byDay.get(createdDay).placed++;
      ordersPlaced++;
    }
    if (o.status === 'cancelled') {
      const at = cancelledAtOf(o);
      if (at && dayStr(at) >= fromStr) {
        cancelledCount++;
        cancelledValue += Number(o.total) || 0;
      }
    }
  }

  const { list: delivered } = deliveredOrders(db, days, now);
  const parcels = deliveredParcels(db, days, now);
  let revenue = 0, fees = 0, subtotal = 0;
  let parcelsRevenue = 0;
  const payMap = new Map();
  const storeMap = new Map();
  const cityMap = new Map();
  const courierMap = new Map();

  const bump = (map, key, make) => {
    let v = map.get(key);
    if (!v) { v = make(); map.set(key, v); }
    return v;
  };

  for (const o of delivered) {
    const total = Number(o.total) || 0;
    const fee = Number(o.deliveryFee) || 0;
    const sub = subtotalOf(o);
    revenue += total;
    fees += fee;
    subtotal += sub;

    const d = dayStr(deliveredAtOf(o));
    const cell = byDay.get(d);
    if (cell) { cell.revenue += total; cell.orders++; cell.fees += fee; }

    const method = o.paymentMethod || 'Cash on delivery';
    const pm = bump(payMap, method, () => ({ method, revenue: 0, orders: 0 }));
    pm.revenue += total; pm.orders++;

    const store = storesById.get(o.storeId);
    const storeName = store?.name || o.storeName || '—';
    const city = store?.city || o.storeCity || o.customer?.city || '—';
    const st = bump(storeMap, o.storeId || storeName, () => ({ storeId: o.storeId || null, storeName, city, revenue: 0, orders: 0, items: 0 }));
    st.revenue += total; st.orders++;
    st.items += (o.items || []).reduce((s2, it) => s2 + (Number(it.qty) || 0), 0);

    const ct = bump(cityMap, city, () => ({ city, revenue: 0, orders: 0 }));
    ct.revenue += total; ct.orders++;

    if (o.courierId) {
      const courier = couriersById.get(o.courierId);
      const co = bump(courierMap, o.courierId, () => ({
        courierId: o.courierId,
        name: courier?.name || o.courierName || '—',
        phone: courier?.phone || '',
        city: courier?.city || city,
        vehicle: courier?.vehicle || '',
        deliveries: 0, feesCollected: 0, revenue: 0
      }));
      co.deliveries++;
      co.feesCollected += fee;
      co.revenue += total;
    }
  }

  // Parcels: fee revenue by payment method / city, courier payouts.
  for (const p of parcels) {
    const fee = Number(p.fee) || 0;
    parcelsRevenue += fee;
    revenue += fee;
    fees += fee;
    const d = dayStr(p.deliveredAt || deliveredAtOf(p));
    const cell = byDay.get(d);
    if (cell) { cell.revenue += fee; cell.fees += fee; cell.parcels++; }
    const method = p.paymentMethod || 'Cash on delivery';
    const pm = bump(payMap, method, () => ({ method, revenue: 0, orders: 0 }));
    pm.revenue += fee; pm.orders++;
    const city = nearestCityName(p.dropoff?.lat, p.dropoff?.lng);
    const ct = bump(cityMap, city, () => ({ city, revenue: 0, orders: 0 }));
    ct.revenue += fee; ct.orders++;
    if (p.courierId) {
      const courier = couriersById.get(p.courierId);
      const co = bump(courierMap, p.courierId, () => ({
        courierId: p.courierId,
        name: courier?.name || p.courierName || '—',
        phone: courier?.phone || '',
        city: courier?.city || city,
        vehicle: courier?.vehicle || '',
        deliveries: 0, feesCollected: 0, revenue: 0
      }));
      co.deliveries++;
      co.feesCollected += fee;
      co.revenue += fee;
    }
  }

  for (const cell of series) {
    cell.revenue = round2(cell.revenue);
    cell.fees = round2(cell.fees);
  }

  const commissionEst = round2((subtotal + parcelsRevenue) * settings.commissionPct / 100);
  const courierPayoutsEst = round2(fees * settings.courierFeeSharePct / 100);

  // Current pipeline value (not delivered, not cancelled).
  let pendingValue = 0, pendingCount = 0, unassignedPending = 0;
  for (const o of db.orders || []) {
    if (o.status !== 'delivered' && o.status !== 'cancelled') {
      pendingValue += Number(o.total) || 0;
      pendingCount++;
      if (o.status === 'pending' && !o.courierId) unassignedPending++;
    }
  }

  for (const p of db.deliveries || []) {
    if (p.status === 'requested' || p.status === 'assigned') {
      pendingValue += Number(p.fee) || 0;
      pendingCount++;
      if (p.status === 'requested') unassignedPending++;
    }
  }

  // Low-stock follow-up across all stores.
  const threshold = settings.lowStockThreshold;
  const lowItems = (db.storeProducts || [])
    .filter(p => Number(p.stock ?? 0) <= threshold)
    .map(p => {
      const store = storesById.get(p.storeId);
      return {
        productId: p.id,
        name: p.name,
        storeName: store?.name || '—',
        city: store?.city || '—',
        stock: Number(p.stock ?? 0),
        price: Number(p.price) || 0
      };
    })
    .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name));

  // Management alerts: stalled preparation, stuck deliveries.
  const ageH = (iso) => round2(((now - new Date(iso)) / 3600000) * 10) / 10;
  const pendingOld = [];
  const stuck = [];
  for (const o of db.orders || []) {
    if (['pending', 'confirmed', 'preparing'].includes(o.status) && o.createdAt) {
      const h = ageH(o.createdAt);
      if (h > 2) {
        pendingOld.push({
          code: o.code, status: o.status, kind: 'order', city: o.customer?.city || o.storeCity || '—',
          customer: o.customer?.name || '', phone: o.customer?.phone || '',
          total: Number(o.total) || 0, ageHours: h
        });
      }
    }
    if ((o.status === 'picked_up' || o.status === 'on_the_way') && o.updatedAt) {
      const h = ageH(o.updatedAt);
      if (h > 3) {
        const courier = couriersById.get(o.courierId);
        stuck.push({
          code: o.code, status: o.status, city: o.customer?.city || o.storeCity || '—',
          courierName: courier?.name || o.courierName || '—', total: Number(o.total) || 0, ageHours: h
        });
      }
    }
  }
  for (const p of db.deliveries || []) {
    if (p.status === 'requested' && p.createdAt) {
      const h = ageH(p.createdAt);
      if (h > 2) pendingOld.push({
        code: p.code, status: 'requested', kind: 'parcel',
        city: p.pickup?.label || '—', customer: p.senderName || '', phone: p.senderPhone || '',
        total: Number(p.fee) || 0, ageHours: h
      });
    }
  }
  pendingOld.sort((a, b) => b.ageHours - a.ageHours);
  stuck.sort((a, b) => b.ageHours - a.ageHours);

  const courierPayouts = [...courierMap.values()]
    .map(c => ({
      ...c,
      feesCollected: round2(c.feesCollected),
      revenue: round2(c.revenue),
      payoutEst: round2(c.feesCollected * settings.courierFeeSharePct / 100)
    }))
    .sort((a, b) => b.payoutEst - a.payoutEst);

  return {
    period: { days, from: fromStr, to: toStr },
    settings,
    kpis: {
      revenue: round2(revenue),
      subtotal: round2(subtotal),
      deliveryFees: round2(fees),
      ordersDelivered: delivered.length,
      parcelsDelivered: parcels.length,
      parcelsRevenue: round2(parcelsRevenue),
      ordersPlaced,
      avgBasket: delivered.length ? round2(revenue / delivered.length) : 0,
      commissionEst,
      courierPayoutsEst,
      pendingValue: round2(pendingValue),
      pendingCount,
      unassignedPending,
      cancelledCount,
      cancelledValue: round2(cancelledValue)
    },
    series,
    byPayment: [...payMap.values()]
      .map(x => ({ ...x, revenue: round2(x.revenue) }))
      .sort((a, b) => b.revenue - a.revenue),
    byStore: [...storeMap.values()]
      .map(x => ({ ...x, revenue: round2(x.revenue) }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8),
    byCity: [...cityMap.values()]
      .map(x => ({ ...x, revenue: round2(x.revenue) }))
      .sort((a, b) => b.revenue - a.revenue),
    courierPayouts,
    lowStock: { threshold, count: lowItems.length, items: lowItems.slice(0, 30) },
    alerts: {
      pendingOld: pendingOld.slice(0, 10),
      stuck: stuck.slice(0, 10),
      pendingOldCount: pendingOld.length,
      stuckCount: stuck.length
    }
  };
}


/** Owner-scoped finance: the same live calculations as computeFinance, but
 * strictly limited to one owner's store(s). Parcels are excluded because an
 * A→B parcel is not fulfilled by a shop; only paid shop orders count here. */
export function computeOwnerFinance(db, storeIds = [], days = 30, now = new Date()) {
  const ids = new Set(storeIds || []);
  const settings = financeSettingsView(ensureFinanceSettings(db));
  const from = startOfPeriod(days, now);
  const fromStr = dayStr(from);
  const toStr = dayStr(now);
  const scopedOrders = (db.orders || []).filter(o => ids.has(o.storeId));
  const storesById = new Map((db.stores || []).map(s2 => [s2.id, s2]));
  const couriersById = new Map((db.couriers || []).map(c => [c.id, c]));

  const series = [];
  const byDay = new Map();
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    const cell = { date: dayStr(d), revenue: 0, orders: 0, placed: 0, fees: 0 };
    byDay.set(cell.date, cell);
    series.push(cell);
  }

  let ordersPlaced = 0;
  let cancelledCount = 0;
  let cancelledValue = 0;
  for (const o of scopedOrders) {
    const createdDay = o.createdAt ? dayStr(o.createdAt) : null;
    if (createdDay && byDay.has(createdDay) && o.status !== 'cancelled') {
      byDay.get(createdDay).placed++;
      ordersPlaced++;
    }
    if (o.status === 'cancelled') {
      const at = cancelledAtOf(o);
      if (at && dayStr(at) >= fromStr) {
        cancelledCount++;
        cancelledValue += Number(o.total) || 0;
      }
    }
  }

  const delivered = deliveredOrders(db, days, now).list.filter(o => ids.has(o.storeId));
  let revenue = 0, fees = 0, subtotal = 0;
  const payMap = new Map();
  const courierMap = new Map();
  const bump = (map, key, make) => {
    let v = map.get(key);
    if (!v) { v = make(); map.set(key, v); }
    return v;
  };

  for (const o of delivered) {
    const total = Number(o.total) || 0;
    const fee = Number(o.deliveryFee) || 0;
    const sub = subtotalOf(o);
    revenue += total;
    fees += fee;
    subtotal += sub;

    const d = dayStr(deliveredAtOf(o));
    const cell = byDay.get(d);
    if (cell) { cell.revenue += total; cell.orders++; cell.fees += fee; }

    const method = o.paymentMethod || 'Cash on delivery';
    const pm = bump(payMap, method, () => ({ method, revenue: 0, orders: 0 }));
    pm.revenue += total;
    pm.orders++;

    if (o.courierId) {
      const courier = couriersById.get(o.courierId);
      const co = bump(courierMap, o.courierId, () => ({
        courierId: o.courierId,
        name: courier?.name || o.courierName || '—',
        phone: courier?.phone || '',
        city: courier?.city || o.customer?.city || o.storeCity || '—',
        vehicle: courier?.vehicle || '',
        deliveries: 0, feesCollected: 0, revenue: 0
      }));
      co.deliveries++;
      co.feesCollected += fee;
      co.revenue += total;
    }
  }

  for (const cell of series) {
    cell.revenue = round2(cell.revenue);
    cell.fees = round2(cell.fees);
  }

  const commissionEst = round2(subtotal * settings.commissionPct / 100);
  const courierPayoutsEst = round2(fees * settings.courierFeeSharePct / 100);

  let pendingValue = 0, pendingCount = 0, unassignedPending = 0;
  for (const o of scopedOrders) {
    if (o.status !== 'delivered' && o.status !== 'cancelled') {
      pendingValue += Number(o.total) || 0;
      pendingCount++;
      if (o.status === 'pending' && !o.courierId) unassignedPending++;
    }
  }

  const threshold = settings.lowStockThreshold;
  const lowItems = (db.storeProducts || [])
    .filter(pr => ids.has(pr.storeId) && Number(pr.stock ?? 0) <= threshold)
    .map(pr => {
      const store = storesById.get(pr.storeId);
      return {
        productId: pr.id,
        name: pr.name,
        storeName: store?.name || '—',
        city: store?.city || '—',
        stock: Number(pr.stock ?? 0),
        price: Number(pr.price) || 0
      };
    })
    .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name));

  const ageH = iso => round2(((now - new Date(iso)) / 3600000) * 10) / 10;
  const pendingOld = [];
  const stuck = [];
  for (const o of scopedOrders) {
    if (['pending', 'confirmed', 'preparing'].includes(o.status) && o.createdAt) {
      const h = ageH(o.createdAt);
      if (h > 2) pendingOld.push({
        code: o.code, status: o.status, kind: 'order', city: o.customer?.city || o.storeCity || '—',
        customer: o.customer?.name || '', phone: o.customer?.phone || '',
        total: Number(o.total) || 0, ageHours: h
      });
    }
    if ((o.status === 'picked_up' || o.status === 'on_the_way') && o.updatedAt) {
      const h = ageH(o.updatedAt);
      if (h > 3) {
        const courier = couriersById.get(o.courierId);
        stuck.push({
          code: o.code, status: o.status, city: o.customer?.city || o.storeCity || '—',
          courierName: courier?.name || o.courierName || '—', total: Number(o.total) || 0, ageHours: h
        });
      }
    }
  }
  pendingOld.sort((a, b) => b.ageHours - a.ageHours);
  stuck.sort((a, b) => b.ageHours - a.ageHours);

  const courierPayouts = [...courierMap.values()]
    .map(c => ({
      ...c,
      feesCollected: round2(c.feesCollected),
      revenue: round2(c.revenue),
      payoutEst: round2(c.feesCollected * settings.courierFeeSharePct / 100)
    }))
    .sort((a, b) => b.payoutEst - a.payoutEst);

  return {
    period: { days, from: fromStr, to: toStr },
    settings,
    kpis: {
      revenue: round2(revenue),
      subtotal: round2(subtotal),
      deliveryFees: round2(fees),
      ordersDelivered: delivered.length,
      ordersPlaced,
      avgBasket: delivered.length ? round2(revenue / delivered.length) : 0,
      commissionEst,
      courierPayoutsEst,
      pendingValue: round2(pendingValue),
      pendingCount,
      unassignedPending,
      cancelledCount,
      cancelledValue: round2(cancelledValue)
    },
    series,
    byPayment: [...payMap.values()]
      .map(x => ({ ...x, revenue: round2(x.revenue) }))
      .sort((a, b) => b.revenue - a.revenue),
    courierPayouts,
    lowStock: { threshold, count: lowItems.length, items: lowItems.slice(0, 30) },
    alerts: {
      pendingOld: pendingOld.slice(0, 10),
      stuck: stuck.slice(0, 10),
      pendingOldCount: pendingOld.length,
      stuckCount: stuck.length
    }
  };
}

// ---- CSV exports -----------------------------------------------------------

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Delivered orders of the period, one row per order (accounting export). */
export function ordersCsv(db, days = 30, now = new Date()) {
  const { list } = deliveredOrders(db, days, now);
  const couriersById = new Map((db.couriers || []).map(c => [c.id, c]));
  const head = 'delivered_at,code,store,city,customer,phone,items,subtotal,delivery_fee,total,payment_method,courier,status';
  const rows = list.map(o => {
    const courier = couriersById.get(o.courierId);
    const items = (o.items || []).reduce((s2, it) => s2 + (Number(it.qty) || 0), 0);
    return [
      deliveredAtOf(o) || '', o.code || '', o.storeName || '', o.customer?.city || o.storeCity || '',
      o.customer?.name || '', o.customer?.phone || '', items,
      subtotalOf(o).toFixed(2), (Number(o.deliveryFee) || 0).toFixed(2), (Number(o.total) || 0).toFixed(2),
      o.paymentMethod || '', courier?.name || o.courierName || '', o.status
    ].map(csvCell).join(',');
  });
  for (const p of deliveredParcels(db, days, now)) {
    const courier = couriersById.get(p.courierId);
    rows.push([
      p.deliveredAt || deliveredAtOf(p) || '', p.code || '', 'Parcel (A→B)', nearestCityName(p.dropoff?.lat, p.dropoff?.lng),
      p.senderName || '', p.senderPhone || '', 1,
      '0.00', (Number(p.fee) || 0).toFixed(2), (Number(p.fee) || 0).toFixed(2),
      p.paymentMethod || '', courier?.name || p.courierName || '', p.status
    ].map(csvCell).join(','));
  }
  return [head, ...rows].join('\n') + '\n';
}

/** Estimated courier payouts of the period (payroll follow-up). */
export function payoutsCsv(db, days = 30, now = new Date()) {
  const fin = computeFinance(db, days, now);
  const head = 'courier,phone,city,vehicle,deliveries,fees_collected,payout_est';
  const rows = fin.courierPayouts.map(c => [
    c.name, c.phone, c.city, c.vehicle, c.deliveries,
    c.feesCollected.toFixed(2), c.payoutEst.toFixed(2)
  ].map(csvCell).join(','));
  return [head, ...rows].join('\n') + '\n';
}
