// Menyusun paket kustom dari destinasi pilihan wisatawan.
import { areaDistance } from "./geo.js";

// Urutkan area dengan nearest-neighbor mulai dari titik awal (bandara).
export function orderAreas(areaNames, areas, start) {
  const remaining = new Set(areaNames);
  const order = [];
  let current = start;
  while (remaining.size) {
    let best = null;
    let bestDist = Infinity;
    for (const a of [...remaining].sort()) {
      const d = areaDistance(areas, current, a);
      if (best === null || d < bestDist) { best = a; bestDist = d; }
    }
    order.push(best);
    remaining.delete(best);
    current = best;
  }
  return order;
}

// Bagi destinasi ke dalam hari: satu area dikumpulkan berurutan, batas jam per hari dijaga.
export function buildDays(attractions, areas, config) {
  if (attractions.length === 0) throw new Error("pilih minimal 1 destinasi");

  const byArea = new Map();
  for (const a of attractions) {
    if (!byArea.has(a.area)) byArea.set(a.area, []);
    byArea.get(a.area).push(a);
  }
  for (const list of byArea.values()) list.sort((x, y) => y.popularity - x.popularity || x.id.localeCompare(y.id));

  const sequence = orderAreas([...byArea.keys()], areas, config.start_point).flatMap((ar) => byArea.get(ar));

  const days = [];
  let cur = [];
  let hours = 0;
  let lastArea = null;
  for (const a of sequence) {
    let extra = lastArea && lastArea !== a.area ? config.area_change_hours : 0;
    if (cur.length > 0 && hours + extra + a.duration_hours > config.max_hours_per_day) {
      days.push(cur);
      cur = [];
      hours = 0;
      lastArea = null;
      extra = 0;
    }
    hours += extra + a.duration_hours;
    cur.push(a);
    lastArea = a.area;
  }
  if (cur.length) days.push(cur);

  if (days.length > config.max_days) {
    throw new Error(`destinasi terlalu banyak: butuh ${days.length} hari (maksimal ${config.max_days} hari)`);
  }
  return days;
}

const pad = (n) => String(n).padStart(2, "0");
const toClock = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

// Ubah hari-hari menjadi itinerary berjam (mulai 09:00 setiap hari).
export function toItinerary(days, config) {
  return {
    days: days.map((list, i) => {
      let t = 9 * 60;
      let lastArea = null;
      const activities = list.map((a) => {
        if (lastArea && lastArea !== a.area) t += config.area_change_hours * 60;
        const item = {
          time: toClock(Math.round(t)),
          name: a.name,
          location: a.area,
          cost: a.cost,
          cost_type: "per_pax",
          attraction_id: a.id,
        };
        t += a.duration_hours * 60;
        lastArea = a.area;
        return item;
      });
      const areaTitles = [...new Set(list.map((a) => a.area))].join(" & ");
      return { day: i + 1, title: areaTitles, activities };
    }),
  };
}
