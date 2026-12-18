-- Sprint 8 · Squad 1 · #36 (sisi server) · Tabel paket wisata untuk database UJI
--
-- Endpoint pencarian (Sprint 4, port 3100) membaca tour_packages dan package_items milik Squad 3.
-- DDL asli Squad 3 tidak bisa dijalankan utuh bersama tabel Squad 4 (package_items Squad 3
-- merujuk accommodation_rooms(id), sedangkan tabel Squad 4 memakai room_id), padahal endpoint
-- proximity (port 3200) butuh tabel Squad 4.
--
-- Karena itu, khusus database uji, kedua tabel dibuat ulang di sini HANYA dengan kolom yang
-- dibaca query pencarian. Tipe kolom mengikuti DDL Squad 3 ("Squad-3/Sprint 1/SQL/nusantarago_sprint1.sql"),
-- kecuali item_type yang memakai varchar (bukan enum) dan tanpa FK ke kamar/kendaraan.
-- File ini TIDAK untuk database produksi dan tidak mengubah file milik Squad 3.
--
-- Aman dijalankan berulang kali.

CREATE TABLE IF NOT EXISTS tour_packages (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    partner_id    uuid NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
    title         varchar(250) NOT NULL,
    package_type  varchar(30)  NOT NULL DEFAULT 'open_trip',
    duration_days int          NOT NULL DEFAULT 1,
    min_pax       int          NOT NULL DEFAULT 1,
    max_pax       int          NOT NULL DEFAULT 20,
    base_price    numeric(12,2) NOT NULL DEFAULT 0,
    itinerary_details   jsonb NOT NULL DEFAULT '[]'::jsonb,
    cancellation_policy text
);

CREATE TABLE IF NOT EXISTS package_items (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    package_id     uuid NOT NULL REFERENCES tour_packages(id) ON DELETE CASCADE,
    item_type      varchar(20) NOT NULL,
    destination_id uuid REFERENCES destinations(id) ON DELETE SET NULL,
    day_number     smallint NOT NULL DEFAULT 1,
    sort_order     smallint NOT NULL DEFAULT 1,
    notes          text
);

-- Indeks yang SAMA dengan DDL Squad 3, supaya hasil ukur mewakili kondisi aslinya.
CREATE INDEX IF NOT EXISTS idx_package_items_package     ON package_items(package_id);
CREATE INDEX IF NOT EXISTS idx_package_items_destination ON package_items(destination_id)
    WHERE destination_id IS NOT NULL;
