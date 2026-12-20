"use strict";

const assert = require("assert");
const path = require("path");
const fs = require("fs");

// Set DB_FILE ke file test sebelum import modules
process.env.DB_FILE = path.join(__dirname, "../data/test-itineraries.json");
process.env.PORT = "3099";

// Hapus file test DB jika ada dari run sebelumnya
const testDbPath = path.join(__dirname, "../data/test-itineraries.json");
if (fs.existsSync(testDbPath)) {
  fs.unlinkSync(testDbPath);
}

const itineraryService = require("../services/itineraryService");
const Itinerary = require("../models/Itinerary");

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

async function runTests() {
  // --- Tests: validateInput ---

  test("validateInput menerima input yang valid", () => {
    const result = itineraryService.validateInput({
      destination: "Bali",
      duration_days: 3,
      preferences: ["alam"],
      budget_level: "menengah",
    });
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.normalized.destination, "Bali");
    assert.strictEqual(result.normalized.duration_days, 3);
  });

  test("validateInput tolak destination kosong", () => {
    const result = itineraryService.validateInput({
      duration_days: 3,
    });
    assert.strictEqual(result.valid, false);
    assert.ok(result.error.includes("destination"));
  });

  test("validateInput tolak duration_days di luar rentang", () => {
    const r1 = itineraryService.validateInput({ destination: "Bali", duration_days: 0 });
    assert.strictEqual(r1.valid, false);
    const r2 = itineraryService.validateInput({ destination: "Bali", duration_days: 8 });
    assert.strictEqual(r2.valid, false);
  });

  test("validateInput tolak budget_level tidak valid", () => {
    const result = itineraryService.validateInput({
      destination: "Bali",
      duration_days: 3,
      budget_level: "gratis",
    });
    assert.strictEqual(result.valid, false);
    assert.ok(result.error.includes("budget_level"));
  });

  // --- Tests: Itinerary model ---

  test("Itinerary.create menyimpan dan mengembalikan record", () => {
    const record = Itinerary.create({
      itinerary_id: "ai-test-001",
      user_id: "user-1",
      destination: "Lombok",
      duration_days: 2,
      preferences: ["pantai"],
      budget_level: "hemat",
      generated_itinerary: { test: true },
      status: "completed",
    });
    assert.strictEqual(record.destination, "Lombok");
    assert.strictEqual(record.itinerary_id, "ai-test-001");
    assert.ok(record.id, "Harus memiliki id");
    assert.ok(record.created_at, "Harus memiliki created_at");
  });

  test("Itinerary.findById mengembalikan record yang sesuai", () => {
    const created = Itinerary.create({
      itinerary_id: "ai-test-002",
      user_id: "user-2",
      destination: "Yogyakarta",
      duration_days: 1,
      preferences: [],
      budget_level: "menengah",
      generated_itinerary: { test: true },
      status: "completed",
    });
    const found = Itinerary.findById(created.id);
    assert.ok(found, "Record harus ditemukan");
    assert.strictEqual(found.destination, "Yogyakarta");
  });

  test("Itinerary.findById mengembalikan null jika tidak ditemukan", () => {
    const found = Itinerary.findById("tidak-ada");
    assert.strictEqual(found, null);
  });

  test("Itinerary.findAll mengembalikan semua record", () => {
    const records = Itinerary.findAll();
    assert.ok(Array.isArray(records));
    assert.ok(records.length >= 2, "Harus minimal 2 record dari test sebelumnya");
  });

  // --- Tests: getAllItineraries dengan filter ---

  test("getAllItineraries filter berdasarkan destination", () => {
    const result = itineraryService.getAllItineraries({ destination: "Lombok" });
    assert.ok(Array.isArray(result.data));
    assert.ok(result.data.length >= 1);
    assert.ok(result.data.every((r) => r.destination === "Lombok"));
  });

  test("getAllItineraries paginasi berfungsi", () => {
    const result = itineraryService.getAllItineraries({ page: 1, limit: 1 });
    assert.strictEqual(result.data.length, 1);
    assert.strictEqual(result.page, 1);
    assert.strictEqual(result.limit, 1);
    assert.ok(result.total >= 1);
  });

  // --- Tests: generateItineraryService ---

  test("generateItineraryService melempar error jika input tidak valid", async () => {
    await assert.rejects(
      itineraryService.generateItineraryService({ duration_days: 3 }),
      /destination/
    );
  });

  test("generateItineraryService melempar error jika provider tidak didukung", async () => {
    await assert.rejects(
      itineraryService.generateItineraryService(
        { destination: "Bali", duration_days: 3 },
        "provider-tidak-valid"
      ),
      /AI_CONFIG_ERROR/
    );
  });

  await new Promise((resolve) => setTimeout(resolve, 100));

  console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});
