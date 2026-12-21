// Jarak antar area (km) dengan rumus haversine.
const R = 6371;
const rad = (d) => (d * Math.PI) / 180;

export function haversineKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Jarak dua area berdasarkan nama. Area tanpa koordinat dianggap sangat jauh (Infinity).
export function areaDistance(areas, from, to) {
  if (from === to) return 0;
  if (!areas[from] || !areas[to]) return Infinity;
  return haversineKm(areas[from], areas[to]);
}
