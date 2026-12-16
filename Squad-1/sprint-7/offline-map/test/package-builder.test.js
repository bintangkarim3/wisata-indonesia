'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { buildManifest, buildPinsGeoJson, centerOf, etagOf, isNotModified } = require('../src/offline/package-builder');
const { padBbox, planTiles } = require('../src/offline/tile-math');

const REGION = {
  regency_id: 5315, name: 'Kabupaten Manggarai Barat', province_id: 53, province_name: 'Nusa Tenggara Timur',
  destination_count: 4, bbox: { west: 119.49, south: -8.65, east: 119.8877, north: -8.4967 },
  last_updated: '2026-12-14T05:09:01.446Z',
};
const TEMPLATE = 'https://tiles.example.com/{z}/{x}/{y}.png';

function manifestFor(region = REGION, zoomMin = 10, zoomMax = 14, paddingKm = 2) {
  const bbox = padBbox(region.bbox, paddingKm);
  const plan = planTiles(bbox, zoomMin, zoomMax, 20000);
  return buildManifest({ region, bbox, plan, paddingKm, tileUrlTemplate: TEMPLATE });
}

test('manifest: berisi wilayah, kotak, pusat, rencana tile, dan alamat pin', () => {
  const m = manifestFor();
  assert.deepEqual(m.region, {
    regency_id: 5315, name: 'Kabupaten Manggarai Barat', province_id: 53,
    province_name: 'Nusa Tenggara Timur', destination_count: 4,
  });
  assert.deepEqual(m.bbox, { west: 119.471827, south: -8.668087, east: 119.905873, north: -8.478613 });
  assert.deepEqual(m.center, { lat: -8.57335, lng: 119.68885 });
  assert.equal(m.padding_km, 2);
  assert.equal(m.tiles.url_template, TEMPLATE);
  assert.equal(m.tiles.zoom_min, 10);
  assert.equal(m.tiles.zoom_max, 14);
  assert.equal(m.tiles.total_tiles, 311);
  assert.equal(m.tiles.estimated_bytes, 6220000);
  assert.equal(m.tiles.estimated_mb, 5.9);
  assert.equal(m.tiles.levels.length, 5);
  assert.equal(m.destinations_url, '/api/v1/offline-maps/regions/5315/destinations');
});

test('manifest: version berupa 12 karakter heksadesimal, stabil untuk masukan yang sama', () => {
  const a = manifestFor();
  const b = manifestFor();
  assert.match(a.version, /^[0-9a-f]{12}$/);
  assert.equal(a.version, b.version);
});

test('manifest: version berubah bila destinasi, waktu pembaruan, zoom, atau padding berubah', () => {
  const dasar = manifestFor().version;
  assert.notEqual(manifestFor({ ...REGION, destination_count: 5 }).version, dasar);
  assert.notEqual(manifestFor({ ...REGION, last_updated: '2026-12-15T00:00:00.000Z' }).version, dasar);
  assert.notEqual(manifestFor({ ...REGION, bbox: { ...REGION.bbox, east: 120 } }).version, dasar);
  assert.notEqual(manifestFor(REGION, 10, 15).version, dasar);
  assert.notEqual(manifestFor(REGION, 11, 14).version, dasar);
  assert.notEqual(manifestFor(REGION, 10, 14, 3).version, dasar);
});

test('centerOf: titik tengah kotak', () => {
  assert.deepEqual(centerOf({ west: 10, south: -2, east: 12, north: 4 }), { lat: 1, lng: 11 });
});

test('pin GeoJSON: koordinat berurutan [bujur, lintang], jumlah dan properti sesuai', () => {
  const geo = buildPinsGeoJson(REGION, [
    { id: 'a', name: 'Pulau Padar', slug: 'pulau-padar', category: 'Wisata Alam', latitude: -8.65, longitude: 119.583, address: null },
    { id: 'b', name: 'Labuan Bajo', slug: 'labuan-bajo', category: 'Wisata Alam', latitude: -8.4967, longitude: 119.8877, address: 'Labuan Bajo' },
  ]);
  assert.equal(geo.type, 'FeatureCollection');
  assert.equal(geo.properties.count, 2);
  assert.equal(geo.properties.regency_id, 5315);
  assert.deepEqual(geo.features[0].geometry, { type: 'Point', coordinates: [119.583, -8.65] });
  assert.deepEqual(geo.features[0].properties, {
    id: 'a', name: 'Pulau Padar', slug: 'pulau-padar', category: 'Wisata Alam', address: null,
  });
  assert.equal(geo.features[1].geometry.coordinates[0], 119.8877);
});

test('pin GeoJSON: wilayah tanpa destinasi menghasilkan daftar fitur kosong', () => {
  const geo = buildPinsGeoJson(REGION, []);
  assert.deepEqual(geo.features, []);
  assert.equal(geo.properties.count, 0);
});

test('ETag: berkutip, stabil untuk isi sama, berbeda untuk isi berbeda', () => {
  const a = etagOf('{"x":1}');
  assert.match(a, /^"[0-9a-f]{20}"$/);
  assert.equal(a, etagOf('{"x":1}'));
  assert.notEqual(a, etagOf('{"x":2}'));
});

test('If-None-Match: cocok persis, awalan W/, daftar, dan tanda bintang', () => {
  const etag = etagOf('isi');
  assert.equal(isNotModified(etag, etag), true);
  assert.equal(isNotModified(`W/${etag}`, etag), true);
  assert.equal(isNotModified(`"lain", ${etag}`, etag), true);
  assert.equal(isNotModified('*', etag), true);
});

test('If-None-Match: tidak cocok, kosong, atau tidak ada -> bukan 304', () => {
  const etag = etagOf('isi');
  assert.equal(isNotModified('"lain"', etag), false);
  assert.equal(isNotModified('', etag), false);
  assert.equal(isNotModified(undefined, etag), false);
  assert.equal(isNotModified(etag.slice(1, -1), etag), false, 'tanpa tanda kutip tidak dianggap cocok');
});
