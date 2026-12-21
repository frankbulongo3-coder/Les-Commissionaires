// A → B parcel deliveries: pricing, handover codes and GPS trail helpers.
// A parcel goes requested → assigned → picked_up → on_the_way → delivered
// (or cancelled). Pickup/drop-off are proven with 4-digit codes chosen at
// booking: the courier must *enter* the code given by the sender/recipient —
// courier-facing API views never expose the codes.

import { round2 } from './nutrients.js';
import { haversineKm } from './market.js';

export const PARCEL_STATUSES = ['requested', 'assigned', 'picked_up', 'on_the_way', 'delivered', 'cancelled'];
export const PARCEL_RANK = { requested: 0, assigned: 1, picked_up: 2, on_the_way: 3, delivered: 4, cancelled: 99 };

/** Distance-based fee + weight surcharge above 5 kg (server is authoritative). */
export function parcelFeeFor(distanceKm, weightKg) {
  if (distanceKm == null || !Number.isFinite(distanceKm)) return 3.5;
  const kg = Number(weightKg) || 0;
  const extra = kg > 5 ? (kg - 5) * 0.4 : 0;
  return round2(Math.min(40, Math.max(2.5, 1.5 + distanceKm * 0.6) + extra));
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Human-friendly tracking code, e.g. PKG-7K2QX4. */
export function genTrackingCode() {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return `PKG-${s}`;
}

/** 4-digit handover code (pickup / drop-off proof). */
export function genPin4() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/**
 * Append a GPS breadcrumb to the parcel trail. Points closer than ~10 m to
 * the previous one are skipped; the trail is capped at the last 400 points.
 * Returns true when a point was added.
 */
export function pushTrail(delivery, lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (!Array.isArray(delivery.trail)) delivery.trail = [];
  const last = delivery.trail[delivery.trail.length - 1];
  if (last) {
    const d = haversineKm(last, { lat, lng });
    if (d != null && d < 0.01) return false;
  }
  delivery.trail.push({ lat, lng, at: new Date().toISOString() });
  if (delivery.trail.length > 400) delivery.trail = delivery.trail.slice(-400);
  return true;
}
