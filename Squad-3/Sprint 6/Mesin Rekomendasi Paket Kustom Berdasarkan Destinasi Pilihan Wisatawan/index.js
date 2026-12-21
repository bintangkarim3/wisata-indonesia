// Demo: node src/index.js
import { recommend } from "./recommend.js";
import { loadAll } from "./load.js";

const data = loadAll();
const rp = (n) => "Rp" + n.toLocaleString("id-ID");

function tampil(judul, request) {
  const r = recommend(request, data);
  console.log(`\n=== ${judul} ===`);
  console.log(`${request.pax} orang, ${request.attraction_ids.length} destinasi pilihan${request.budget_per_pax ? `, budget ${rp(request.budget_per_pax)}/orang` : ""}${request.local_only ? ", penginapan lokal saja" : ""}`);
  for (const x of r.recommendations) {
    console.log(`#${x.rank} [${x.source}] ${x.title} | skor ${x.score} (${x.label}) | cakupan ${x.coverage_pct}% | ${rp(x.price.price_per_pax)}/orang | total ${rp(x.price.total_price)}`);
    if (x.missing_destinations.length) console.log(`    belum termasuk: ${x.missing_destinations.join(", ")}`);
  }
}

tampil("Skenario 1: suka alam & budaya Ubud", {
  attraction_ids: ["ubud-monkey-forest", "tegalalang-rice-terrace", "pura-tirta-empul", "kintamani-batur-view"],
  pax: 4, budget_per_pax: 2500000, days: 3,
});

tampil("Skenario 2: campuran pantai, kuliner, dan budaya", {
  attraction_ids: ["pantai-kuta-sunset", "jimbaran-seafood", "uluwatu-kecak", "ubud-cooking-class", "tanah-lot-sunset"],
  pax: 2, budget_per_pax: 3000000, interests: ["pantai", "kuliner"], local_only: true,
});

tampil("Skenario 3: rombongan 10 orang, budget ketat", {
  attraction_ids: ["pantai-pandawa", "uluwatu-kecak", "seminyak-beach-club"],
  pax: 10, budget_per_pax: 1000000, level: "hemat",
});
