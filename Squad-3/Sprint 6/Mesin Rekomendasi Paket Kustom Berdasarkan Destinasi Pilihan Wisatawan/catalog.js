// Validasi data destinasi.
export const CATEGORIES = ["alam", "budaya", "pantai", "kuliner", "belanja", "petualangan"];

export function validateAttractions(list, areas = {}) {
  const errors = [];
  const seen = new Set();
  for (const a of list) {
    const l = a.id || "(tanpa id)";
    if (!a.id) errors.push("destinasi tanpa id");
    if (seen.has(a.id)) errors.push(`${l}: id ganda`);
    seen.add(a.id);
    if (!a.name) errors.push(`${l}: name wajib diisi`);
    if (!a.destination) errors.push(`${l}: destination wajib diisi`);
    if (!a.area) errors.push(`${l}: area wajib diisi`);
    else if (!areas[a.area]) errors.push(`${l}: area ${a.area} belum punya koordinat`);
    if (!CATEGORIES.includes(a.category)) errors.push(`${l}: category harus salah satu dari ${CATEGORIES.join(", ")}`);
    if (typeof a.duration_hours !== "number" || a.duration_hours <= 0) errors.push(`${l}: duration_hours harus > 0`);
    if (typeof a.cost !== "number" || a.cost < 0) errors.push(`${l}: cost harus >= 0`);
  }
  return errors;
}
