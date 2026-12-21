-- Sprint 6 · Issue #28 · Mesin Rekomendasi Paket Kustom Berdasarkan Destinasi Pilihan Wisatawan
-- Database: PostgreSQL 13+

-- 1. Katalog destinasi yang bisa dipilih wisatawan
CREATE TABLE IF NOT EXISTS attractions (
    id             TEXT PRIMARY KEY,
    name           TEXT         NOT NULL,
    destination    TEXT         NOT NULL,
    area           TEXT         NOT NULL,
    category       TEXT         NOT NULL CHECK (category IN ('alam', 'budaya', 'pantai', 'kuliner', 'belanja', 'petualangan')),
    duration_hours NUMERIC(3,1) NOT NULL CHECK (duration_hours > 0),
    cost           INT          NOT NULL CHECK (cost >= 0),
    popularity     SMALLINT     NOT NULL DEFAULT 3 CHECK (popularity BETWEEN 1 AND 5),
    is_active      BOOLEAN      NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_attractions_destination ON attractions (destination, category);

-- 2. Paket siap (urutan hari berisi daftar id destinasi)
CREATE TABLE IF NOT EXISTS ready_packages (
    id            TEXT PRIMARY KEY,
    title         TEXT         NOT NULL,
    destination   TEXT         NOT NULL,
    duration_days INT          NOT NULL CHECK (duration_days >= 1),
    promo_pct     NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (promo_pct >= 0 AND promo_pct < 100),
    days          JSONB        NOT NULL,
    status        TEXT         NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    CONSTRAINT chk_ready_package_days CHECK (
        jsonb_typeof(days) = 'array' AND jsonb_array_length(days) = duration_days
    )
);

-- 3. Permintaan wisatawan: destinasi yang dipilih beserta preferensinya
CREATE TABLE IF NOT EXISTS recommendation_requests (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pax                     INT     NOT NULL CHECK (pax >= 1),
    selected_attraction_ids TEXT[]  NOT NULL CHECK (cardinality(selected_attraction_ids) >= 1),
    budget_per_pax          INT     CHECK (budget_per_pax > 0),
    desired_days            INT     CHECK (desired_days >= 1),
    interests               TEXT[]  NOT NULL DEFAULT '{}',
    local_only              BOOLEAN NOT NULL DEFAULT false,
    level                   TEXT    NOT NULL DEFAULT 'standar' CHECK (level IN ('hemat', 'standar', 'nyaman')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_requests_selected ON recommendation_requests USING GIN (selected_attraction_ids);

-- 4. Hasil rekomendasi per permintaan (paket siap atau paket kustom)
CREATE TABLE IF NOT EXISTS recommendation_results (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    request_id       BIGINT       NOT NULL REFERENCES recommendation_requests(id) ON DELETE CASCADE,
    rank             INT          NOT NULL CHECK (rank >= 1),
    source           TEXT         NOT NULL CHECK (source IN ('ready', 'custom')),
    ready_package_id TEXT         REFERENCES ready_packages(id),
    score            NUMERIC(4,1) NOT NULL CHECK (score BETWEEN 0 AND 100),
    coverage_pct     INT          NOT NULL CHECK (coverage_pct BETWEEN 0 AND 100),
    price_per_pax    INT          NOT NULL CHECK (price_per_pax >= 0),
    total_price      INT          NOT NULL CHECK (total_price >= 0),
    itinerary        JSONB        NOT NULL,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_result_rank UNIQUE (request_id, rank),
    CONSTRAINT chk_result_source CHECK (
        (source = 'ready' AND ready_package_id IS NOT NULL) OR (source = 'custom' AND ready_package_id IS NULL)
    )
);

-- 5. Destinasi yang paling sering dipilih wisatawan
CREATE OR REPLACE VIEW v_destinasi_diminati AS
SELECT a.id,
       a.name,
       a.area,
       a.category,
       COUNT(*) AS jumlah_dipilih
FROM recommendation_requests r
CROSS JOIN LATERAL unnest(r.selected_attraction_ids) AS sel(attraction_id)
JOIN attractions a ON a.id = sel.attraction_id
GROUP BY a.id, a.name, a.area, a.category
ORDER BY jumlah_dipilih DESC, a.name;
