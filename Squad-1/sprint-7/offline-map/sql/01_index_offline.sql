-- Sprint 7 · Squad 1 · Indeks untuk pencarian wilayah offline map
--
-- Query wilayah selalu menyaring destinasi berstatus 'approved' lalu mengelompokkan per kabupaten/kota.
-- Indeks parsial ini hanya berisi destinasi approved, jadi lebih kecil dan lebih cepat dibaca.
-- Bersifat tambahan dan aman dijalankan berulang kali (IF NOT EXISTS). Tabel tidak diubah.
--
-- Jalankan:  psql "<DATABASE_URL>" -f sql/01_index_offline.sql

CREATE INDEX IF NOT EXISTS idx_destinations_regency_approved
  ON destinations (regency_id)
  WHERE status = 'approved';
