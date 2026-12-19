# 🛡️ Sprint 6 · Issue #40 — SOS BMKG/SAR, Load Testing K6, Security Audit KYC & Handover PO

**Issue:** [#40 — SOS BMKG/SAR, Load Testing K6, Security Audit KYC & Handover Resmi ke PO](https://github.com/pustahalab/wisata-indonesia/issues/40)  
**Target Selesai & Handover Final:** **22 Desember 2026**  
**Product Owner:** Denny J.C. Sihombing  
**Port Layanan Backend SOS & Audit:** `3004` *(agar tidak bentrok dengan layanan Sprint 5 di port 3001, 3002, 3003)*

---

## 👥 Pembagian Tugas 2 Orang (Imanuel & George)

### 1️⃣ Imanuel Julival Lumban Gaol — *Tombol Darurat SOS, Posko SAR Terdekat & Peringatan BMKG*
**Fokus:** Layanan darurat SOS wisatawan (kirim koordinat GPS, cari kantor SAR/Polsek terdekat dengan Haversine, serta pantau peringatan cuaca/bencana BMKG) beserta unit test dan halaman demo tombol SOS.

| Berkas Tanggung Jawab | Keterangan | Status |
|---|---|---|
| `backend/data/sarPosts.mock.js` | Data simulasi pos SAR, Polsek, & posko wisata beserta koordinat GPS (`lat`, `lng`) dan nomor kontak | 📝 Kerangka TODO |
| `backend/services/bmkg.service.js` | Pengambil/simulasi peringatan dini cuaca & gempa BMKG berdasarkan wilayah/koordinat | 📝 Kerangka TODO |
| `backend/services/sos.service.js` | Hitung jarak Haversine ke pos SAR terdekat, simpan laporan SOS (`ACTIVE`/`RESOLVED`) | 📝 Kerangka TODO |
| `backend/controllers/sos.controller.js` | Handler endpoint `POST /trigger`, `GET /alerts`, `PATCH /:id/resolve`, `GET /bmkg/warnings` | 📝 Kerangka TODO |
| `backend/routes/sos.routes.js` | Router API `/api/v1/sos` dan `/api/v1/bmkg` | 📝 Kerangka TODO |
| `backend/tests/sos.test.js` | Pengujian otomatis layanan SOS & BMKG | 📝 Kerangka TODO |
| `frontend/sos-demo.html` | Simulasi visual Tombol SOS Darurat, deteksi pos SAR terdekat, & banner peringatan BMKG | 📝 Kerangka TODO |

---

### 2️⃣ George Blaciano Kunemara Putra — *Core Server, Load Testing K6 (2.000 VUs), Security Audit KYC & Handover PO*
**Fokus:** Integrasi server Express + middleware keamanan dasar, skrip uji beban K6 (`2.000 VUs`), audit keamanan KYC & infrastruktur Squad 5, serta penyusunan berkas serah terima resmi ke Product Owner.

| Berkas Tanggung Jawab | Keterangan | Status |
|---|---|---|
| `backend/app.js` & `backend/server.js` | Setup Express di port `3004`, header keamanan dasar, rate limiter sederhana, & `/health` | 📝 Kerangka TODO |
| `load-test/k6-nusantarago-2000vus.js` | Skrip K6 simulasi **2.000 VUs**, target latency **$p(95) < 800\text{ ms}$** & **500 req/s** | 📝 Kerangka TODO |
| `load-test/node-load-benchmark.js` | Runner benchmark HTTP berbasis Node.js (alternatif lokal jika `k6` CLI belum terpasang) | 📝 Kerangka TODO |
| `security-audit/audit-kyc-check.js` | Skrip audit otomatis keamanan kode/konfigurasi Squad 5 (cek secret, JWT/HMAC, validasi) | 📝 Kerangka TODO |
| `security-audit/LAPORAN_SECURITY_AUDIT_KYC.md` | Laporan hasil audit keamanan dokumen KYC mitra & kontrol keamanan NusantaraGo | 📝 Kerangka TODO |
| `handover/BERITA_ACARA_HANDOVER_PO.md` | Dokumen resmi Berita Acara Penerimaan Produk (*Product Acceptance Sign-off*) untuk PO | 📝 Kerangka TODO |
| `handover/PANDUAN_DEMO_FINAL_PO.md` | Rundown & skrip demo komprehensif seluruh modul Squad 5 (Sprint 1–6) | 📝 Kerangka TODO |

---

## 📁 Struktur Direktori

```text
issue-40-sos-k6-handover/
├── README.md
├── .env.example
├── backend/
│   ├── package.json
│   ├── app.js                            (George)
│   ├── server.js                         (George)
│   ├── data/
│   │   └── sarPosts.mock.js              (Imanuel)
│   ├── services/
│   │   ├── bmkg.service.js               (Imanuel)
│   │   └── sos.service.js                (Imanuel)
│   ├── controllers/
│   │   └── sos.controller.js             (Imanuel)
│   ├── routes/
│   │   └── sos.routes.js                 (Imanuel)
│   └── tests/
│       └── sos.test.js                   (Imanuel)
├── frontend/
│   └── sos-demo.html                     (Imanuel)
├── load-test/
│   ├── k6-nusantarago-2000vus.js         (George)
│   └── node-load-benchmark.js            (George)
├── security-audit/
│   ├── audit-kyc-check.js                (George)
│   └── LAPORAN_SECURITY_AUDIT_KYC.md     (George)
└── handover/
    ├── BERITA_ACARA_HANDOVER_PO.md       (George)
    └── PANDUAN_DEMO_FINAL_PO.md          (George)
```

---

## 🔌 Rancangan Kontrak API (Issue #40)

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/health` | Cek status server SOS & Security Middleware |
| `POST` | `/api/v1/sos/trigger` | Mengirim sinyal darurat + GPS (`latitude`, `longitude`) & mengembalikan pos SAR terdekat |
| `GET` | `/api/v1/sos/alerts` | Melihat daftar sinyal SOS yang masuk |
| `PATCH` | `/api/v1/sos/:id/resolve` | Menandai insiden SOS telah ditangani |
| `GET` | `/api/v1/bmkg/warnings` | Mengambil peringatan dini cuaca / bencana BMKG |
