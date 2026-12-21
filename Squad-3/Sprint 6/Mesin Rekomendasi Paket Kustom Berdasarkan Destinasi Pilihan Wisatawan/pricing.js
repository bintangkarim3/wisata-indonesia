// Harga perjalanan: kegiatan + transport + penginapan, lalu margin, diskon tier pax, dan promo.
import { areaDistance } from "./geo.js";

export function validateTiers(tiers) {
  const errors = [];
  if (!Array.isArray(tiers) || tiers.length === 0) return ["pax tier tidak boleh kosong"];
  const sorted = [...tiers].sort((a, b) => a.min_pax - b.min_pax);
  sorted.forEach((t, i) => {
    if (!Number.isInteger(t.min_pax) || !Number.isInteger(t.max_pax) || t.min_pax < 1 || t.max_pax < t.min_pax) {
      errors.push(`tier ke-${i + 1}: rentang pax tidak valid`);
    }
    if (typeof t.discount_pct !== "number" || t.discount_pct < 0 || t.discount_pct >= 100) {
      errors.push(`tier ke-${i + 1}: discount_pct harus 0 sampai kurang dari 100`);
    }
    if (i > 0) {
      const prev = sorted[i - 1];
      if (t.min_pax <= prev.max_pax) errors.push(`tier ke-${i + 1}: rentang tumpang tindih`);
      else if (t.min_pax !== prev.max_pax + 1) errors.push(`tier ke-${i + 1}: ada celah setelah ${prev.max_pax} pax`);
    }
  });
  if (sorted[0].min_pax !== 1) errors.push("tier pertama harus mulai dari 1 pax");
  return errors;
}

export const findTier = (pax, tiers) => tiers.find((t) => pax >= t.min_pax && pax <= t.max_pax) || null;

export const roomsNeeded = (pax, capacity) => Math.ceil(pax / capacity);
export const nightCost = (acc, pax) => roomsNeeded(pax, acc.room_capacity) * acc.price_per_room_night;

export const LEVELS = ["hemat", "standar", "nyaman"];

// Memilih penginapan untuk satu malam.
// 1) utamakan penginapan di area yang sama, kalau tidak ada pakai area terdekat
// 2) level hemat = termurah, nyaman = termahal, standar = urutan tengah
export function chooseLodging({ accommodations, areas, destination, area, pax, level = "standar", localOnly = false }) {
  const candidates = accommodations.filter(
    (a) => a.is_active !== false && a.destination === destination && (!localOnly || a.local_owned)
  );
  if (candidates.length === 0) {
    throw new Error(`tidak ada penginapan${localOnly ? " lokal" : ""} di ${destination}`);
  }

  const dist = (a) => areaDistance(areas, area, a.area);
  const nearest = Math.min(...candidates.map(dist));
  const pool = candidates.filter((a) => dist(a) === nearest);

  const sorted = [...pool].sort((a, b) => nightCost(a, pax) - nightCost(b, pax) || a.id.localeCompare(b.id));
  const pick = level === "hemat" ? sorted[0] : level === "nyaman" ? sorted[sorted.length - 1] : sorted[Math.floor((sorted.length - 1) / 2)];
  return { accommodation: pick, distance_km: Number.isFinite(nearest) ? Math.round(nearest * 10) / 10 : null };
}

// days = array of array objek destinasi (urut). Mengembalikan rincian harga.
export function priceTrip({ days, pax, accommodations, areas, destination, level = "standar", localOnly = false, tiers, config, promoPct = 0 }) {
  if (!Number.isInteger(pax) || pax < 1) throw new Error("pax harus bilangan bulat >= 1");
  const tierErrors = validateTiers(tiers);
  if (tierErrors.length) throw new Error("pax tier tidak valid: " + tierErrors.join("; "));
  const tier = findTier(pax, tiers);
  if (!tier) throw new Error(`pax ${pax} di luar batas paket (maksimal ${Math.max(...tiers.map((t) => t.max_pax))} orang)`);

  const activitiesCost = days.flat().reduce((s, a) => s + a.cost * pax, 0);

  const units = Math.ceil(pax / config.vehicle_capacity);
  const transportCost = units * (config.transport_per_day * days.length + config.airport_transfer * 2);

  const lodging = [];
  for (let n = 1; n <= days.length - 1; n++) {
    const lastOfDay = days[n - 1][days[n - 1].length - 1];
    const { accommodation, distance_km } = chooseLodging({ accommodations, areas, destination, area: lastOfDay.area, pax, level, localOnly });
    lodging.push({
      night: n,
      accommodation_id: accommodation.id,
      name: accommodation.name,
      area: accommodation.area,
      local_owned: accommodation.local_owned,
      rooms: roomsNeeded(pax, accommodation.room_capacity),
      cost: nightCost(accommodation, pax),
      distance_km,
    });
  }
  const lodgingCost = lodging.reduce((s, l) => s + l.cost, 0);

  const costPerPax = (activitiesCost + transportCost + lodgingCost) / pax;
  const price = costPerPax * (1 + config.margin_pct / 100) * (1 - tier.discount_pct / 100) * (1 - promoPct / 100);
  const pricePerPax = Math.ceil(price / config.round_to) * config.round_to;

  return {
    pax,
    tier: { min_pax: tier.min_pax, max_pax: tier.max_pax, discount_pct: tier.discount_pct },
    promo_pct: promoPct,
    activities_cost: Math.round(activitiesCost),
    transport_cost: transportCost,
    lodging_cost: lodgingCost,
    lodging,
    cost_per_pax_before_margin: Math.round(costPerPax),
    price_per_pax: pricePerPax,
    total_price: pricePerPax * pax,
  };
}
