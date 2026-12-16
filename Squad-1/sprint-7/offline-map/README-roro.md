# Bagian Roro (Sprint 7, Squad 1)

Branch: `sprint-7/squad-1-manifest-endpoint`. PR memakai `Closes #NOMOR_ISSUE`, karena ini bagian terakhir dari Issue.

## Yang saya kerjakan

Saya mulai setelah PR Anastasya digabung, karena file saya memakai `tile-math.js`, `validate.js`, dan `regions.js` darinya.

1. Pembuat manifest dan pin: `src/offline/package-builder.js` dan `test/package-builder.test.js`. Isinya menyusun manifest (kotak wilayah, daftar tile, perkiraan ukuran, versi), pin GeoJSON, ETag, dan pencocokan `If-None-Match`.
2. Endpoint: `src/offline/handler.js` dan `src/server.js`.
3. Test API: `test/offline-api.test.js`.
4. Test integrasi dan pengecekan di database: `test/offline.integration.test.js` dan `sql/03_cek_offline.sql`.
5. Dokumen: file ini, `docs/PANDUAN-GIT-SPRINT7.md`, dan `docs/komentar_issue_sprint7.md`.

Lima commit di branch ini mengikuti urutan itu.

## Cara menjalankan

Jalankan SQL 01 dan 02 di database yang sudah berisi skema Squad 1, lalu:

```
npm install
npm start
```

Server jalan di port 3300. Contoh:

```
curl.exe "http://localhost:3300/api/v1/offline-maps/regions/5315/manifest"
```

## Cara saya mengeceknya

Bagian ini diisi setelah dites di laptop saya:

- `npm test` tanpa database: 55 lulus, 7 dilewati.
- `npm test` dengan `DATABASE_URL`: 62 lulus, 0 dilewati.
- `sql/03_cek_offline.sql`: 2 wilayah (Manggarai Barat 4 destinasi, Sumba Barat Daya 1 destinasi), 4 pin untuk Manggarai Barat, dan baris "pending ikut terhitung" = 0.
- Rencana query (EXPLAIN) memuat `idx_destinations_regency_approved`: ya (Index Scan using idx_destinations_regency_approved, kondisi regency_id = 5315).
- `curl.exe` ke manifest Manggarai Barat: 311 tile, 5,9 MB.
