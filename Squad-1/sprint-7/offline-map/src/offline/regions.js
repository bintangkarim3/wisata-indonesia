'use strict';

// Wilayah yang bisa diunduh = kabupaten/kota yang punya destinasi berstatus approved.
// Kotak wilayah (bbox) diambil dari titik destinasi paling barat, selatan, timur, dan utara.
// Hanya kolom latitude/longitude milik destinations yang dipakai; tabel Squad lain tidak disentuh.

const REGION_COLUMNS = `
  r.id            AS regency_id,
  r.name          AS regency_name,
  p.id            AS province_id,
  p.name          AS province_name,
  COUNT(d.id)::int AS destination_count,
  MIN(d.longitude) AS west,
  MIN(d.latitude)  AS south,
  MAX(d.longitude) AS east,
  MAX(d.latitude)  AS north,
  MAX(d.updated_at) AS last_updated`;

const REGION_FROM = `
FROM destinations d
JOIN regencies r ON r.id = d.regency_id
JOIN provinces p ON p.id = r.province_id
WHERE d.status = 'approved'`;

const REGIONS_SQL = `SELECT ${REGION_COLUMNS}
${REGION_FROM}
  AND ($3::int IS NULL OR p.id = $3::int)
GROUP BY r.id, r.name, p.id, p.name
ORDER BY p.name ASC, r.name ASC, r.id ASC
LIMIT $1::int OFFSET $2::int`;

const REGION_BY_ID_SQL = `SELECT ${REGION_COLUMNS}
${REGION_FROM}
  AND r.id = $1::int
GROUP BY r.id, r.name, p.id, p.name`;

const REGION_DESTINATIONS_SQL = `SELECT d.id, d.name, d.slug, c.name AS category,
       d.latitude, d.longitude, d.address, d.updated_at
FROM destinations d
JOIN categories c ON c.id = d.category_id
WHERE d.status = 'approved' AND d.regency_id = $1::int
ORDER BY d.name ASC, d.id ASC`;

function toIso(value) {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Mengubah baris database menjadi objek wilayah. Angka dari driver bisa berupa teks, jadi diubah ke angka. */
function mapRegion(row) {
  return {
    regency_id: Number(row.regency_id),
    name: row.regency_name,
    province_id: Number(row.province_id),
    province_name: row.province_name,
    destination_count: Number(row.destination_count),
    bbox: {
      west: Number(row.west),
      south: Number(row.south),
      east: Number(row.east),
      north: Number(row.north),
    },
    last_updated: toIso(row.last_updated),
  };
}

function mapPin(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    address: row.address ?? null,
    updated_at: toIso(row.updated_at),
  };
}

async function findRegions(db, { limit, offset, provinceId }) {
  const { rows } = await db.query(REGIONS_SQL, [limit, offset, provinceId]);
  return rows.map(mapRegion);
}

/** Satu wilayah, atau null bila kabupaten/kota tidak punya destinasi approved. */
async function findRegionById(db, regencyId) {
  const { rows } = await db.query(REGION_BY_ID_SQL, [regencyId]);
  return rows.length > 0 ? mapRegion(rows[0]) : null;
}

async function findRegionDestinations(db, regencyId) {
  const { rows } = await db.query(REGION_DESTINATIONS_SQL, [regencyId]);
  return rows.map(mapPin);
}

module.exports = {
  REGIONS_SQL,
  REGION_BY_ID_SQL,
  REGION_DESTINATIONS_SQL,
  findRegions,
  findRegionById,
  findRegionDestinations,
  mapRegion,
  mapPin,
};
