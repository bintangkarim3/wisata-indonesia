-- Sprint 7 · Squad 1 · Memeriksa query wilayah offline map langsung di database
--
-- Hanya SQL biasa, jadi bisa dijalankan di psql maupun di Query Tool pgAdmin.
-- Prasyarat: sql/01_index_offline.sql dan sql/02_seed_offline_demo.sql sudah dijalankan.
--
-- Jalankan:  psql "<DATABASE_URL>" -f sql/03_cek_offline.sql
--
-- Hasil yang diharapkan pada database yang hanya berisi data demo:
--   1. Daftar wilayah: Kabupaten Manggarai Barat (4 destinasi, kotak 119.49 .. 119.8877 BT dan -8.65 .. -8.4967 LS)
--      dan Kabupaten Sumba Barat Daya (1 destinasi). Kabupaten Manggarai Timur TIDAK boleh muncul
--      (hanya punya destinasi pending).
--   2. Pin Manggarai Barat: Labuan Bajo, Pulau Kanawa, Pulau Komodo, Pulau Padar (urut nama).
--   3. Destinasi pending 'usulan-warga-sprint-7' tidak muncul di hasil mana pun.
--   4. Rencana query memuat idx_destinations_regency_approved (indeks parsial dari sql/01).
-- Bila database tim berisi destinasi lain di wilayah yang sama, jumlah dan kotak bisa lebih besar.

SELECT '1. Wilayah yang bisa diunduh (kabupaten/kota dengan destinasi approved)' AS keterangan;

SELECT r.id AS regency_id, r.name AS kabupaten, p.name AS provinsi,
       COUNT(d.id) AS jumlah_destinasi,
       MIN(d.longitude) AS barat, MIN(d.latitude) AS selatan,
       MAX(d.longitude) AS timur, MAX(d.latitude) AS utara
FROM destinations d
JOIN regencies r ON r.id = d.regency_id
JOIN provinces p ON p.id = r.province_id
WHERE d.status = 'approved'
GROUP BY r.id, r.name, p.id, p.name
ORDER BY p.name, r.name;

SELECT '2. Pin destinasi Kabupaten Manggarai Barat (id 5315)' AS keterangan;

SELECT d.name, c.name AS kategori, d.latitude, d.longitude
FROM destinations d
JOIN categories c ON c.id = d.category_id
WHERE d.status = 'approved' AND d.regency_id = 5315
ORDER BY d.name;

SELECT '3. Destinasi pending tidak boleh ikut: baris berikut harus 0' AS keterangan;

SELECT COUNT(*) AS pending_yang_ikut_terhitung
FROM destinations d
WHERE d.status = 'approved' AND d.slug = 'usulan-warga-sprint-7';

SELECT '4. Cek indeks: rencana query harus memuat idx_destinations_regency_approved' AS keterangan;
-- Dengan data sedikit PostgreSQL bisa memilih Seq Scan. Matikan seqscan sementara agar indeks terlihat.
SET enable_seqscan = off;

EXPLAIN
SELECT d.id
FROM destinations d
WHERE d.status = 'approved' AND d.regency_id = 5315;

RESET enable_seqscan;
