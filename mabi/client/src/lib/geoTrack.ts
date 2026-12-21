// Localisation helpers for delivery tracking: distances, ETAs, GPS watch
// with glitch filtering. Used by the parcel pages and the courier interface.

export interface LatLng {
  lat: number;
  lng: number;
}

/** Great-circle distance in km (null when a coordinate is missing). */
export function haversineKm(a: LatLng | null | undefined, b: LatLng | null | undefined): number | null {
  if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(a.lng) || !Number.isFinite(b.lat) || !Number.isFinite(b.lng)) return null;
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const la1 = a.lat * Math.PI / 180;
  const la2 = b.lat * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** ETA at ~25 km/h in town (1 minute minimum for display). */
export function etaMinutesFor(distanceKm: number | null | undefined, speedKmh = 25): number | null {
  if (distanceKm == null || !Number.isFinite(distanceKm)) return null;
  return Math.max(1, Math.round((distanceKm / speedKmh) * 60));
}

export function formatDistance(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km)) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

/** Mirror of the server parcel pricing (instant quote; server is authoritative). */
export function parcelFeeForClient(distanceKm: number | null, weightKg: number): number {
  if (distanceKm == null || !Number.isFinite(distanceKm)) return 3.5;
  const kg = Number(weightKg) || 0;
  const extra = kg > 5 ? (kg - 5) * 0.4 : 0;
  return Math.round(Math.min(40, Math.max(2.5, 1.5 + distanceKm * 0.6) + extra) * 100) / 100;
}

export interface TrailPoint extends LatLng {
  at: string;
}

/** Instant speed (km/h) between the two most recent trail points, capped. */
export function speedKmhFromTrail(trail: TrailPoint[] | null | undefined): number | null {
  if (!trail || trail.length < 2) return null;
  const b = trail[trail.length - 1];
  const a = trail[trail.length - 2];
  const dt = (new Date(b.at).getTime() - new Date(a.at).getTime()) / 1000;
  if (!Number.isFinite(dt) || dt < 2) return null;
  const d = haversineKm(a, b);
  if (d == null) return null;
  const kmh = (d / dt) * 3600;
  return kmh > 130 ? null : Math.round(kmh);
}

export interface GpsFix extends LatLng {
  accuracy: number; // metres
  speedKmh: number | null;
  heading: number | null;
  at: number; // epoch ms
}

/**
 * High-accuracy GPS watch with basic glitch filtering: very poor fixes and
 * single "teleport" jumps (> 500 m in < 4 s) are dropped. Returns a cleanup
 * function that clears the watch.
 */
export function watchGps(onFix: (fix: GpsFix) => void, onError?: () => void): () => void {
  if (!('geolocation' in navigator)) {
    onError?.();
    return () => { /* noop */ };
  }
  let last: GpsFix | null = null;
  const id = navigator.geolocation.watchPosition(
    pos => {
      const c = pos.coords;
      const fix: GpsFix = {
        lat: c.latitude,
        lng: c.longitude,
        accuracy: c.accuracy ?? 9999,
        speedKmh: c.speed != null && Number.isFinite(c.speed) ? Math.round(c.speed * 3.6) : null,
        heading: c.heading != null && c.heading >= 0 ? c.heading : null,
        at: pos.timestamp || Date.now()
      };
      if (fix.accuracy > 150 && last) return;
      if (last) {
        const dt = (fix.at - last.at) / 1000;
        const d = haversineKm(last, fix);
        if (dt > 0 && dt < 4 && d != null && d > 0.5) return; // teleport glitch
      }
      last = fix;
      onFix(fix);
    },
    () => onError?.(),
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
  );
  return () => navigator.geolocation.clearWatch(id);
}
