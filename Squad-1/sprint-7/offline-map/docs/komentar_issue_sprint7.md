# Teks komentar Issue Sprint 7 Squad 1 (Offline Map Caching)

Tempel setiap bagian di komentar Issue dan lampirkan screenshot yang disebut. Ganti `#NOMOR_PR` dengan nomor Pull Request masing-masing.

## Bagian Anastasya

Bagian Anastasya sudah selesai dan masuk lewat PR #NOMOR_PR.

Yang dikerjakan:
- Kerangka proyek offline map (Node.js, port 3300).
- Perhitungan tile peta: koordinat ke nomor tile, perluasan kotak wilayah (padding), dan jumlah tile per zoom.
- Validasi parameter `zoom_min`, `zoom_max`, `padding_km`, `limit`, `offset`, `province_id`, dan id wilayah.
- Query daftar wilayah (kabupaten atau kota dengan destinasi approved), kotak wilayah, dan pin destinasi.
- Indeks parsial `idx_destinations_regency_approved` dan data demo kepulauan Manggarai Barat dan Sumba Barat Daya.
- Dokumentasi API dan contoh respons.

Pengujian: `node --test` di bagian ini 29 lulus (screenshot terlampir). Hasil query daftar wilayah di database dari data demo juga terlampir.

## Bagian Roro

Bagian Roro sudah selesai dan masuk lewat PR #NOMOR_PR.

Yang dikerjakan:
- Pembuat manifest paket peta (kotak, daftar tile per zoom, perkiraan ukuran, versi), pin GeoJSON, ETag, dan respons 304.
- Endpoint `GET /api/v1/offline-maps/regions`, `.../{regency_id}/manifest`, dan `.../{regency_id}/destinations` dengan kode 200, 304, 400, 404, 405, 422, 500.
- Test API, test integrasi database, dan `sql/03_cek_offline.sql`.

Pengujian: `npm test` dengan database 62 lulus. `sql/03_cek_offline.sql` menunjukkan wilayah, pin, dan rencana query yang memakai indeks parsial (screenshot terlampir). Contoh `curl` ke manifest Manggarai Barat terlampir.

## Catatan untuk Squad Lead

- Yang dibuat adalah sisi server (API paket peta). Layar unduh dan penyimpanan lokal di aplikasi Flutter belum termasuk.
- Alamat tile di `.env.example` masih contoh. Server tile publik OpenStreetMap melarang unduhan massal, jadi perlu server tile proyek (mis. Mapbox).
- Tanggal Sprint 7 di Issue (2 sampai 16 Februari 2027) berbeda dengan roadmap repo, yang menaruh offline map di Sprint 6 (Issue #31). Mohon konfirmasi nomor Issue dan tanggal yang berlaku.
