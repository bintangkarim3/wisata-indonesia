'use strict';

const { pointGeog, ORIGIN_CTE, roundDistance } = require('./geo-sql');

/**
 * Layanan transportasi (rental mobil, motor, bus, jeep, dst.) dalam radius dari sebuah destinasi.
 *
 * Parameter:
 *   $1 = id destinasi (uuid)
 *   $2 = radius (meter)
 *   $3 = limit
 *   $4 = jenis kendaraan atau NULL (tanpa membedakan huruf besar/kecil)
 *
 * Polanya sama dengan accommodations.js: titik pusat dari ORIGIN_CTE, titik layanan dari
 * pointGeog('t'), disaring ST_DWithin (memakai indeks sql/02), diurutkan dengan ST_Distance.
 */
const TRANSPORTS_SQL = `
WITH ${ORIGIN_CTE}
SELECT
  t.transport_id,
  t.service_name,
  t.vehicle_type,
  t.rental_scheme,
  t.capacity,
  t.base_price,
  t.price_unit,
  t.address,
  t.latitude,
  t.longitude,
  ST_Distance(${pointGeog('t')}, o.geog) AS distance_m
FROM transport_services t
CROSS JOIN origin o
WHERE t.latitude IS NOT NULL
  AND t.longitude IS NOT NULL
  AND ST_DWithin(${pointGeog('t')}, o.geog, $2::float8)
  AND ($4::text IS NULL OR lower(t.vehicle_type) = lower($4::text))
ORDER BY distance_m ASC, t.transport_id ASC
LIMIT $3::int
`;

/** Mengubah satu baris database menjadi objek respons (angka dari NUMERIC dikembalikan pg sebagai string). */
function mapTransport(row) {
  return {
    id: row.transport_id,
    service_name: row.service_name,
    vehicle_type: row.vehicle_type,
    rental_scheme: row.rental_scheme,
    capacity: Number(row.capacity),
    base_price: Number(row.base_price),
    price_unit: row.price_unit,
    address: row.address,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    distance_m: roundDistance(row.distance_m),
  };
}

async function findTransports(db, { destinationId, radius, limit, vehicleType }) {
  const result = await db.query(TRANSPORTS_SQL, [destinationId, radius, limit, vehicleType]);
  return result.rows.map(mapTransport);
}

module.exports = { TRANSPORTS_SQL, findTransports, mapTransport };
