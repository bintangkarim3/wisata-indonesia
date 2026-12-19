-- Sprint 5 · Squad 1 · Pengecekan langsung di database (bukti untuk Issue #21)
--
-- Prasyarat: sql/01 s.d. sql/04 sudah dijalankan.
-- Skrip ini HANYA MEMBACA data (tidak mengubah apa pun).
--
-- Jalankan:  psql "<DATABASE_URL>" -f sql/05_cek_proximity.sql
-- Screenshot hasil bagian 2, 3, dan 4 untuk komentar Issue #21.

\echo '== 1. Indeks GIST proximity terpasang =='
SELECT tablename, indexname
FROM pg_indexes
WHERE indexname IN ('idx_accommodations_geog_gist', 'idx_transport_services_geog_gist')
ORDER BY tablename;

\echo '== 2. Transportasi terdekat dari Tugu Yogyakarta (radius 5000 m) =='
WITH origin AS (
  SELECT coordinates::geography AS geog FROM destinations WHERE slug = 'tugu-yogyakarta'
)
SELECT
  t.service_name,
  t.vehicle_type,
  t.base_price,
  t.price_unit,
  ROUND(ST_Distance(ST_SetSRID(ST_MakePoint(t.longitude::float8, t.latitude::float8), 4326)::geography, o.geog)::numeric, 1) AS jarak_m
FROM transport_services t
CROSS JOIN origin o
WHERE t.latitude IS NOT NULL AND t.longitude IS NOT NULL
  AND ST_DWithin(ST_SetSRID(ST_MakePoint(t.longitude::float8, t.latitude::float8), 4326)::geography, o.geog, 5000)
ORDER BY jarak_m;

\echo '== 3. Penginapan terdekat dari Tugu Yogyakarta (radius 5000 m) =='
WITH origin AS (
  SELECT coordinates::geography AS geog FROM destinations WHERE slug = 'tugu-yogyakarta'
)
SELECT
  a.name,
  a.accommodation_type,
  ROUND(ST_Distance(ST_SetSRID(ST_MakePoint(a.longitude::float8, a.latitude::float8), 4326)::geography, o.geog)::numeric, 1) AS jarak_m
FROM accommodations a
CROSS JOIN origin o
WHERE a.latitude IS NOT NULL AND a.longitude IS NOT NULL
  AND ST_DWithin(ST_SetSRID(ST_MakePoint(a.longitude::float8, a.latitude::float8), 4326)::geography, o.geog, 5000)
ORDER BY jarak_m;

\echo '== 4. EXPLAIN: apakah indeks GIST dipakai? =='
\echo '   Data demo masih sedikit, jadi PostgreSQL biasanya memilih membaca seluruh tabel (Seq Scan).'
\echo '   enable_seqscan dimatikan SEMENTARA (hanya di sesi ini) untuk membuktikan indeks BISA dipakai:'
\echo '   cari tulisan "Index Scan using idx_transport_services_geog_gist" atau "Bitmap Index Scan".'
SET enable_seqscan = off;
EXPLAIN (COSTS OFF)
WITH origin AS (
  SELECT coordinates::geography AS geog FROM destinations WHERE slug = 'tugu-yogyakarta'
)
SELECT t.service_name
FROM transport_services t
CROSS JOIN origin o
WHERE t.latitude IS NOT NULL AND t.longitude IS NOT NULL
  AND ST_DWithin(ST_SetSRID(ST_MakePoint(t.longitude::float8, t.latitude::float8), 4326)::geography, o.geog, 5000);
RESET enable_seqscan;

\echo '== 5. Data tanpa koordinat (tidak akan pernah muncul di hasil) =='
SELECT 'transport_services' AS tabel, COUNT(*) AS tanpa_koordinat
FROM transport_services WHERE latitude IS NULL OR longitude IS NULL
UNION ALL
SELECT 'accommodations', COUNT(*)
FROM accommodations WHERE latitude IS NULL OR longitude IS NULL;
