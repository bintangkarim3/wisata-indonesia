// Mesin rekomendasi: bandingkan paket siap dengan paket kustom yang disusun dari destinasi pilihan.
import { validateTiers, priceTrip, LEVELS } from "./pricing.js";
import { buildDays, toItinerary } from "./builder.js";
import { scoreTrip, labelFor } from "./scoring.js";

export function validateRequest(request, attractions, tiers) {
  const errors = [];
  if (!request || typeof request !== "object") return ["request harus berupa object"];

  const ids = request.attraction_ids;
  if (!Array.isArray(ids) || ids.length === 0) {
    errors.push("pilih minimal 1 destinasi (attraction_ids)");
  } else {
    if (new Set(ids).size !== ids.length) errors.push("attraction_ids berisi destinasi ganda");
    const byId = new Map(attractions.map((a) => [a.id, a]));
    const unknown = ids.filter((id) => !byId.has(id));
    if (unknown.length) errors.push(`destinasi tidak ditemukan: ${unknown.join(", ")}`);
    else {
      const dests = new Set(ids.map((id) => byId.get(id).destination));
      if (dests.size > 1) errors.push(`destinasi harus berada di satu tujuan yang sama (sekarang: ${[...dests].join(", ")})`);
    }
  }

  if (!Number.isInteger(request.pax) || request.pax < 1) errors.push("pax harus bilangan bulat >= 1");
  else {
    const max = Math.max(...tiers.map((t) => t.max_pax));
    if (request.pax > max) errors.push(`pax maksimal ${max} orang`);
  }
  if (request.budget_per_pax !== undefined && (typeof request.budget_per_pax !== "number" || request.budget_per_pax <= 0)) {
    errors.push("budget_per_pax harus angka > 0");
  }
  if (request.days !== undefined && (!Number.isInteger(request.days) || request.days < 1)) errors.push("days harus bilangan bulat >= 1");
  if (request.level !== undefined && !LEVELS.includes(request.level)) errors.push(`level harus salah satu dari ${LEVELS.join(", ")}`);
  if (request.interests !== undefined && !Array.isArray(request.interests)) errors.push("interests harus array");
  return errors;
}

export function recommend(request, { attractions, areas, accommodations, readyPackages, tiers, config }) {
  const tierErrors = validateTiers(tiers);
  if (tierErrors.length) throw new Error("pax tier tidak valid: " + tierErrors.join("; "));

  const errors = validateRequest(request, attractions, tiers);
  if (errors.length) {
    const err = new Error("Permintaan tidak valid");
    err.details = errors;
    throw err;
  }

  const byId = new Map(attractions.map((a) => [a.id, a]));
  const selected = request.attraction_ids.map((id) => byId.get(id));
  const destination = selected[0].destination;
  const level = request.level ?? "standar";
  const localOnly = !!request.local_only;
  const common = { pax: request.pax, accommodations, areas, destination, level, localOnly, tiers, config };

  const candidates = [];

  // Paket kustom dari destinasi pilihan
  const customDays = buildDays(selected, areas, config);
  const customPrice = priceTrip({ ...common, days: customDays });
  const customAttractions = customDays.flat();
  candidates.push({
    source: "custom",
    id: "custom",
    title: `Paket Kustom ${destination} ${customDays.length} Hari ${customDays.length - 1} Malam`,
    days: customDays,
    price: customPrice,
    scoring: scoreTrip({ request, tripAttractions: customAttractions, tripDays: customDays.length, pricePerPax: customPrice.price_per_pax }),
  });

  // Paket siap
  for (const pkg of readyPackages.filter((p) => p.destination === destination)) {
    const days = pkg.days.map((ids) => ids.map((id) => byId.get(id)));
    if (days.flat().some((a) => !a)) continue; // paket mengacu destinasi yang tidak ada di katalog
    let price;
    try {
      price = priceTrip({ ...common, days, promoPct: pkg.promo_pct ?? 0 });
    } catch {
      continue; // mis. tidak ada penginapan lokal untuk paket ini
    }
    const scoring = scoreTrip({ request, tripAttractions: days.flat(), tripDays: days.length, pricePerPax: price.price_per_pax });
    if (scoring.coverage_pct === 0) continue; // paket tanpa satu pun destinasi pilihan tidak direkomendasikan
    candidates.push({ source: "ready", id: pkg.id, title: pkg.title, days, price, scoring });
  }

  candidates.sort(
    (a, b) => b.scoring.score - a.scoring.score || a.price.price_per_pax - b.price.price_per_pax || (a.source === "ready" ? -1 : 1)
  );

  const selectedIds = new Set(request.attraction_ids);
  const topN = request.top_n ?? 3;
  const recommendations = candidates.slice(0, topN).map((c, i) => {
    const tripIds = new Set(c.days.flat().map((a) => a.id));
    return {
      rank: i + 1,
      source: c.source,
      id: c.id,
      title: c.title,
      label: labelFor(c.scoring.score),
      score: c.scoring.score,
      coverage_pct: c.scoring.coverage_pct,
      missing_destinations: [...selectedIds].filter((id) => !tripIds.has(id)).map((id) => byId.get(id).name),
      extra_destinations: [...tripIds].filter((id) => !selectedIds.has(id)).map((id) => byId.get(id).name),
      reasons: c.scoring.reasons,
      price: c.price,
      itinerary: toItinerary(c.days, config),
    };
  });

  return {
    request: { pax: request.pax, destination, level, local_only: localOnly },
    total_candidates: candidates.length,
    recommendations,
  };
}
