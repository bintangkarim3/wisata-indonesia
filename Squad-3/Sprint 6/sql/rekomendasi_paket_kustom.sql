-- =====================================================================
-- NusantaraGo - Sprint 6 - Squad 3 (Issue #28)
-- Penulis: Vicentius Elang Krisnanto (202404560025)
-- Modul  : Mesin Rekomendasi Paket Kustom Berdasarkan Destinasi Pilihan
--
-- Berkas SQL tunggal (Skema PostGIS + View Spasial + Seed Data Idempoten).
-- Prasyarat:
--   Jalankan terlebih dahulu Squad-3/Sprint 1/SQL/nusantarago_sprint1.sql
--   agar tabel induk (users, partners, destinations, accommodations,
--   accommodation_rooms, transport_services, tour_packages, bookings) tersedia.
-- =====================================================================

-- =====================================================================
-- BAGIAN A. EKSTENSI SPASIAL, TABEL REKOMENDASI, DAN VIEW JARAK
-- =====================================================================

-- 1. Perluasan non-destruktif pada transport_services agar memiliki koordinat
--    titik jemput/hub, skor kenyamanan, rating mitra, unit tersedia, dan status
ALTER TABLE transport_services
    ADD COLUMN IF NOT EXISTS coordinates     GEOMETRY(Point, 4326),
    ADD COLUMN IF NOT EXISTS hub_name        VARCHAR(150) NOT NULL DEFAULT 'Titik Jemput Lokal',
    ADD COLUMN IF NOT EXISTS rating_avg      NUMERIC(3,2) NOT NULL DEFAULT 4.60,
    ADD COLUMN IF NOT EXISTS comfort_score   NUMERIC(4,2) NOT NULL DEFAULT 7.50,
    ADD COLUMN IF NOT EXISTS available_units INT NOT NULL DEFAULT 4,
    ADD COLUMN IF NOT EXISTS is_active       BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
    ALTER TABLE transport_services
        ADD CONSTRAINT chk_transport_rating_range
            CHECK (rating_avg >= 0.0 AND rating_avg <= 5.0),
        ADD CONSTRAINT chk_transport_comfort_range
            CHECK (comfort_score >= 1.0 AND comfort_score <= 10.0),
        ADD CONSTRAINT chk_transport_units_non_neg
            CHECK (available_units >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_transport_services_coordinates
    ON transport_services USING GIST (coordinates);

-- 2. Tabel hasil evaluasi & peringkat kombinasi (Penginapan x Transportasi)
CREATE TABLE IF NOT EXISTS custom_trip_recommendations (
    id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    destination_id            UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
    room_id                   UUID NOT NULL REFERENCES accommodation_rooms(id) ON DELETE CASCADE,
    transport_id              UUID NOT NULL REFERENCES transport_services(id) ON DELETE CASCADE,
    profile_code              VARCHAR(30) NOT NULL DEFAULT 'seimbang',
    accommodation_distance_km NUMERIC(6,2) NOT NULL,
    transport_distance_km     NUMERIC(6,2) NOT NULL,
    total_distance_km         NUMERIC(6,2) NOT NULL,
    estimated_travel_minutes  INT NOT NULL,
    time_saved_minutes        INT NOT NULL DEFAULT 0,
    estimated_total_cost      NUMERIC(14,2) NOT NULL,
    cost_saved_amount         NUMERIC(14,2) NOT NULL DEFAULT 0,
    spk_saw_score             NUMERIC(6,4) NOT NULL,
    spk_topsis_score          NUMERIC(6,4) NOT NULL,
    rank_position             INT NOT NULL,
    recommendation_label      VARCHAR(60) NOT NULL,
    created_at                TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_custom_rec_tuple
        UNIQUE (destination_id, room_id, transport_id, profile_code),
    CONSTRAINT chk_custom_rec_profile
        CHECK (profile_code IN ('seimbang', 'hemat', 'terdekat', 'nyaman')),
    CONSTRAINT chk_custom_rec_distances
        CHECK (accommodation_distance_km >= 0 AND transport_distance_km >= 0 AND total_distance_km >= 0),
    CONSTRAINT chk_custom_rec_minutes
        CHECK (estimated_travel_minutes > 0 AND time_saved_minutes >= 0),
    CONSTRAINT chk_custom_rec_amounts
        CHECK (estimated_total_cost >= 0 AND cost_saved_amount >= 0),
    CONSTRAINT chk_custom_rec_rank
        CHECK (rank_position > 0)
);

CREATE INDEX IF NOT EXISTS idx_custom_trip_rec_lookup
    ON custom_trip_recommendations (destination_id, profile_code, rank_position);

-- 3. Tabel paket kustom yang disimpan wisatawan
CREATE TABLE IF NOT EXISTS custom_trip_saved_plans (
    id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id               UUID REFERENCES bookings(id) ON DELETE SET NULL,
    destination_id           UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
    room_id                  UUID NOT NULL REFERENCES accommodation_rooms(id) ON DELETE RESTRICT,
    transport_id             UUID NOT NULL REFERENCES transport_services(id) ON DELETE RESTRICT,
    pax_count                INT NOT NULL,
    duration_days            INT NOT NULL,
    nights                   INT NOT NULL,
    rooms_needed             INT NOT NULL,
    vehicles_needed          INT NOT NULL,
    ticket_subtotal          NUMERIC(14,2) NOT NULL,
    accommodation_subtotal   NUMERIC(14,2) NOT NULL,
    transport_subtotal       NUMERIC(14,2) NOT NULL,
    combo_discount           NUMERIC(14,2) NOT NULL DEFAULT 0,
    group_discount           NUMERIC(14,2) NOT NULL DEFAULT 0,
    final_total              NUMERIC(14,2) NOT NULL,
    cost_saved_vs_separate   NUMERIC(14,2) NOT NULL DEFAULT 0,
    estimated_travel_minutes INT NOT NULL,
    time_saved_minutes       INT NOT NULL DEFAULT 0,
    profile_code             VARCHAR(30) NOT NULL DEFAULT 'seimbang',
    spk_saw_score            NUMERIC(6,4) NOT NULL DEFAULT 0,
    spk_topsis_score         NUMERIC(6,4) NOT NULL DEFAULT 0,
    created_at               TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at               TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_saved_plan_qty
        CHECK (pax_count > 0 AND duration_days > 0 AND nights > 0 AND rooms_needed > 0 AND vehicles_needed > 0),
    CONSTRAINT chk_saved_plan_amounts
        CHECK (
            ticket_subtotal >= 0
            AND accommodation_subtotal >= 0
            AND transport_subtotal >= 0
            AND combo_discount >= 0
            AND group_discount >= 0
            AND final_total >= 0
            AND cost_saved_vs_separate >= 0
        ),
    CONSTRAINT chk_saved_plan_time
        CHECK (estimated_travel_minutes > 0 AND time_saved_minutes >= 0),
    CONSTRAINT chk_saved_plan_profile
        CHECK (profile_code IN ('seimbang', 'hemat', 'terdekat', 'nyaman'))
);

CREATE INDEX IF NOT EXISTS idx_custom_trip_saved_dest
    ON custom_trip_saved_plans (destination_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_custom_trip_saved_updated_at ON custom_trip_saved_plans;
CREATE TRIGGER trg_custom_trip_saved_updated_at
    BEFORE UPDATE ON custom_trip_saved_plans
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. View Spasial PostGIS: Pasangan Penginapan x Transportasi dalam radius <= 15 km
CREATE OR REPLACE VIEW v_custom_trip_nearby_combinations AS
SELECT
    d.id AS destination_id,
    d.name AS destination_name,
    d.category AS destination_category,
    d.address AS destination_address,
    a.id AS accommodation_id,
    a.name AS accommodation_name,
    a.property_type,
    r.id AS room_id,
    r.room_name,
    r.capacity_pax,
    r.base_price_per_night,
    r.total_stock AS available_rooms,
    t.id AS transport_id,
    t.vehicle_type,
    t.model_name,
    t.rental_scheme,
    t.hub_name,
    t.capacity_passengers,
    t.price_per_day,
    t.available_units,
    t.rating_avg AS transport_rating,
    t.comfort_score AS transport_comfort_score,
    ROUND((ST_Distance(d.coordinates::geography, a.coordinates::geography) / 1000.0)::numeric, 2)
        AS accommodation_distance_km,
    ROUND((ST_Distance(d.coordinates::geography, t.coordinates::geography) / 1000.0)::numeric, 2)
        AS transport_distance_km,
    ROUND((
        (ST_Distance(d.coordinates::geography, a.coordinates::geography)
         + ST_Distance(d.coordinates::geography, t.coordinates::geography)) / 1000.0
    )::numeric, 2) AS total_distance_km,
    GREATEST(
        8,
        ROUND((
            (
                ((ST_Distance(d.coordinates::geography, a.coordinates::geography)
                  + ST_Distance(d.coordinates::geography, t.coordinates::geography)) / 1000.0)
                / CASE t.vehicle_type
                    WHEN 'motorbike' THEN 32.0
                    WHEN 'car' THEN 28.0
                    ELSE 24.0
                  END
            ) * 60.0 + 6.0
        )::numeric)::int
    ) AS estimated_travel_minutes
FROM destinations d
JOIN accommodations a
    ON ST_DWithin(d.coordinates::geography, a.coordinates::geography, 15000)
JOIN accommodation_rooms r
    ON r.accommodation_id = a.id
JOIN transport_services t
    ON t.is_active = TRUE
   AND t.coordinates IS NOT NULL
   AND ST_DWithin(d.coordinates::geography, t.coordinates::geography, 15000)
WHERE d.status = 'approved';


-- =====================================================================
-- BAGIAN B. DATA SEED IDEMPOTEN (MENYAMBUNG UUID SPRINT 1 & SPRINT 5)
-- =====================================================================

-- 5. Destinasi Wisatawan (Kawah Ijen dari Sprint 1 + Tegallalang & Dieng)
INSERT INTO destinations
    (id, managed_by_partner_id, name, slug, province_id, regency_id, category,
     coordinates, address, description, status)
VALUES
    ('33333333-3333-4333-8333-333333333302',
     '22222222-2222-4222-8222-222222222222',
     'Desa Wisata Tegallalang', 'desa-wisata-tegallalang', 51, 5104, 'Budaya',
     ST_SetSRID(ST_MakePoint(115.2793, -8.4312), 4326),
     'Tegallalang, Gianyar, Bali',
     'Kawasan terasering sawah subak dan desa budaya pengrajin Ubud.', 'approved'),
    ('33333333-3333-4333-8333-333333333303',
     '22222222-2222-4222-8222-222222222222',
     'Dataran Tinggi Dieng', 'dataran-tinggi-dieng', 33, 3307, 'Alam',
     ST_SetSRID(ST_MakePoint(109.9086, -7.2044), 4326),
     'Kejajar, Wonosobo, Jawa Tengah',
     'Kawasan wisata dataran tinggi dengan panorama sunrise Sikunir dan telaga vulkanik.', 'approved')
ON CONFLICT (slug) DO NOTHING;

-- 6. Tiket Masuk Destinasi (domestik) untuk perhitungan total paket kustom
INSERT INTO destination_tickets
    (id, destination_id, visitor_type, day_type, price, daily_quota, is_active)
VALUES
    ('d1111111-1111-4111-8111-111111111101', '33333333-3333-4333-8333-333333333333',
     'domestic', 'weekday', 100000, 250, TRUE),
    ('d1111111-1111-4111-8111-111111111102', '33333333-3333-4333-8333-333333333302',
     'domestic', 'weekday', 50000, 400, TRUE),
    ('d1111111-1111-4111-8111-111111111103', '33333333-3333-4333-8333-333333333303',
     'domestic', 'weekday', 75000, 300, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 7. Properti & Kamar Penginapan Lokal (aman walau Sprint 5 belum dimuat)
INSERT INTO accommodations (id, partner_id, name, property_type, coordinates, address)
VALUES
    ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222222',
     'Banyuanyar Heritage Homestay', 'homestay', ST_SetSRID(ST_MakePoint(114.2485, -8.0620), 4326), 'Tamansari, Licin, Banyuwangi'),
    ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222222',
     'Ijen Crater Glamping Camp', 'glamping', ST_SetSRID(ST_MakePoint(114.2440, -8.0595), 4326), 'Paltuding, Licin, Banyuwangi'),
    ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222222',
     'Licin Bamboo Eco Villa', 'villa', ST_SetSRID(ST_MakePoint(114.2560, -8.0660), 4326), 'Desa Licin, Banyuwangi'),

    ('44444444-4444-4444-8444-444444444501', '22222222-2222-4222-8222-222222222222',
     'Pondok Dewi Tegallalang', 'homestay', ST_SetSRID(ST_MakePoint(115.2760, -8.4350), 4326), 'Jl. Raya Tegallalang, Gianyar'),
    ('44444444-4444-4444-8444-444444444502', '22222222-2222-4222-8222-222222222222',
     'Sawah Asri Homestay', 'homestay', ST_SetSRID(ST_MakePoint(115.2780, -8.4325), 4326), 'Banjar Ceking, Tegallalang'),
    ('44444444-4444-4444-8444-444444444503', '22222222-2222-4222-8222-222222222222',
     'Ayung Riverside Glamping', 'glamping', ST_SetSRID(ST_MakePoint(115.2799, -8.4305), 4326), 'Tepi Sungai Ayung, Ubud'),
    ('44444444-4444-4444-8444-444444444504', '22222222-2222-4222-8222-222222222222',
     'Tegallalang Canopy Eco Villa', 'villa', ST_SetSRID(ST_MakePoint(115.2840, -8.4280), 4326), 'Bukit Keliki, Gianyar'),

    ('44444444-4444-4444-8444-444444444601', '22222222-2222-4222-8222-222222222222',
     'Homestay Sikunir Warga', 'homestay', ST_SetSRID(ST_MakePoint(109.9110, -7.2070), 4326), 'Desa Sembungan, Kejajar'),
    ('44444444-4444-4444-8444-444444444602', '22222222-2222-4222-8222-222222222222',
     'Arjuna Heritage Homestay', 'homestay', ST_SetSRID(ST_MakePoint(109.9095, -7.2055), 4326), 'Dieng Kulon, Banjarnegara'),
    ('44444444-4444-4444-8444-444444444603', '22222222-2222-4222-8222-222222222222',
     'Dieng Cloud Glamping', 'glamping', ST_SetSRID(ST_MakePoint(109.9090, -7.2048), 4326), 'Puncak Sikunir, Wonosobo'),
    ('44444444-4444-4444-8444-444444444604', '22222222-2222-4222-8222-222222222222',
     'Telaga Warna Pine Villa', 'villa', ST_SetSRID(ST_MakePoint(109.9140, -7.2090), 4326), 'Kawasan Telaga Warna, Wonosobo')
ON CONFLICT (id) DO NOTHING;

INSERT INTO accommodation_rooms
    (id, accommodation_id, room_name, capacity_pax, base_price_per_night, total_stock)
VALUES
    ('55555555-5555-4555-8555-555555555502', '44444444-4444-4444-8444-444444444402', 'Kamar Keluarga', 3, 520000, 6),
    ('55555555-5555-4555-8555-555555555503', '44444444-4444-4444-8444-444444444403', 'Dome Tenda Panorama', 2, 780000, 4),
    ('55555555-5555-4555-8555-555555555504', '44444444-4444-4444-8444-444444444404', 'Villa Privat Kayu', 4, 1050000, 2),

    ('55555555-5555-4555-8555-555555555601', '44444444-4444-4444-8444-444444444501', 'Kamar Taman', 2, 400000, 7),
    ('55555555-5555-4555-8555-555555555602', '44444444-4444-4444-8444-444444444502', 'Suite Balkon', 2, 600000, 5),
    ('55555555-5555-4555-8555-555555555603', '44444444-4444-4444-8444-444444444503', 'Tent Deck Sungai', 2, 920000, 3),
    ('55555555-5555-4555-8555-555555555604', '44444444-4444-4444-8444-444444444504', 'Villa Kolam Pribadi', 4, 1280000, 2),

    ('55555555-5555-4555-8555-555555555701', '44444444-4444-4444-8444-444444444601', 'Kamar Standar Hangat', 2, 280000, 8),
    ('55555555-5555-4555-8555-555555555702', '44444444-4444-4444-8444-444444444602', 'Kamar Pemanas Air', 2, 440000, 6),
    ('55555555-5555-4555-8555-555555555703', '44444444-4444-4444-8444-444444444603', 'Cabin Kaca Kabut', 2, 690000, 4),
    ('55555555-5555-4555-8555-555555555704', '44444444-4444-4444-8444-444444444604', 'Villa Keluarga', 4, 940000, 3)
ON CONFLICT (id) DO NOTHING;

-- 8. Lengkapi koordinat armada Sprint 1 (Toyota Hardtop) & tambahkan armada lokal
UPDATE transport_services
SET
    coordinates     = ST_SetSRID(ST_MakePoint(114.2465, -8.0608), 4326),
    hub_name        = 'Basecamp Jeep Paltuding Licin',
    rating_avg      = 4.85,
    comfort_score   = 8.40,
    available_units = 5,
    is_active       = TRUE
WHERE id = '66666666-6666-4666-8666-666666666666'
  AND coordinates IS NULL;

INSERT INTO transport_services
    (id, partner_id, vehicle_type, model_name, capacity_passengers, rental_scheme,
     price_per_day, coordinates, hub_name, rating_avg, comfort_score, available_units, is_active)
VALUES
    -- Kawah Ijen (Banyuwangi)
    ('66666666-6666-4666-8666-666666666602', '22222222-2222-4222-8222-222222222222',
     'car', 'Innova Reborn Wisata', 6, 'with_driver', 620000,
     ST_SetSRID(ST_MakePoint(114.2535, -8.0695), 4326),
     'Pool Tamansari Licin', 4.75, 9.10, 4, TRUE),
    ('66666666-6666-4666-8666-666666666603', '22222222-2222-4222-8222-222222222222',
     'motorbike', 'Kawasaki KLX 150 Trail', 2, 'self_drive', 180000,
     ST_SetSRID(ST_MakePoint(114.2508, -8.0640), 4326),
     'Pos Motor Jambu Licin', 4.50, 6.80, 9, TRUE),

    -- Desa Wisata Tegallalang (Ubud)
    ('66666666-6666-4666-8666-666666666701', '22222222-2222-4222-8222-222222222222',
     'car', 'Toyota Avanza Veloz', 6, 'with_driver', 540000,
     ST_SetSRID(ST_MakePoint(115.2740, -8.4368), 4326),
     'Hub Shuttle Ceking', 4.70, 8.20, 6, TRUE),
    ('66666666-6666-4666-8666-666666666702', '22222222-2222-4222-8222-222222222222',
     'car', 'HiAce Commuter Ubud', 12, 'with_driver', 1050000,
     ST_SetSRID(ST_MakePoint(115.2695, -8.4402), 4326),
     'Sentral Parkir Tegallalang', 4.85, 9.30, 3, TRUE),
    ('66666666-6666-4666-8666-666666666703', '22222222-2222-4222-8222-222222222222',
     'motorbike', 'Yamaha NMAX 155', 2, 'self_drive', 135000,
     ST_SetSRID(ST_MakePoint(115.2775, -8.4352), 4326),
     'Kios Skuter Subak', 4.65, 7.20, 12, TRUE),

    -- Dataran Tinggi Dieng (Wonosobo)
    ('66666666-6666-4666-8666-666666666801', '22222222-2222-4222-8222-222222222222',
     'jeep', 'Suzuki Katana 4x4 Shuttle', 4, 'with_driver', 480000,
     ST_SetSRID(ST_MakePoint(109.9128, -7.2082), 4326),
     'Basecamp Jeep Sikunir', 4.80, 8.10, 6, TRUE),
    ('66666666-6666-4666-8666-666666666802', '22222222-2222-4222-8222-222222222222',
     'car', 'HiAce Premio Highland', 10, 'with_driver', 920000,
     ST_SetSRID(ST_MakePoint(109.9175, -7.2145), 4326),
     'Terminal Wisata Dieng', 4.88, 9.40, 3, TRUE),
    ('66666666-6666-4666-8666-666666666803', '22222222-2222-4222-8222-222222222222',
     'motorbike', 'Honda Vario 160', 2, 'self_drive', 120000,
     ST_SetSRID(ST_MakePoint(109.9050, -7.2010), 4326),
     'Garasi Motor Kejajar', 4.55, 6.90, 10, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 9. Seed ringkas top rekomendasi kombinasi awal (profil seimbang, 2 orang, 2H1M/3H2M)
INSERT INTO custom_trip_recommendations
    (id, destination_id, room_id, transport_id, profile_code,
     accommodation_distance_km, transport_distance_km, total_distance_km,
     estimated_travel_minutes, time_saved_minutes,
     estimated_total_cost, cost_saved_amount,
     spk_saw_score, spk_topsis_score, rank_position, recommendation_label)
VALUES
    ('c1111111-1111-4111-8111-111111111101',
     '33333333-3333-4333-8333-333333333333',
     '55555555-5555-4555-8555-555555555555',
     '66666666-6666-4666-8666-666666666603',
     'seimbang', 0.88, 1.14, 2.02, 10, 35, 875500, 34500, 0.8610, 0.7420, 1, 'Rekomendasi Utama'),
    ('c2222222-2222-4222-8222-222222222201',
     '33333333-3333-4333-8333-333333333302',
     '55555555-5555-4555-8555-555555555601',
     '66666666-6666-4666-8666-666666666703',
     'seimbang', 0.56, 0.49, 1.05, 8, 37, 1244750, 60250, 0.8840, 0.7810, 1, 'Rekomendasi Utama'),
    ('c3333333-3333-4333-8333-333333333301',
     '33333333-3333-4333-8333-333333333303',
     '55555555-5555-4555-8555-555555555701',
     '66666666-6666-4666-8666-666666666803',
     'seimbang', 0.39, 0.55, 0.94, 8, 37, 644000, 26000, 0.8750, 0.7680, 1, 'Rekomendasi Utama')
ON CONFLICT (destination_id, room_id, transport_id, profile_code) DO NOTHING;

-- =====================================================================
-- Selesai. Verifikasi cepat setelah dimuat:
--   SELECT destination_name, accommodation_name, model_name,
--          accommodation_distance_km, transport_distance_km, estimated_travel_minutes
--   FROM v_custom_trip_nearby_combinations
--   ORDER BY destination_name, total_distance_km;
-- =====================================================================
