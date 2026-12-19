import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createBundle, validateBundle, calculateBundlePrice, lodgingPresets, optionsForNight, resolveChoices } from "../src/bundle.js";

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const accommodations = () => read("penginapan_bali.json");
const sample = () => read("bundle_bali_3h2m.json");

// bundle kecil untuk hitungan manual: 2 hari, 1 malam
const mini = () => ({
  title: "Mini", destination: "Bali", duration_days: 2, margin_pct: 15,
  itinerary: { days: [
    { day: 1, title: "H1", activities: [{ time: "09:00", name: "Tiket", cost: 100000, cost_type: "per_pax" }] },
    { day: 2, title: "H2", activities: [{ time: "09:00", name: "Sarapan", cost: 0, cost_type: "per_pax" }] },
  ] },
  lodging_options: [
    { night: 1, accommodation_id: "x1", is_default: true },
    { night: 1, accommodation_id: "x2" },
  ],
  pax_tiers: [{ min_pax: 1, max_pax: 2, discount_pct: 0 }, { min_pax: 3, max_pax: 5, discount_pct: 5 }],
});
const miniAcc = () => [
  { id: "x1", name: "Homestay X1", destination: "Bali", type: "homestay", local_owned: true, price_per_room_night: 300000, room_capacity: 2 },
  { id: "x2", name: "Hotel X2", destination: "Bali", type: "hotel", local_owned: false, price_per_room_night: 800000, room_capacity: 2 },
];

test("bundle contoh Bali valid dan berstatus draft", () => {
  const b = createBundle(sample(), accommodations());
  assert.equal(b.status, "draft");
  assert.equal(b.duration_days - 1, 2);
});

test("hitungan manual 3 pax, 1 malam homestay (2 kamar)", () => {
  // kegiatan 100.000/pax ; penginapan 2 kamar x 300.000 = 600.000 -> modal per pax 300.000
  // margin 15% = 345.000 ; diskon tier 5% = 327.750 -> dibulatkan 328.000
  const r = calculateBundlePrice({ bundle: mini(), accommodations: miniAcc(), pax: 3 });
  assert.equal(r.lodging_cost, 600000);
  assert.equal(r.cost_per_pax_before_margin, 300000);
  assert.equal(r.price_per_pax, 328000);
  assert.equal(r.total_price, 984000);
});

test("pilihan penginapan mengubah harga, default dipakai jika tidak memilih", () => {
  const def = calculateBundlePrice({ bundle: mini(), accommodations: miniAcc(), pax: 2 });
  const hotel = calculateBundlePrice({ bundle: mini(), accommodations: miniAcc(), pax: 2, choices: { 1: "x2" } });
  assert.equal(def.lodging[0].accommodation_id, "x1");
  assert.ok(hotel.price_per_pax > def.price_per_pax);
});

test("penginapan di luar opsi malam tersebut ditolak", () => {
  assert.throws(
    () => resolveChoices(mini(), miniAcc(), { 1: "ubud-villa-ketut" }),
    /bukan opsi yang tersedia/
  );
});

test("malam tanpa opsi / tanpa default / default ganda terdeteksi", () => {
  const noOpt = sample();
  noOpt.lodging_options = noOpt.lodging_options.filter((o) => o.night !== 2);
  assert.ok(validateBundle(noOpt, accommodations()).some((e) => e.includes("malam ke-2 belum punya opsi")));

  const noDefault = sample();
  noDefault.lodging_options.forEach((o) => delete o.is_default);
  assert.ok(validateBundle(noDefault, accommodations()).some((e) => e.includes("tepat 1 opsi default")));

  const twoDefault = sample();
  twoDefault.lodging_options.filter((o) => o.night === 1).forEach((o) => (o.is_default = true));
  assert.ok(validateBundle(twoDefault, accommodations()).some((e) => e.includes("tepat 1 opsi default")));
});

test("penginapan beda destinasi ditolak", () => {
  const b = sample();
  b.lodging_options[0].accommodation_id = "lombok-homestay-lalu";
  assert.ok(validateBundle(b, accommodations()).some((e) => e.includes("bukan di Bali")));
});

test("penginapan yang tidak ada di daftar ditolak", () => {
  const b = sample();
  b.lodging_options[0].accommodation_id = "tidak-ada";
  assert.ok(validateBundle(b, accommodations()).some((e) => e.includes("tidak ditemukan")));
});

test("duration_days 1 (tanpa malam) ditolak", () => {
  const b = sample();
  b.duration_days = 1;
  assert.ok(validateBundle(b, accommodations()).some((e) => e.includes("minimal 2")));
});

test("filter hanya penginapan lokal menyingkirkan hotel non-lokal", () => {
  const b = sample();
  const all = optionsForNight(b, accommodations(), 2);
  const local = optionsForNight(b, accommodations(), 2, { localOnly: true });
  assert.equal(all.length, 3);
  assert.equal(local.length, 2);
  assert.ok(local.every((a) => a.local_owned));
});

test("preset hemat <= standar <= nyaman", () => {
  const [hemat, standar, nyaman] = lodgingPresets({ bundle: sample(), accommodations: accommodations(), pax: 4 });
  assert.ok(hemat.price_per_pax <= standar.price_per_pax);
  assert.ok(standar.price_per_pax <= nyaman.price_per_pax);
});

test("preset hanya lokal tidak memakai hotel non-lokal", () => {
  const presets = lodgingPresets({ bundle: sample(), accommodations: accommodations(), pax: 4, localOnly: true });
  for (const p of presets) assert.ok(p.lodging.every((l) => l.local_owned));
});

test("pax tidak valid / di luar batas ditolak", () => {
  const args = { bundle: createBundle(sample(), accommodations()), accommodations: accommodations() };
  assert.throws(() => calculateBundlePrice({ ...args, pax: 0 }), /pax harus/);
  assert.throws(() => calculateBundlePrice({ ...args, pax: 41 }), /di luar batas/);
});
