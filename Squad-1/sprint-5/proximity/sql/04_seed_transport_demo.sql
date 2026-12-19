-- Sprint 5 · Squad 1 · Data demo: layanan transportasi di sekitar Yogyakarta
--
-- Prasyarat: sql/03_seed_penginapan_demo.sql sudah dijalankan (destinasi demo Yogyakarta)
--            dan tabel transport_services Squad 4 sudah ada.
-- Aman dijalankan berulang kali. Nama berawalan "[DEMO]" supaya tidak tertukar dengan data asli Squad 4.
--
-- Jalankan:  psql "<DATABASE_URL>" -f sql/04_seed_transport_demo.sql

BEGIN;

-- Tiga baris pertama dekat Tugu Yogyakarta (muncul di contoh respons).
-- Jeep Parangtritis jauh dari Tugu (~27 km): hanya muncul bila pusat pencarian Pantai Parangtritis.
-- Baris terakhir sengaja TANPA koordinat: tidak boleh pernah muncul di hasil.
INSERT INTO transport_services
  (service_name, vehicle_type, rental_scheme, capacity, base_price, price_unit, address, latitude, longitude)
VALUES
  ('[DEMO] Rental Mobil Tugu',          'Mobil', 'with_driver',    6,  600000,  'per_day',  'Jl. Pangeran Mangkubumi, Yogyakarta', -7.7840000, 110.3690000),
  ('[DEMO] Rental Motor Malioboro',     'Motor', 'without_driver', 2,  75000,   'per_day',  'Jl. Malioboro, Yogyakarta',           -7.7900000, 110.3660000),
  ('[DEMO] Bus Pariwisata Yogyakarta',  'Bus',   'with_driver',    30, 1500000, 'per_trip', 'Jl. Kyai Mojo, Yogyakarta',           -7.8010000, 110.3650000),
  ('[DEMO] Jeep Wisata Parangtritis',   'Jeep',  'with_driver',    4,  350000,  'per_trip', 'Jl. Parangtritis, Bantul',            -8.0200000, 110.3310000),
  ('[DEMO] Rental Mobil Tanpa Koordinat','Mobil','without_driver', 5,  400000,  'per_day',  'Alamat belum dipetakan',              NULL,       NULL)
ON CONFLICT ON CONSTRAINT uq_transport_service_address DO NOTHING;

COMMIT;
