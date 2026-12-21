// City centroids (lat, lng) for the big towns Mabi serves — used to place
// pins on the delivery map when the customer has not shared live GPS.
// Coordinates match server/geography-drc.json.

export const CITY_COORDS: Record<string, [number, number]> = {
  'Kinshasa': [-4.4419, 15.2663],
  'Lubumbashi': [-11.6876, 27.5026],
  'Likasi': [-10.9811, 26.7332],
  'Kolwezi': [-10.7169, 25.4677],
  'Goma': [-1.6792, 29.2228],
  'Beni': [0.4953, 29.4675],
  'Bukavu': [-2.5083, 28.8608],
  'Bunia': [1.5667, 30.2500]
};

export function coordsForCity(name: string | null | undefined): [number, number] | null {
  if (!name) return null;
  const direct = CITY_COORDS[name];
  if (direct) return direct;
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(CITY_COORDS)) {
    if (k.toLowerCase() === lower) return v;
  }
  return null;
}

/** Centre of the DRC — default map view when nothing is pinned yet. */
export const DRC_CENTER: [number, number] = [-3.4, 24.5];
