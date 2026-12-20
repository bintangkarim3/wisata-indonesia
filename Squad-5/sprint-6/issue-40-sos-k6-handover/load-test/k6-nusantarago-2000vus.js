/**
 * File: load-test/k6-nusantarago-2000vus.js
 * Tanggung Jawab: George Blaciano Kunemara Putra
 * Deskripsi: Skrip Load Testing K6 resmi hingga 2.000 Virtual Users (VUs)
 * Target Arsitektur (Bagian 7):
 * - Latency p(95) < 800 ms
 * - Throughput tinggi tanpa error rate (>99% sukses) dan tanpa overselling
 */

// TODO (George):
// ========================================================
//  1. Impor 'http', 'check', 'sleep' dari 'k6'
// ========================================================

import http from "k6/http";
import { check, sleep } from "k6";

// Alamat layanan backend yang diuji (bisa dioverride via flag -e di K6)
const BASE_URL = __ENV.BASE_URL || "http://localhost:3004";
const LOCK_BASE_URL = __ENV.LOCK_BASE_URL || "http://localhost:3004";

// 2. Definisikan stages ramp-up menuju 2.000 VUs & thresholds p(95)<800
export const options = {
  stages: [
    { duration: "15s", target: 500 }, // Ramp-up ke 200 user bersamaan
    { duration: "30s", target: 1000 }, // Naik ke 1000 user bersamaan
    { duration: "45s", target: 2000 }, // Puncak beban 2000 user bersamaan
    { duration: "15s", target: 0 }, // Cooling down 0 user bersamaan
  ],
  thresholds: {
    http_req_duration: ["p(95)<800"], // 95% permintaan harus < 800ms
    http_req_failed: ["rate<0.01"], // <1% permintaan gagal
  },
};

// 3. Definisikan skenario uji endpoint (Health, Inventory Lock, & SOS/BMKG)
export default function () {
  // Uji endpoint Health server Sprint 6 - Issue #40
  const healthRes = http.get(`${BASE_URL}/health`);
  check(healthRes, {
    "SOS health status 200": (r) => r.status === 200,
  });

  // Uji endpoint Inventory Lock Sprint 5 kalau server port 3003 ikut nyala
  if (__ENV.INCLUDE_LOCK_TEST === "true") {
    const invRes = http.get(`${LOCK_BASE_URL}/api/v1/inventory`);
    check(invRes, {
      "Inventory Lock status 200": (r) => r.status === 200,
    });
  }

  sleep(1); // Simulasi jeda 1 detik antar permintaan
}
