'use strict';

const crypto = require('node:crypto');

const sha1 = (text) => crypto.createHash('sha1').update(text).digest('hex');

function centerOf(bbox) {
  return {
    lat: Math.round(((bbox.south + bbox.north) / 2) * 1e6) / 1e6,
    lng: Math.round(((bbox.west + bbox.east) / 2) * 1e6) / 1e6,
  };
}

/**
 * Manifest = "daftar belanja" yang dibaca aplikasi sebelum mengunduh peta satu wilayah:
 * kotak wilayah, daftar tile per zoom, perkiraan ukuran unduhan, alamat pin destinasi, dan versi.
 * `version` berubah bila destinasi di wilayah itu berubah (jumlah, titik, atau waktu pembaruan),
 * jadi aplikasi tahu kapan paket lamanya perlu diperbarui.
 */
function buildManifest({ region, bbox, plan, paddingKm, tileUrlTemplate }) {
  const version = sha1(JSON.stringify([
    region.regency_id, region.destination_count, region.last_updated,
    region.bbox, plan.zoom_min, plan.zoom_max, paddingKm,
  ])).slice(0, 12);

  return {
    region: {
      regency_id: region.regency_id,
      name: region.name,
      province_id: region.province_id,
      province_name: region.province_name,
      destination_count: region.destination_count,
    },
    version,
    bbox,
    center: centerOf(bbox),
    padding_km: paddingKm,
    tiles: {
      url_template: tileUrlTemplate,
      zoom_min: plan.zoom_min,
      zoom_max: plan.zoom_max,
      levels: plan.levels,
      total_tiles: plan.total_tiles,
      estimated_bytes: plan.estimated_bytes,
      estimated_mb: Math.round((plan.estimated_bytes / 1048576) * 10) / 10,
    },
    destinations_url: `/api/v1/offline-maps/regions/${region.regency_id}/destinations`,
  };
}

/** Pin destinasi dalam format GeoJSON (urutan koordinat GeoJSON: [bujur, lintang]). */
function buildPinsGeoJson(region, destinations) {
  return {
    type: 'FeatureCollection',
    properties: {
      regency_id: region.regency_id,
      name: region.name,
      count: destinations.length,
      last_updated: region.last_updated,
    },
    features: destinations.map((d) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [d.longitude, d.latitude] },
      properties: { id: d.id, name: d.name, slug: d.slug, category: d.category, address: d.address },
    })),
  };
}

/** ETag = sidik isi respons. Isi sama -> ETag sama, jadi aplikasi cukup menerima 304 tanpa mengunduh ulang. */
function etagOf(payload) {
  return `"${sha1(payload).slice(0, 20)}"`;
}

/** Mencocokkan header If-None-Match (boleh `*`, daftar dipisah koma, dan awalan W/) dengan ETag saat ini. */
function isNotModified(ifNoneMatch, etag) {
  if (!ifNoneMatch) return false;
  if (ifNoneMatch.trim() === '*') return true;
  return ifNoneMatch.split(',').some((candidate) => candidate.trim().replace(/^W\//, '') === etag);
}

module.exports = { buildManifest, buildPinsGeoJson, centerOf, etagOf, isNotModified };
