"use strict";

/**
 * File: backend/tests/sos.test.js
 * Tanggung Jawab: Imanuel Julival Lumban Gaol
 * Deskripsi: Uji otomatis logika Haversine pos SAR, trigger SOS, resolve SOS, dan peringatan BMKG.
 */

const assert = require("assert");
const sosService = require("../services/sos.service");
const bmkgService = require("../services/bmkg.service");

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
  // --- Tests: Haversine ---

  test("Haversine menghitung jarak antara dua titik yang sama = 0 km", () => {
    const d = sosService.calculateHaversineKm(-6.2, 106.8, -6.2, 106.8);
    assert.strictEqual(d, 0);
  });

  test("Haversine menghasilkan jarak positif untuk titik berbeda", () => {
    const d = sosService.calculateHaversineKm(-6.2, 106.8, -7.3, 112.7); // Jakarta ke Surabaya
    assert.ok(d > 0, "Jarak harus lebih dari 0");
    assert.ok(d < 1000, "Jarak Jakarta-Surabaya harus kurang dari 1000 km");
  });

  // --- Tests: triggerSosAlert ---

  test("triggerSosAlert membuat entri baru dengan status active", () => {
    sosService.sosAlerts.length = 0; // Reset untuk test bersih
    const alert = sosService.triggerSosAlert({
      userId: "user-001",
      latitude: -7.6069,
      longitude: 110.2043,
      emergencyType: "medical",
      notes: "Kecelakaan motor di dekat Borobudur",
    });
    assert.strictEqual(alert.status, "active");
    assert.strictEqual(alert.user_id, "user-001");
    assert.strictEqual(alert.emergency_type, "medical");
    assert.ok(alert.id, "Harus memiliki id alert");
    assert.ok(alert.created_at, "Harus memiliki created_at");
    assert.ok(alert.nearest_sar_post, "Harus memiliki pos SAR terdekat");
  });

  test("triggerSosAlert mencari pos SAR terdekat berdasarkan koordinat", () => {
    const alert = sosService.triggerSosAlert({
      userId: "user-002",
      latitude: -8.4989,
      longitude: 119.8696,
      emergencyType: "lost",
    });
    assert.strictEqual(
      alert.nearest_sar_post.name,
      "Pos SAR Labuan Bajo",
      "Pos terdekat harus Labuan Bajo untuk koordinat tersebut"
    );
    assert.ok(alert.distance_to_sar_km >= 0);
  });

  // --- Tests: listSosAlerts ---

  test("listSosAlerts filter berdasarkan status active", () => {
    const active = sosService.listSosAlerts({ status: "active" });
    assert.ok(Array.isArray(active));
    assert.ok(active.length >= 1);
    assert.ok(active.every((a) => a.status === "active"));
  });

  test("listSosAlerts tanpa filter mengembalikan semua alert", () => {
    const all = sosService.listSosAlerts();
    assert.ok(Array.isArray(all));
    assert.ok(all.length >= 1);
  });

  // --- Tests: resolveSosAlert ---

  test("resolveSosAlert mengubah status menjadi resolved", () => {
    const alertId = sosService.sosAlerts[0].id;
    const updated = sosService.resolveSosAlert(alertId);
    assert.ok(updated, "Alert harus ditemukan");
    assert.strictEqual(updated.status, "resolved");
    assert.ok(updated.resolved_at, "Harus memiliki resolved_at");
  });

  test("resolveSosAlert mengembalikan null jika ID tidak ditemukan", () => {
    const result = sosService.resolveSosAlert("id-tidak-ada");
    assert.strictEqual(result, null);
  });

  // --- Tests: getBmkgWarnings ---

  test("getBmkgWarnings mengembalikan array peringatan", () => {
    const warnings = bmkgService.getBmkgWarnings({});
    assert.ok(Array.isArray(warnings));
    assert.ok(warnings.length > 0, "Harus ada minimal satu peringatan");
  });

  test("getBmkgWarnings setiap peringatan memiliki level bahaya valid", () => {
    const warnings = bmkgService.getBmkgWarnings({});
    const validLevels = ["WASPADA", "SIAGA", "AWAS"];
    for (const w of warnings) {
      assert.ok(
        validLevels.includes(w.level),
        `Level bahaya ${w.level} harus salah satu dari ${validLevels.join(", ")}`
      );
    }
  });

  test("getBmkgWarnings filter berdasarkan provinsi", () => {
    const baliWarnings = bmkgService.getBmkgWarnings({ province: "Bali" });
    assert.ok(Array.isArray(baliWarnings));
    // Semua hasil filter harus berkaitan dengan Bali
    for (const w of baliWarnings) {
      assert.ok(w.area.toLowerCase() === "bali");
    }
  });

  console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});
