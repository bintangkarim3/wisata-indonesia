# 🔐 Laporan Security Audit KYC & Infrastruktur NusantaraGo (Issue #40)

**Auditor:** George Blaciano Kunemara Putra (Squad 5 Lead)  
**Tanggal Audit:** 20 Desember 2026  
**Skrip Otomatis:** `security-audit/audit-kyc-check.js` (`npm run audit`)  
**Ringkasan Hasil:** **`6 PASS` | `2 WARN` (Rekomendasi Hardening Produksi) | `0 FAIL`**

---

## 1. Ruang Lingkup Audit

1. **Keamanan Dokumen KYC/KYB Mitra (Squad 2):** Validasi unggah dokumen legalitas (KTP/NIB/SK), deteksi magic-byte file, pembatasan ukuran file, dan header proteksi respons dokumen.
2. **Keamanan Core Infrastructure Squad 5 (Sprint 1–6):**
   - Manajemen rahasia dan kunci privat pada `.gitignore` (`.env`, `*.pem`, `*.key`).
   - Autentikasi JWT & otorisasi berbasis peran (RBAC) pada `Sprint 1`.
   - Integritas tanda tangan digital QR Code e-tiket HMAC-SHA256 (`Sprint 3`).
   - Ambang skor risiko transaksi anti-fraud Escrow Ledger (`Sprint 4`).
   - Validasi kepemilikan lock token Redlock 15 menit (`Sprint 5`).
   - Security headers & rate limiting API pada layanan SOS/Audit (`Sprint 6`).

---

## 2. Matriks Hasil Audit Keamanan (Output `npm run audit`)

| Kode     | Aspek Pemeriksaan                                 | Status   | Temuan & Verifikasi Teknis                                                                                                                                                                                                                                 |
| -------- | ------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SEC-01` | Proteksi Secret & Private Key (`.gitignore`)      | **PASS** | `.env`, `*.pem`, dan `*.key` terlindungi di `.gitignore` dan tidak ada file kunci privat di direktori `Squad-5`.                                                                                                                                           |
| `SEC-02` | Autentikasi JWT & RBAC Middleware (`Sprint 1`)    | **PASS** | Validasi `jwt.verify()` dan pembatasan peran `authorizeRoles()` aktif di `Squad-5/sprint-1/services/api-core/src/middleware/auth.middleware.js`.                                                                                                           |
| `SEC-03` | Penyimpanan Password User (`Sprint 1`)            | **WARN** | `users.mock.js` masih memakai password mock teks biasa (`rahasia123`) untuk tahap prototipe; wajib diganti hash `bcrypt`/`argon2` sebelum rilis produksi.                                                                                                  |
| `SEC-04` | Enkripsi QR Tiket HMAC-SHA256 (`Sprint 3`)        | **PASS** | Tanda tangan HMAC-SHA256 diverifikasi menggunakan `crypto.timingSafeEqual` (anti-_timing attack_) di `Squad-5/sprint-3/services/api-core/src/utils/hmac.util.js`.                                                                                          |
| `SEC-05` | Kontrol Anti-Fraud Escrow Ledger (`Sprint 4`)     | **PASS** | Aturan 3 zona skor risiko (`AUTO_APPROVE`, `MANUAL_REVIEW`, `AUTO_REJECT`) terkonfigurasi di `Squad-5/sprint-4/docs/aturan_ambang_risiko.json`.                                                                                                            |
| `SEC-06` | Validasi Lock Token Redlock 15 Menit (`Sprint 5`) | **PASS** | Lock memakai token UUID unik (`randomUUID`) dan pelepasan atomik berbasis kecocokan pemilik (`LUA_RELEASE_SCRIPT`) di `Squad-5/sprint 5/inventory-lock/backend/services/redlock.service.js`.                                                               |
| `SEC-07` | Security Headers & Rate Limiting API (`Sprint 6`) | **PASS** | Header keamanan (`nosniff`, `DENY`, `no-store`), `app.disable("x-powered-by")`, dan rate limiter `429` (`createRateLimiter`) aktif di `Squad-5/sprint-6/issue-40-sos-k6-handover/backend/app.js`.                                                          |
| `SEC-08` | Keamanan Upload & Akses Dokumen KYC Mitra         | **WARN** | Validasi magic-byte (`detectType`), batas ukuran file (`MAX_DOCUMENT_SIZE`), `X-Content-Type-Options: nosniff`, dan CSP sandbox sudah ada di modul Squad 2; rilis produksi wajib memakai enkripsi Cloud Storage (S3/GCS) + autentikasi RBAC admin/pemilik. |

---

## 3. Bukti Eksekusi Terminal

```text
> sos-k6-audit-backend@1.0.0 audit
> node ../security-audit/audit-kyc-check.js

🔐 SECURITY AUDIT OTOMATIS: KYC & CORE INFRA (ISSUE #40)
✅ [PASS] SEC-01: Proteksi Secret & Private Key (.gitignore)
✅ [PASS] SEC-02: Autentikasi JWT & RBAC Middleware (Sprint 1)
⚠️ [WARN] SEC-03: Penyimpanan Password User (Sprint 1)
✅ [PASS] SEC-04: Enkripsi QR Tiket HMAC-SHA256 (Sprint 3)
✅ [PASS] SEC-05: Kontrol Anti-Fraud Escrow Ledger (Sprint 4)
✅ [PASS] SEC-06: Validasi Lock Token Redlock 15 Menit (Sprint 5)
✅ [PASS] SEC-07: Security Headers & Rate Limiting API (Sprint 6)
⚠️ [WARN] SEC-08: Keamanan Upload & Akses Dokumen KYC Mitra

🔐 Audit Selesai: 6 PASS, 2 WARN, 0 FAIL
```

---

## 4. Rencana Mitigasi Sebelum Rilis Produksi (Rekomendasi)

1. **Enkripsi Dokumen Sensitif KYC (`SEC-08`):** Memindahkan dokumen KTP/NIB/SK dari penyimpanan mock lokal ke Object Storage (S3/GCS) terenkripsi dengan _signed URL_ berdurasi pendek yang hanya bisa diakses Kurator Admin terautentikasi.
2. **Hashing Kredensial & Fail-Fast Secret (`SEC-03`):** Mengganti akun mock dengan database PostgreSQL yang menyimpan hash password (`bcrypt`/`argon2`), serta mewajibkan `JWT_SECRET` dan `HMAC_TICKET_SECRET` disuntikkan via _secrets manager_ tanpa nilai fallback default saat `NODE_ENV=production`.
3. **Rate Limiting Terdistribusi (`SEC-07`):** Mengganti penyimpanan `Map` in-memory pada `createRateLimiter` menjadi store Redis agar pembatasan trafik tetap sinkron ketika backend dijalankan di beberapa server sekaligus.
