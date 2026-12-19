-- Sprint 5 · Issue #23 · Modul Bundling Paket Wisata dengan Opsi Pilihan Penginapan Lokal
-- Database: PostgreSQL 13+
CREATE EXTENSION IF NOT EXISTS btree_gist;   -- untuk EXCLUDE constraint rentang pax

-- 1. Daftar penginapan (homestay, guesthouse, villa, hotel)
CREATE TABLE IF NOT EXISTS accommodations (
    id                   TEXT PRIMARY KEY,
    name                 TEXT    NOT NULL,
    destination          TEXT    NOT NULL,
    area                 TEXT,
    type                 TEXT    NOT NULL CHECK (type IN ('homestay', 'guesthouse', 'villa', 'hotel')),
    local_owned          BOOLEAN NOT NULL,
    price_per_room_night INT     NOT NULL CHECK (price_per_room_night > 0),
    room_capacity        INT     NOT NULL CHECK (room_capacity >= 1),
    amenities            JSONB   NOT NULL DEFAULT '[]'::jsonb,
    is_active            BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_accommodations_destination ON accommodations (destination, local_owned);

-- 2. Bundle paket wisata. Itinerary berisi kegiatan saja, penginapan dipilih lewat tabel opsi.
CREATE TABLE IF NOT EXISTS tour_bundles (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug          TEXT         NOT NULL UNIQUE,
    title         TEXT         NOT NULL,
    destination   TEXT         NOT NULL,
    duration_days INT          NOT NULL CHECK (duration_days >= 2),
    margin_pct    NUMERIC(5,2) NOT NULL DEFAULT 15 CHECK (margin_pct BETWEEN 0 AND 100),
    itinerary     JSONB        NOT NULL,
    status        TEXT         NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_bundle_itinerary CHECK (
        jsonb_typeof(itinerary -> 'days') = 'array'
        AND jsonb_array_length(itinerary -> 'days') = duration_days
    )
);

-- 3. Opsi penginapan per malam untuk tiap bundle
CREATE TABLE IF NOT EXISTS bundle_lodging_options (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    bundle_id        BIGINT  NOT NULL REFERENCES tour_bundles(id) ON DELETE CASCADE,
    night_no         INT     NOT NULL CHECK (night_no >= 1),
    accommodation_id TEXT    NOT NULL REFERENCES accommodations(id),
    is_default       BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT uq_bundle_night_accommodation UNIQUE (bundle_id, night_no, accommodation_id)
);

-- tiap malam hanya boleh punya satu opsi default
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_default_per_night
    ON bundle_lodging_options (bundle_id, night_no) WHERE is_default;

-- 4. Tier harga berdasarkan jumlah peserta
CREATE TABLE IF NOT EXISTS bundle_pax_tiers (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    bundle_id    BIGINT       NOT NULL REFERENCES tour_bundles(id) ON DELETE CASCADE,
    min_pax      INT          NOT NULL CHECK (min_pax >= 1),
    max_pax      INT          NOT NULL,
    discount_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (discount_pct >= 0 AND discount_pct < 100),
    CONSTRAINT chk_bundle_pax_range CHECK (max_pax >= min_pax),
    CONSTRAINT excl_bundle_pax_overlap EXCLUDE USING gist (
        bundle_id WITH =,
        int4range(min_pax, max_pax, '[]') WITH &&
    )
);

-- 5. View untuk menampilkan pilihan penginapan di halaman bundling
CREATE OR REPLACE VIEW v_opsi_penginapan_bundle AS
SELECT b.slug AS bundle_slug,
       o.night_no,
       a.id   AS accommodation_id,
       a.name,
       a.type,
       a.area,
       a.local_owned,
       a.price_per_room_night,
       a.room_capacity,
       o.is_default
FROM bundle_lodging_options o
JOIN tour_bundles b ON b.id = o.bundle_id
JOIN accommodations a ON a.id = o.accommodation_id
WHERE a.is_active
ORDER BY b.slug, o.night_no, a.price_per_room_night;
