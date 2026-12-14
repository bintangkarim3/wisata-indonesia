// Membuat data/hasil_simulasi_bundle.csv
import { readFileSync, writeFileSync } from "node:fs";
import { createBundle, lodgingPresets } from "./bundle.js";

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const accommodations = read("penginapan_bali.json");
const bundle = createBundle(read("bundle_bali_3h2m.json"), accommodations);

const rows = ["pax,paket,diskon_pct,biaya_kegiatan,biaya_penginapan,harga_per_pax,total_harga"];
for (let pax = 1; pax <= 40; pax++) {
  for (const p of lodgingPresets({ bundle, accommodations, pax })) {
    rows.push([pax, p.paket, p.tier.discount_pct, p.activities_cost, p.lodging_cost, p.price_per_pax, p.total_price].join(","));
  }
}
writeFileSync(new URL("../data/hasil_simulasi_bundle.csv", import.meta.url), rows.join("\n") + "\n");
console.log(`Tersimpan ${rows.length - 1} baris ke data/hasil_simulasi_bundle.csv`);
