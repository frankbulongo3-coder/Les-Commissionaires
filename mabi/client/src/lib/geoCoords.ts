// City centroids (lat, lng) for major DRC cities — used to place pins on the
// delivery map when the customer has not shared live GPS coordinates.

export const CITY_COORDS: Record<string, [number, number]> = {
  'Kinshasa': [-4.3241, 15.3134],
  'Lubumbashi': [-11.6647, 27.4792],
  'Goma': [-1.6790, 29.2310],
  'Bukavu': [-2.5098, 28.8567],
  'Kolwezi': [-10.7140, 25.4740],
  'Matadi': [-5.8150, 13.4560],
  'Mbuji-Mayi': [-6.1440, 23.6050],
  'Kisangani': [0.5150, 25.1910],
  'Kananga': [-5.8960, 22.4180],
  'Tshikapa': [-6.4110, 20.7940],
  'Bunia': [1.5660, 30.2510],
  'Kindu': [-2.9490, 25.9170],
  'Kalemie': [-5.5090, 29.1940],
  'Uvira': [-3.3990, 29.1400],
  'Boma': [-5.8530, 13.0540],
  'Bandundu': [-3.3140, 17.3800],
  'Kikwit': [-5.0400, 18.8200],
  'Boende': [-0.2500, 20.8830],
  'Gemena': [3.2550, 19.7700],
  'Isiro': [2.7670, 27.6180],
  'Bumba': [-2.1850, 22.4700],
  'Lodja': [-3.5270, 23.4420],
  'Kabinda': [-6.1260, 24.4860],
  'Mwene-Ditu': [-6.9350, 23.4630],
  'Kamina': [-8.7380, 25.0100],
  'Kongolo': [-5.5830, 26.9830]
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
export const DRC_CENTER: [number, number] = [-2.88, 23.65];
