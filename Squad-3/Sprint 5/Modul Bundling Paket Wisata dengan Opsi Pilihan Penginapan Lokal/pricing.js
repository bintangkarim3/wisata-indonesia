// Tier harga berdasarkan jumlah peserta (pax). Sama dengan aturan di Sprint 4.

export const ROUND_TO = 1000;

export function validateTiers(tiers) {
  const errors = [];
  if (!Array.isArray(tiers) || tiers.length === 0) return ["pax tier tidak boleh kosong"];

  const sorted = [...tiers].sort((a, b) => a.min_pax - b.min_pax);
  sorted.forEach((t, i) => {
    if (!Number.isInteger(t.min_pax) || !Number.isInteger(t.max_pax) || t.min_pax < 1 || t.max_pax < t.min_pax) {
      errors.push(`tier ke-${i + 1}: rentang pax tidak valid (${t.min_pax}-${t.max_pax})`);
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

export function findTier(pax, tiers) {
  return tiers.find((t) => pax >= t.min_pax && pax <= t.max_pax) || null;
}
