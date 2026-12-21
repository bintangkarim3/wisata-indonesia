// Membuat data/hasil_simulasi_rekomendasi.csv dari beberapa skenario wisatawan.
import { writeFileSync } from "node:fs";
import { recommend } from "./recommend.js";
import { loadAll } from "./load.js";

const data = loadAll();

export const SKENARIO = [
  { nama: "S1 Alam & budaya Ubud (4 org)", req: { attraction_ids: ["ubud-monkey-forest", "tegalalang-rice-terrace", "pura-tirta-empul", "kintamani-batur-view"], pax: 4, budget_per_pax: 2500000, days: 3 } },
  { nama: "S2 Pantai & sunset (2 org)", req: { attraction_ids: ["pantai-pandawa", "uluwatu-kecak", "pantai-kuta-sunset"], pax: 2, budget_per_pax: 2500000 } },
  { nama: "S3 Campuran, penginapan lokal (2 org)", req: { attraction_ids: ["pantai-kuta-sunset", "jimbaran-seafood", "uluwatu-kecak", "ubud-cooking-class", "tanah-lot-sunset"], pax: 2, budget_per_pax: 3000000, interests: ["pantai", "kuliner"], local_only: true } },
  { nama: "S4 Rombongan 10 org, budget ketat", req: { attraction_ids: ["pantai-pandawa", "uluwatu-kecak", "seminyak-beach-club"], pax: 10, budget_per_pax: 1000000, level: "hemat" } },
  { nama: "S5 Satu destinasi (day trip, 2 org)", req: { attraction_ids: ["tanah-lot-sunset"], pax: 2 } },
  { nama: "S6 Persis paket Klasik (6 org)", req: { attraction_ids: ["ubud-monkey-forest", "tegalalang-rice-terrace", "pura-tirta-empul", "kintamani-batur-view", "tanah-lot-sunset", "pantai-kuta-sunset", "uluwatu-kecak", "krisna-oleh-oleh"], pax: 6, days: 4 } },
  { nama: "S7 Kuliner & belanja (3 org)", req: { attraction_ids: ["ubud-cooking-class", "jimbaran-seafood", "krisna-oleh-oleh"], pax: 3, interests: ["kuliner", "belanja"] } },
  { nama: "S8 Banyak destinasi (8 org, nyaman)", req: { attraction_ids: ["ubud-monkey-forest", "tegenungan-waterfall", "pura-tirta-empul", "tanah-lot-sunset", "seminyak-beach-club", "uluwatu-kecak", "sanur-sunrise-bike", "krisna-oleh-oleh"], pax: 8, level: "nyaman" } },
];

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("simulasi.js")) {
  const rows = ["skenario,pax,jumlah_destinasi,rank,sumber,paket,skor,cakupan_pct,harga_per_pax,total_harga"];
  for (const s of SKENARIO) {
    const r = recommend(s.req, data);
    for (const x of r.recommendations) {
      rows.push([`"${s.nama}"`, s.req.pax, s.req.attraction_ids.length, x.rank, x.source, `"${x.title}"`, x.score, x.coverage_pct, x.price.price_per_pax, x.price.total_price].join(","));
    }
  }
  writeFileSync(new URL("../data/hasil_simulasi_rekomendasi.csv", import.meta.url), rows.join("\n") + "\n");
  console.log(`Tersimpan ${rows.length - 1} baris ke data/hasil_simulasi_rekomendasi.csv`);
}
