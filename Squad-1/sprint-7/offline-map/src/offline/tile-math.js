'use strict';

// Hitungan tile peta (skema "slippy map" XYZ yang dipakai OpenStreetMap, Mapbox, dan Google).
// Satu tile = kotak gambar peta. Di zoom z dunia dibagi 2^z kolom dan 2^z baris.
// Semakin besar zoom, semakin detail dan semakin banyak tile yang harus diunduh.

const MAX_MERCATOR_LAT = 85.0511287798066; // batas lintang peta Web Mercator
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON_EQUATOR = 111.32;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const round6 = (v) => Math.round(v * 1e6) / 1e6;

/** Nomor kolom tile (x) untuk bujur `lon` di zoom `zoom`. */
function lonToTileX(lon, zoom) {
  const n = 2 ** zoom;
  return clamp(Math.floor(((lon + 180) / 360) * n), 0, n - 1);
}

/** Nomor baris tile (y) untuk lintang `lat` di zoom `zoom`. y = 0 adalah baris paling utara. */
function latToTileY(lat, zoom) {
  const n = 2 ** zoom;
  const rad = (clamp(lat, -MAX_MERCATOR_LAT, MAX_MERCATOR_LAT) * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return clamp(y, 0, n - 1);
}

/**
 * Memperluas kotak wilayah `bbox` {west, south, east, north} sejauh `paddingKm` ke semua arah,
 * supaya peta tidak terpotong tepat di destinasi paling pinggir.
 * Selisih bujur dihitung di lintang yang paling jauh dari khatulistiwa (hasilnya sedikit lebih lebar, aman).
 */
function padBbox(bbox, paddingKm) {
  const refLat = Math.max(Math.abs(bbox.south), Math.abs(bbox.north));
  const dLat = paddingKm / KM_PER_DEG_LAT;
  const dLon = paddingKm / (KM_PER_DEG_LON_EQUATOR * Math.cos((refLat * Math.PI) / 180));
  return {
    west: clamp(round6(bbox.west - dLon), -180, 180),
    south: clamp(round6(bbox.south - dLat), -MAX_MERCATOR_LAT, MAX_MERCATOR_LAT),
    east: clamp(round6(bbox.east + dLon), -180, 180),
    north: clamp(round6(bbox.north + dLat), -MAX_MERCATOR_LAT, MAX_MERCATOR_LAT),
  };
}

/**
 * Menghitung tile apa saja yang menutupi `bbox` untuk setiap zoom dari zoomMin sampai zoomMax.
 * Catatan: kotak wilayah diasumsikan tidak melewati garis bujur 180 derajat (aman untuk Indonesia).
 */
function planTiles(bbox, zoomMin, zoomMax, avgTileBytes) {
  const levels = [];
  let total = 0;
  for (let z = zoomMin; z <= zoomMax; z += 1) {
    const xMin = lonToTileX(bbox.west, z);
    const xMax = lonToTileX(bbox.east, z);
    const yMin = latToTileY(bbox.north, z);
    const yMax = latToTileY(bbox.south, z);
    const count = (xMax - xMin + 1) * (yMax - yMin + 1);
    levels.push({ z, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax, count });
    total += count;
  }
  return {
    zoom_min: zoomMin,
    zoom_max: zoomMax,
    levels,
    total_tiles: total,
    estimated_bytes: total * avgTileBytes,
  };
}

module.exports = { lonToTileX, latToTileY, padBbox, planTiles, MAX_MERCATOR_LAT };
