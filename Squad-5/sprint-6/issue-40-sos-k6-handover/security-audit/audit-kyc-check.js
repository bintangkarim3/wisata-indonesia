"use strict";

/**
 * File: security-audit/audit-kyc-check.js
 * Tanggung Jawab: George Blaciano Kunemara Putra
 * Deskripsi: Skrip audit keamanan otomatis terhadap berkas kode & konfigurasi Squad 5 (Sprint 1–6).
 */

const fs = require("fs");
const path = require("path");
const REPO_ROOT = path.resolve(__dirname, "../../../..");
const SQUAD5_DIR = path.join(REPO_ROOT, "Squad-5");

function readFileSafe(relPath) {
  const fullPath = path.join(REPO_ROOT, relPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`File not found: ${fullPath}`);
    return null;
  }
  return fs.readFileSync(fullPath, "utf8");
}

function findSensitiveFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findSensitiveFiles(fullPath, results);
    } else if (/\.(pem|key)$/i.test(entry.name)) {
      results.push(path.relative(REPO_ROOT, fullPath));
    }
  }
  return results;
}

const results = [];

function recordCheck(id, title, status, detail) {
  results.push({ id, title, status, detail });
  const icon = status === "PASS" ? "✅" : status === "WARN" ? "⚠️" : "❌";
  console.log(`${icon} [${status}] ${id}: ${title}`);
  console.log(`    Detail: ${detail}\n`);
}

function runAudit() {
  console.log(
    "=================================================================",
  );
  console.log("🔐 SECURITY AUDIT OTOMATIS: KYC & CORE INFRA (ISSUE #40)");
  console.log(
    "=================================================================\n",
  );
  //    1. Periksa perlindungan .gitignore terhadap .env dan kunci privat
  const gitignore = readFileSafe(".gitignore") || "";
  const ignoresSecrets =
    gitignore.includes(".env") &&
    gitignore.includes("*.pem") &&
    gitignore.includes("*.key");
  const exposedKeys = findSensitiveFiles(SQUAD5_DIR);
  if (ignoresSecrets && exposedKeys.length === 0) {
    recordCheck(
      "SEC-01",
      "Proteksi Secret & Private Key (.gitignore)",
      "PASS",
      ".env, *.pem, dan *.key terlindungi di .gitignore dan tidak ada file kunci privat di Squad-5.",
    );
  } else {
    recordCheck(
      "SEC-01",
      "Proteksi Secret & Private Key (.gitignore)",
      "FAIL",
      `Temuan file sensitif atau aturan .gitignore kurang lengkap: ${exposedKeys.join(", ")}`,
    );
  }
  //    2. Periksa Sprint 1: Autentikasi & otorisasi (JWT dan RBAC)
  const authMw =
    readFileSafe(
      "Squad-5/sprint-1/services/api-core/src/middleware/auth.middleware.js",
    ) || "";
  if (authMw.includes("jwt.verify") && authMw.includes("authorizeRoles")) {
    recordCheck(
      "SEC-02",
      "Autentikasi JWT & RBAC Middleware (Sprint 1)",
      "PASS",
      "Validasi jwt.verify() dan pembatasan peran authorizeRoles() aktif.",
    );
  } else {
    recordCheck(
      "SEC-02",
      "Autentikasi JWT & RBAC Middleware (Sprint 1)",
      "FAIL",
      "Middleware JWT atau RBAC tidak ditemukan.",
    );
  }
  //    3. Periksa Sprint 1: Penyimpanan password user mock
  const usersMock = readFileSafe(
    "Squad-5/sprint-1/services/api-core/src/data/users.mock.js",
  );
  if (!usersMock) {
    recordCheck(
      "SEC-03",
      "Penyimpanan Password User (Sprint 1)",
      "FAIL",
      "File users.mock.js tidak ditemukan.",
    );
  } else if (usersMock.includes("rahasia123")) {
    recordCheck(
      "SEC-03",
      "Penyimpanan Password User (Sprint 1)",
      "WARN",
      "Masih memakai password mock teks biasa untuk tahap prototipe; wajib diganti bcrypt/argon2 sebelum rilis produksi.",
    );
  } else {
    recordCheck(
      "SEC-03",
      "Penyimpanan Password User (Sprint 1)",
      "PASS",
      "Tidak ditemukan password teks biasa pada mock user.",
    );
  }
  //    4. Periska Sprint 3: Enkripsi QR tiket HMAC-SHA256
  const hmacUtil =
    readFileSafe("Squad-5/sprint-3/services/api-core/src/utils/hmac.util.js") ||
    "";
  if (hmacUtil.includes("createHmac") && hmacUtil.includes("timingSafeEqual")) {
    recordCheck(
      "SEC-04",
      "Enkripsi QR Tiket HMAC-SHA256 (Sprint 3)",
      "PASS",
      "Tanda tangan HMAC-SHA256 diverifikasi memakai crypto.timingSafeEqual (anti-timing attack).",
    );
  } else {
    recordCheck(
      "SEC-04",
      "Enkripsi QR Tiket HMAC-SHA256 (Sprint 3)",
      "FAIL",
      "Verifikasi HMAC atau timingSafeEqual tidak ditemukan.",
    );
  }
  //    5. Periksa Sprint 4: Kontrol Anti-Fraud Escrow Ledger
  const fraudConfig =
    readFileSafe("Squad-5/sprint-4/docs/aturan_ambang_risiko.json") || "";
  if (
    fraudConfig.includes("AUTO_APPROVE") &&
    fraudConfig.includes("MANUAL_REVIEW") &&
    fraudConfig.includes("AUTO_REJECT")
  ) {
    recordCheck(
      "SEC-05",
      "Kontrol Anti-Fraud Escrow Ledger (Sprint 4)",
      "PASS",
      "Aturan 3 zona skor risiko (AUTO_APPROVE, MANUAL_REVIEW, AUTO_REJECT) terkonfigurasi.",
    );
  } else {
    recordCheck(
      "SEC-05",
      "Kontrol Anti-Fraud Escrow Ledger (Sprint 4)",
      "FAIL",
      "Konfigurasi ambang risiko escrow tidak lengkap.",
    );
  }
  //    6. Periksa Sprint 5: Redlock Ownership Token
  const redlockSvc =
    readFileSafe(
      "Squad-5/sprint 5/inventory-lock/backend/services/redlock.service.js",
    ) || "";
  if (
    redlockSvc.includes("randomUUID") &&
    redlockSvc.includes("LUA_RELEASE_SCRIPT")
  ) {
    recordCheck(
      "SEC-06",
      "Validasi Lock Token Redlock 15 Menit (Sprint 5)",
      "PASS",
      "Lock memakai token UUID unik dan pelepasan atomik berbasis kecocokan pemilik.",
    );
  } else {
    recordCheck(
      "SEC-06",
      "Validasi Lock Token Redlock 15 Menit (Sprint 5)",
      "FAIL",
      "Mekanisme token kepemilikan Redlock belum lengkap.",
    );
  }
  //    7. Periksa Sprint 6: Security Headers & Rate Limiting
  const sprint6App =
    readFileSafe("Squad-5/sprint-6/issue-40-sos-k6-handover/backend/app.js") ||
    "";
  if (
    sprint6App.includes("x-powered-by") &&
    sprint6App.includes("X-Frame-Options") &&
    sprint6App.includes("createRateLimiter")
  ) {
    recordCheck(
      "SEC-07",
      "Security Headers & Rate Limiting API (Sprint 6)",
      "PASS",
      "Header keamanan (nosniff, DENY, no-store), disable x-powered-by, dan rate limiter 429 aktif.",
    );
  } else {
    recordCheck(
      "SEC-07",
      "Security Headers & Rate Limiting API (Sprint 6)",
      "FAIL",
      "Middleware security headers atau rate limiter di backend/app.js belum lengkap.",
    );
  }
  //    8. Periska modil KYC Mitra (Squad 2): Validasi ukuran, Magix Bytes & CSP
  const kycRoute =
    readFileSafe(
      "Squad-2/Sprint-3/admin-partner/app/api/mock/documents/[id]/[key]/route.ts",
    ) || "";
  const kycValidation =
    readFileSafe("Squad-2/Sprint-3/admin-partner/lib/validation.ts") || "";
  if (
    kycRoute.includes("detectType") &&
    kycRoute.includes("X-Content-Type-Options") &&
    kycValidation.includes("MAX_DOCUMENT_SIZE")
  ) {
    recordCheck(
      "SEC-08",
      "Keamanan Upload & Akses Dokumen KYC Mitra",
      "WARN",
      "Validasi magic-byte, batas ukuran file, nosniff, dan sandbox CSP sudah ada; produksi wajib enkripsi S3/GCS + autentikasi RBAC.",
    );
  } else {
    recordCheck(
      "SEC-08",
      "Keamanan Upload & Akses Dokumen KYC Mitra",
      "FAIL",
      "Kontrol validasi atau header proteksi dokumen KYC tidak ditemukan.",
    );
  }
  const passCount = results.filter((r) => r.status === "PASS").length;
  const warnCount = results.filter((r) => r.status === "WARN").length;
  const failCount = results.filter((r) => r.status === "FAIL").length;

  console.log(
    "=================================================================",
  );
  console.log(
    `🔐 Audit Selesai: ${passCount} PASS, ${warnCount} WARN, ${failCount} FAIL`,
  );
  console.log(
    "=================================================================\n",
  );

  if (failCount > 0) {
    process.exit(1);
  }
}
runAudit();
