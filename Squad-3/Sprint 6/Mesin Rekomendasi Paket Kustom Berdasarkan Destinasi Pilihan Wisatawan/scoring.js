// Skor kecocokan (0-100) antara permintaan wisatawan dan sebuah paket.
export const WEIGHTS = { coverage: 50, precision: 15, budget: 20, duration: 10, interest: 5 };

export function labelFor(score) {
  if (score >= 80) return "Sangat cocok";
  if (score >= 60) return "Cocok";
  return "Alternatif";
}

const rp = (n) => "Rp" + n.toLocaleString("id-ID");

export function scoreTrip({ request, tripAttractions, tripDays, pricePerPax }) {
  const selected = new Set(request.attraction_ids);
  const inTrip = new Set(tripAttractions.map((a) => a.id));
  const matched = [...selected].filter((id) => inTrip.has(id));

  const coverage = matched.length / selected.size;
  const precision = matched.length / inTrip.size;
  const reasons = [];

  // 1. Cakupan destinasi pilihan
  reasons.push(`Mencakup ${matched.length} dari ${selected.size} destinasi pilihan`);

  // 2. Budget
  let budget = 1;
  if (typeof request.budget_per_pax === "number") {
    if (pricePerPax <= request.budget_per_pax) {
      reasons.push(`Harga ${rp(pricePerPax)} per orang, masih dalam budget ${rp(request.budget_per_pax)}`);
    } else {
      budget = Math.max(0, 1 - (pricePerPax - request.budget_per_pax) / request.budget_per_pax);
      reasons.push(`Harga ${rp(pricePerPax)} per orang, melebihi budget ${rp(request.budget_per_pax)}`);
    }
  }

  // 3. Durasi
  const days = tripDays;
  let duration = 1;
  if (Number.isInteger(request.days)) {
    const diff = Math.abs(days - request.days);
    duration = diff === 0 ? 1 : diff === 1 ? 0.5 : 0;
    reasons.push(diff === 0 ? `Durasi ${days} hari sesuai permintaan` : `Durasi ${days} hari (diminta ${request.days} hari)`);
  }

  // 4. Minat
  let interest = 1;
  if (Array.isArray(request.interests) && request.interests.length > 0) {
    const fit = tripAttractions.filter((a) => request.interests.includes(a.category)).length;
    interest = fit / tripAttractions.length;
    reasons.push(`${fit} dari ${tripAttractions.length} kegiatan sesuai minat (${request.interests.join(", ")})`);
  }

  const score =
    coverage * WEIGHTS.coverage + precision * WEIGHTS.precision + budget * WEIGHTS.budget + duration * WEIGHTS.duration + interest * WEIGHTS.interest;

  return {
    score: Math.round(score * 10) / 10,
    coverage_pct: Math.round(coverage * 100),
    precision_pct: Math.round(precision * 100),
    reasons,
  };
}
