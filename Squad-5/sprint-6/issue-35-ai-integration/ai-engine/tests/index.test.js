"use strict";

const assert = require("assert");
const { generateItinerary, getActiveProvider } = require("../src/index");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log("PASS:", name);
    passed++;
  } catch (err) {
    console.log("FAIL:", name, "-", err.message);
    failed++;
  }
}

test("generateItinerary melempar error jika params bukan objek", async () => {
  await assert.rejects(
    generateItinerary(null),
    /params harus berupa objek/
  );
});

test("generateItinerary melempar error jika destination kosong", async () => {
  await assert.rejects(
    generateItinerary({ duration_days: 3 }),
    /destination wajib diisi/
  );
});

test("generateItinerary melempar error jika duration_days di luar rentang", async () => {
  await assert.rejects(
    generateItinerary({ destination: "Bali", duration_days: 0 }),
    /durasi antara 1 dan 7/
  );
  await assert.rejects(
    generateItinerary({ destination: "Bali", duration_days: 8 }),
    /durasi antara 1 dan 7/
  );
});

test("generateItinerary melempar error jika provider tidak didukung", async () => {
  await assert.rejects(
    generateItinerary(
      { destination: "Bali", duration_days: 3 },
      "provider-tidak-valid"
    ),
    /tidak tersedia/
  );
});

test("getActiveProvider mengembalikan string", () => {
  const provider = getActiveProvider();
  assert.ok(typeof provider === "string" && provider.length > 0);
});

console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
process.exit(failed > 0 ? 1 : 0);
