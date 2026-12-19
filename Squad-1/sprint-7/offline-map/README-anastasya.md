# Sprint 7 Squad 1: bagian Anastasya

Branch `sprint-7/squad-1-tile-wilayah`. PR pakai `Refs #31` (Issue ditutup lewat PR Roro).

Saya mengerjakan lebih dulu karena file Roro memakai file saya.

| Yang dikerjakan | File |
| --- | --- |
| Kerangka proyek | `package.json`, `.env.example`, `src/db.js`, `src/http-utils.js` |
| Hitung tile: koordinat ke nomor tile, perlebar kotak wilayah, daftar tile per zoom | `src/offline/tile-math.js`, `test/tile-math.test.js` |
| Validasi parameter | `src/offline/validate.js`, `test/validate.test.js` |
| Query wilayah, indeks, data demo | `src/offline/regions.js`, `test/regions.test.js`, `sql/01_index_offline.sql`, `sql/02_seed_offline_demo.sql` |
| Dokumentasi API | `README.md`, file ini, 3 contoh respons di `docs/` |

Lima commit mengikuti urutan tabel, ditambah satu commit kecil untuk baris sprint-7 di `Squad-1/README.md`.

## Cara saya mengeceknya

Diisi setelah dites di laptop saya.

- `npm test` di folder `offline-map`: 29 lulus (hanya branch saya, file Roro belum ada)
- `sql/01` dan `sql/02` dijalankan: berhasil tanpa error, ya
- Query daftar wilayah menghasilkan Manggarai Barat (4 destinasi) dan Sumba Barat Daya (1 destinasi): ya

## Bagian Roro

Pembuat manifest dan pin, handler dan server, test API dan integrasi, pengecekan database, panduan Git. Mulai setelah PR ini digabung.
