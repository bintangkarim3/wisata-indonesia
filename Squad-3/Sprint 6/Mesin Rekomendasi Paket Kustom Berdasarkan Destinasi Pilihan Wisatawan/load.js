// Memuat semua data JSON dari folder data/.
import { readFileSync } from "node:fs";

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));

export function loadAll() {
  const areas = read("area.json");
  delete areas._catatan;
  return {
    areas,
    attractions: read("destinasi.json"),
    accommodations: read("penginapan.json"),
    readyPackages: read("paket_siap.json"),
    tiers: read("pax_tier.json"),
    config: read("konfigurasi.json"),
  };
}
