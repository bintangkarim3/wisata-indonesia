-- Sprint 7 · Squad 1 · Data demo untuk offline map: wilayah kepulauan dengan destinasi yang tersebar
--
-- Prasyarat: schema.sql Sprint 1 sudah dijalankan. Tidak butuh tabel Squad lain.
-- Aman dijalankan berulang kali. Koordinat adalah PERKIRAAN untuk demo, bukan data survei.
-- Data ini hanya untuk menguji endpoint; jangan dipakai sebagai data resmi.
--
-- Wilayah yang dihasilkan:
--   Kab. Manggarai Barat (id 5315): 4 destinasi approved tersebar di beberapa pulau (kotak wilayah lebar)
--   Kab. Sumba Barat Daya (id 5317): 1 destinasi approved (kotak wilayah hanya satu titik)
--   Kab. Manggarai Timur  (id 5319): hanya 1 destinasi PENDING -> tidak boleh muncul di daftar wilayah
--
-- Jalankan:  psql "<DATABASE_URL>" -f sql/02_seed_offline_demo.sql

BEGIN;

INSERT INTO provinces (id, name) VALUES
  (53, 'Nusa Tenggara Timur')
ON CONFLICT DO NOTHING;

INSERT INTO regencies (id, province_id, name) VALUES
  (5315, 53, 'Kabupaten Manggarai Barat'),
  (5317, 53, 'Kabupaten Sumba Barat Daya'),
  (5319, 53, 'Kabupaten Manggarai Timur')
ON CONFLICT DO NOTHING;

INSERT INTO categories (name, slug) VALUES
  ('Wisata Alam', 'wisata-alam')
ON CONFLICT DO NOTHING;

INSERT INTO destinations (name, slug, province_id, regency_id, category_id, coordinates, status, address)
SELECT v.name, v.slug, r.province_id, r.id, c.id,
       ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326),
       v.status::destination_status, v.address
FROM (VALUES
  ('Labuan Bajo',        'labuan-bajo',        5315, 119.8877, -8.4967, 'approved', 'Labuan Bajo, Komodo'),
  ('Pulau Komodo',       'pulau-komodo',       5315, 119.4900, -8.5500, 'approved', 'Taman Nasional Komodo'),
  ('Pulau Padar',        'pulau-padar',        5315, 119.5830, -8.6500, 'approved', 'Taman Nasional Komodo'),
  ('Pulau Kanawa',       'pulau-kanawa',       5315, 119.7600, -8.5200, 'approved', 'Kepulauan Komodo'),
  ('Pantai Mandorak',    'pantai-mandorak',    5317, 119.0550, -9.6020, 'approved', 'Kodi Bangedo, Sumba Barat Daya'),
  -- Belum disetujui: tidak boleh masuk paket peta offline
  ('Usulan Warga Sprint 7', 'usulan-warga-sprint-7', 5319, 120.4600, -8.6200, 'pending', NULL)
) AS v(name, slug, regency_id, lng, lat, status, address)
JOIN regencies r ON r.id = v.regency_id
JOIN categories c ON c.slug = 'wisata-alam'
ON CONFLICT (slug) DO NOTHING;

COMMIT;
