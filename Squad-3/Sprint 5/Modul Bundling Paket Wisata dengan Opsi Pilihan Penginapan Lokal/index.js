// Demo: node src/index.js
import { readFileSync } from "node:fs";
import { createBundle, lodgingPresets, calculateBundlePrice } from "./bundle.js";

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const accommodations = read("penginapan_bali.json");
const bundle = createBundle(read("bundle_bali_3h2m.json"), accommodations);
const rp = (n) => "Rp" + n.toLocaleString("id-ID");

console.log(`Bundle: ${bundle.title} (status ${bundle.status})\n`);

for (const pax of [2, 5, 8]) {
  console.log(`== ${pax} orang ==`);
  for (const p of lodgingPresets({ bundle, accommodations, pax })) {
    console.log(`${p.paket.padEnd(8)} | tier -${p.tier.discount_pct}% | penginapan ${rp(p.lodging_cost).padStart(11)} | per pax ${rp(p.price_per_pax).padStart(11)} | total ${rp(p.total_price)}`);
  }
}

console.log("\n== 4 orang, hanya penginapan lokal ==");
for (const p of lodgingPresets({ bundle, accommodations, pax: 4, localOnly: true })) {
  console.log(`${p.paket.padEnd(8)} | per pax ${rp(p.price_per_pax)} | total ${rp(p.total_price)}`);
}

console.log("\n== Pilihan manual: malam 1 villa, malam 2 default, 6 orang ==");
const r = calculateBundlePrice({ bundle, accommodations, pax: 6, choices: { 1: "ubud-villa-ketut" } });
for (const l of r.lodging) console.log(`malam ${l.night}: ${l.name} x${l.rooms} kamar = ${rp(l.cost)}`);
console.log(`per pax ${rp(r.price_per_pax)} | total ${rp(r.total_price)}`);
