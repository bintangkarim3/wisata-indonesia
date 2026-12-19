// Bundling: paket wisata (itinerary tanpa penginapan) + pilihan penginapan per malam.
import { validateAccommodation, nightCost, roomsNeeded } from "./accommodation.js";
import { validateTiers, findTier, ROUND_TO } from "./pricing.js";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function validateActivities(itinerary, durationDays) {
  const errors = [];
  if (!itinerary || !Array.isArray(itinerary.days) || itinerary.days.length === 0) {
    return ["itinerary.days harus array dan tidak boleh kosong"];
  }
  if (itinerary.days.length !== durationDays) {
    errors.push(`jumlah hari itinerary (${itinerary.days.length}) tidak sama dengan duration_days (${durationDays})`);
  }
  itinerary.days.forEach((d, i) => {
    if (!Array.isArray(d.activities) || d.activities.length === 0) {
      errors.push(`days[${i}].activities tidak boleh kosong`);
      return;
    }
    d.activities.forEach((a, j) => {
      const l = `days[${i}].activities[${j}]`;
      if (!TIME_RE.test(a.time || "")) errors.push(`${l}.time harus format HH:MM`);
      if (typeof a.cost !== "number" || a.cost < 0) errors.push(`${l}.cost harus angka >= 0`);
      if (!["per_pax", "per_group"].includes(a.cost_type)) errors.push(`${l}.cost_type harus per_pax atau per_group`);
    });
  });
  return errors;
}

// Validasi seluruh bundle. `accommodations` = daftar penginapan yang tersedia.
export function validateBundle(bundle, accommodations) {
  const errors = [];
  const { title, destination, duration_days, margin_pct = 15, itinerary, lodging_options, pax_tiers } = bundle || {};

  if (!title) errors.push("title wajib diisi");
  if (!destination) errors.push("destination wajib diisi");
  if (!Number.isInteger(duration_days) || duration_days < 2) {
    errors.push("duration_days minimal 2 (bundle harus punya setidaknya 1 malam)");
    return errors;
  }
  if (typeof margin_pct !== "number" || margin_pct < 0 || margin_pct > 100) errors.push("margin_pct harus 0-100");

  errors.push(...validateActivities(itinerary, duration_days));
  errors.push(...validateTiers(pax_tiers));

  const byId = new Map(accommodations.map((a) => [a.id, a]));
  for (const a of accommodations) errors.push(...validateAccommodation(a));

  const nights = duration_days - 1;
  if (!Array.isArray(lodging_options) || lodging_options.length === 0) {
    errors.push("lodging_options wajib diisi");
    return errors;
  }

  for (let n = 1; n <= nights; n++) {
    const opts = lodging_options.filter((o) => o.night === n);
    if (opts.length === 0) {
      errors.push(`malam ke-${n} belum punya opsi penginapan`);
      continue;
    }
    const defaults = opts.filter((o) => o.is_default);
    if (defaults.length !== 1) errors.push(`malam ke-${n} harus punya tepat 1 opsi default (sekarang ${defaults.length})`);

    const seen = new Set();
    for (const o of opts) {
      const acc = byId.get(o.accommodation_id);
      if (!acc) errors.push(`malam ke-${n}: penginapan ${o.accommodation_id} tidak ditemukan`);
      else if (acc.destination !== destination) {
        errors.push(`malam ke-${n}: ${acc.name} berada di ${acc.destination}, bukan di ${destination}`);
      }
      if (seen.has(o.accommodation_id)) errors.push(`malam ke-${n}: penginapan ${o.accommodation_id} terdaftar dua kali`);
      seen.add(o.accommodation_id);
    }
  }
  const outOfRange = lodging_options.filter((o) => !Number.isInteger(o.night) || o.night < 1 || o.night > nights);
  if (outOfRange.length) errors.push(`ada opsi penginapan dengan nomor malam di luar 1-${nights}`);

  return errors;
}

export function createBundle(bundle, accommodations) {
  const errors = validateBundle(bundle, accommodations);
  if (errors.length) {
    const err = new Error("Bundle tidak valid");
    err.details = errors;
    throw err;
  }
  return { margin_pct: 15, ...bundle, status: "draft" };
}

// Opsi penginapan untuk satu malam. localOnly = hanya yang dimiliki warga lokal.
export function optionsForNight(bundle, accommodations, night, { localOnly = false } = {}) {
  const byId = new Map(accommodations.map((a) => [a.id, a]));
  return bundle.lodging_options
    .filter((o) => o.night === night)
    .map((o) => ({ ...byId.get(o.accommodation_id), is_default: !!o.is_default }))
    .filter((a) => !localOnly || a.local_owned);
}

// choices = { 1: "acc-id", 2: "acc-id" }. Malam yang tidak dipilih memakai opsi default.
export function resolveChoices(bundle, accommodations, choices = {}) {
  const byId = new Map(accommodations.map((a) => [a.id, a]));
  const nights = bundle.duration_days - 1;
  const result = [];
  for (let n = 1; n <= nights; n++) {
    const opts = bundle.lodging_options.filter((o) => o.night === n);
    const chosenId = choices[n] ?? opts.find((o) => o.is_default)?.accommodation_id;
    if (!opts.some((o) => o.accommodation_id === chosenId)) {
      throw new Error(`penginapan ${chosenId} bukan opsi yang tersedia untuk malam ke-${n}`);
    }
    result.push({ night: n, accommodation: byId.get(chosenId) });
  }
  return result;
}

export function calculateBundlePrice({ bundle, accommodations, pax, choices = {} }) {
  if (!Number.isInteger(pax) || pax < 1) throw new Error("pax harus bilangan bulat >= 1");

  const tier = findTier(pax, bundle.pax_tiers);
  if (!tier) {
    const max = Math.max(...bundle.pax_tiers.map((t) => t.max_pax));
    throw new Error(`pax ${pax} di luar batas paket (maksimal ${max} orang)`);
  }

  // 1. Biaya kegiatan (tanpa penginapan)
  let perPax = 0;
  let groupTotal = 0;
  for (const day of bundle.itinerary.days) {
    for (const a of day.activities) {
      if (a.cost_type === "per_pax") perPax += a.cost;
      else groupTotal += a.cost * (a.capacity ? Math.ceil(pax / a.capacity) : 1);
    }
  }
  const activitiesCost = perPax * pax + groupTotal;

  // 2. Biaya penginapan sesuai pilihan per malam
  const lodging = resolveChoices(bundle, accommodations, choices).map(({ night, accommodation }) => ({
    night,
    accommodation_id: accommodation.id,
    name: accommodation.name,
    local_owned: accommodation.local_owned,
    rooms: roomsNeeded(pax, accommodation.room_capacity),
    cost: nightCost(accommodation, pax),
  }));
  const lodgingCost = lodging.reduce((s, l) => s + l.cost, 0);

  // 3. Margin, diskon tier, pembulatan
  const costPerPax = (activitiesCost + lodgingCost) / pax;
  const afterMargin = costPerPax * (1 + bundle.margin_pct / 100);
  const afterDiscount = afterMargin * (1 - tier.discount_pct / 100);
  const pricePerPax = Math.ceil(afterDiscount / ROUND_TO) * ROUND_TO;

  return {
    pax,
    tier: { min_pax: tier.min_pax, max_pax: tier.max_pax, discount_pct: tier.discount_pct },
    activities_cost: Math.round(activitiesCost),
    lodging_cost: lodgingCost,
    lodging,
    cost_per_pax_before_margin: Math.round(costPerPax),
    price_per_pax: pricePerPax,
    total_price: pricePerPax * pax,
  };
}

// Tiga paket siap pilih untuk UI: hemat (termurah tiap malam), standar (default), nyaman (termahal).
// localOnly = hanya penginapan milik warga lokal; jika suatu malam tidak punya opsi lokal, dilewati dengan error.
export function lodgingPresets({ bundle, accommodations, pax, localOnly = false }) {
  const nights = bundle.duration_days - 1;
  const pick = (strategy) => {
    const choices = {};
    for (let n = 1; n <= nights; n++) {
      const opts = optionsForNight(bundle, accommodations, n, { localOnly });
      if (opts.length === 0) throw new Error(`malam ke-${n} tidak punya opsi penginapan lokal`);
      const byCost = [...opts].sort((a, b) => nightCost(a, pax) - nightCost(b, pax));
      if (strategy === "hemat") choices[n] = byCost[0].id;
      else if (strategy === "nyaman") choices[n] = byCost[byCost.length - 1].id;
      else choices[n] = (opts.find((o) => o.is_default) || byCost[0]).id;
    }
    return choices;
  };
  return ["hemat", "standar", "nyaman"].map((name) => {
    const choices = pick(name);
    return { paket: name, choices, ...calculateBundlePrice({ bundle, accommodations, pax, choices }) };
  });
}
