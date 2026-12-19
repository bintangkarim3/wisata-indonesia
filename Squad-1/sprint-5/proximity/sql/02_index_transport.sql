-- Sprint 5 · Squad 1 · Indeks spasial untuk tabel transport_services (milik Squad 4)
--
-- Prasyarat: PostGIS aktif dan tabel transport_services sudah dibuat
--            (jalankan dulu "Squad 4/Sprint 1/akomodasi & transportasi.sql").
--
-- Sama seperti sql/01 untuk penginapan: indeks dibuat pada ekspresi titik geography yang
-- SAMA PERSIS dengan query di src/proximity/transports.js (lewat pointGeog('t') di geo-sql.js),
-- supaya ST_DWithin memakai indeks dan tidak memeriksa semua baris.
--
-- Hanya MENAMBAH indeks (tidak mengubah kolom atau data) dan aman dijalankan berulang kali.
--
-- Jalankan:  psql "<DATABASE_URL>" -f sql/02_index_transport.sql

CREATE INDEX IF NOT EXISTS idx_transport_services_geog_gist
  ON transport_services
  USING gist ((ST_SetSRID(ST_MakePoint(longitude::float8, latitude::float8), 4326)::geography))
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
