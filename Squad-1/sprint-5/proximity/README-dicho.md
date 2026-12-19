# Bagian Dicho (Sprint 5, Squad 1)

Branch: `sprint-5/squad-1-transport-endpoint`. PR memakai `Closes #21`.
Dikerjakan setelah PR Anastasya (#104) digabung, karena memakai `geo-sql.js`, `validate.js`, `destination.js`, dan `accommodations.js` miliknya.

## Yang saya kerjakan

1. **Indeks dan data demo transportasi**: `sql/02_index_transport.sql`, `sql/04_seed_transport_demo.sql`.
   Indeks GIST memakai ekspresi titik yang sama dengan query, supaya `ST_DWithin` bisa memakai indeks.
2. **Query transportasi terdekat**: `src/proximity/transports.js`, `test/transports.test.js`.
   Pola sama dengan penginapan: `ST_DWithin` untuk menyaring radius, `ST_Distance` untuk mengurutkan, filter `vehicle_type` tanpa membedakan huruf besar/kecil, baris tanpa koordinat tidak ditampilkan.
3. **Endpoint**: `src/proximity/handler.js`, `src/server.js`.
   `GET /api/v1/destinations/{id atau slug}/proximity`, menggabungkan penginapan (Anastasya) dan transportasi. Bentuk respons sama dengan `docs/contoh_respons_api_proximity.json` dan model `apps/mobile/lib/domain/models/proximity.dart`.
4. **Test API dan integrasi**: `test/proximity-api.test.js` (server sungguhan + database palsu), `test/proximity.integration.test.js` (PostgreSQL + PostGIS sungguhan, dilewati bila `DATABASE_URL` tidak diatur).
5. **Pengecekan database**: `sql/05_cek_proximity.sql` (indeks terpasang, hasil query, EXPLAIN indeks GIST).

## Kode status

| Status | Kode error | Kapan |
|---|---|---|
| 200 | – | Berhasil |
| 400 | `INVALID_DESTINATION` | id/slug tidak valid (ditolak sebelum ke database) |
| 400 | `INVALID_PARAMETER` | radius, limit, type, atau filter tidak valid (detail per field) |
| 404 | `DESTINATION_NOT_FOUND` | Destinasi tidak ada atau belum `approved` |
| 404 | `NOT_FOUND` | Rute lain |
| 405 | `METHOD_NOT_ALLOWED` | Method selain GET/OPTIONS |
| 500 | `INTERNAL_ERROR` | Kesalahan server; detail hanya di log |

Tambahan: header CORS (`Access-Control-Allow-Origin: *`) untuk web portal, dan `GET /health`.

## Cara menjalankan

```
psql "<DATABASE_URL>" -f sql/01_index_penginapan.sql
psql "<DATABASE_URL>" -f sql/02_index_transport.sql
psql "<DATABASE_URL>" -f sql/03_seed_penginapan_demo.sql
psql "<DATABASE_URL>" -f sql/04_seed_transport_demo.sql
psql "<DATABASE_URL>" -f sql/05_cek_proximity.sql
npm install
npm test
npm start
```

Lalu buka `http://localhost:3200/api/v1/destinations/tugu-yogyakarta/proximity`.

## Hasil pengujian

- `npm test` tanpa database: 42 lulus, 6 dilewati (test integrasi).
- `npm test` dengan `DATABASE_URL` (PostgreSQL 16 + PostGIS 3.4 di Docker): 48 lulus (21 bagian Anastasya + 27 bagian saya).
- Dicoba lewat browser (`npm start`) dari Tugu Yogyakarta, radius 5000 m: Rental Mobil Tugu (251 m), Rental Motor Malioboro (807 m), Bus Pariwisata Yogyakarta (2.028 m), urut dari yang terdekat. Jeep Parangtritis (±27 km), data tanpa koordinat, dan data Squad 4 di Indramayu/Bogor tidak muncul.
- `?type=transport&vehicle_type=motor` hanya mengembalikan Rental Motor Malioboro; `usulan-warga-sprint-5` (pending) dijawab 404 `DESTINATION_NOT_FOUND`.
- Jarak hasil PostGIS sedikit berbeda dari `docs/contoh_respons_api_proximity.json` (mis. 807 m vs 812 m) karena contoh itu perkiraan; angka di atas hasil database sungguhan.

## Catatan

- Jarak dihitung garis lurus, bukan jarak lewat jalan.
- Data demo masih sedikit, jadi PostgreSQL memilih Seq Scan. `sql/05` mematikan seq scan sementara untuk membuktikan indeks GIST bisa dipakai saat data membesar.
