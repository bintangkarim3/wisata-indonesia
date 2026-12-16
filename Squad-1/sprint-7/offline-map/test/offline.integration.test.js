'use strict';

// Test integrasi terhadap PostgreSQL SUNGGUHAN.
// Hanya jalan bila DATABASE_URL diatur dan sql/01 dan sql/02 sudah dijalankan; tanpa itu test DILEWATI (skip).
//   PowerShell:  $env:DATABASE_URL="postgresql://postgres:PASSWORD@localhost:5432/nusantarago"; npm test
//
// Asersinya sengaja tidak memakai jumlah pasti: database tim bisa berisi destinasi lain di wilayah yang sama.
// Yang dicek adalah data demo (Manggarai Barat) selalu ada, urutan benar, dan data pending tidak pernah bocor.

const test = require('node:test');
const assert = require('node:assert/strict');

const skip = process.env.DATABASE_URL ? false : 'DATABASE_URL belum diatur (test integrasi dilewati)';

let pool;
let server;
let base;

test.before(async () => {
  if (skip) return;
  const { createPool } = require('../src/db');
  const { createServer } = require('../src/server');
  pool = createPool();
  server = createServer(pool, { logger: { error: () => {} } });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (pool) await pool.end();
});

const get = async (path, headers) => {
  const res = await fetch(base + path, { headers });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
};

const DEMO_SLUGS = ['labuan-bajo', 'pulau-kanawa', 'pulau-komodo', 'pulau-padar'];

test('integrasi: daftar wilayah memuat Manggarai Barat dan Sumba Barat Daya, tanpa wilayah yang hanya berisi destinasi pending', { skip }, async () => {
  const { status, body } = await get('/api/v1/offline-maps/regions?limit=200');
  assert.equal(status, 200);
  const ids = body.data.map((r) => r.regency_id);
  assert.ok(ids.includes(5315), 'Manggarai Barat harus ada');
  assert.ok(ids.includes(5317), 'Sumba Barat Daya harus ada');
  assert.ok(!ids.includes(5319), 'Manggarai Timur hanya berisi destinasi pending, tidak boleh muncul');
  const mb = body.data.find((r) => r.regency_id === 5315);
  assert.ok(mb.destination_count >= 4);
  assert.ok(mb.bbox.west <= 119.49 && mb.bbox.east >= 119.8877, 'kotak harus memuat semua titik demo (bujur)');
  assert.ok(mb.bbox.south <= -8.65 && mb.bbox.north >= -8.4967, 'kotak harus memuat semua titik demo (lintang)');
});

test('integrasi: filter province_id dan urutan nama provinsi lalu kabupaten', { skip }, async () => {
  const { body } = await get('/api/v1/offline-maps/regions?province_id=53&limit=200');
  assert.ok(body.data.length >= 2);
  assert.ok(body.data.every((r) => r.province_id === 53));
  const names = body.data.map((r) => r.name);
  assert.deepEqual([...names].sort((a, b) => a.localeCompare(b)), names.slice().sort((a, b) => a.localeCompare(b)));
  assert.equal(body.data.findIndex((r) => r.regency_id === 5315) < body.data.findIndex((r) => r.regency_id === 5317), true,
    'Manggarai Barat harus sebelum Sumba Barat Daya (urut nama)');
});

test('integrasi: manifest Manggarai Barat -> rencana tile konsisten dengan kotak wilayah', { skip }, async () => {
  const { status, body } = await get('/api/v1/offline-maps/regions/5315/manifest');
  assert.equal(status, 200);
  const m = body.data;
  assert.equal(m.tiles.levels.length, 5);
  assert.equal(m.tiles.total_tiles, m.tiles.levels.reduce((sum, l) => sum + l.count, 0));
  assert.equal(m.tiles.estimated_bytes, m.tiles.total_tiles * 20000);
  assert.ok(m.bbox.west < 119.49 && m.bbox.east > 119.8877, 'padding harus melebarkan kotak');
  assert.match(m.version, /^[0-9a-f]{12}$/);
});

test('integrasi: pin destinasi Manggarai Barat berurutan nama, hanya approved', { skip }, async () => {
  const { status, body } = await get('/api/v1/offline-maps/regions/5315/destinations');
  assert.equal(status, 200);
  const slugs = body.features.map((f) => f.properties.slug);
  for (const slug of DEMO_SLUGS) assert.ok(slugs.includes(slug), `${slug} harus ada`);
  assert.ok(!slugs.includes('usulan-warga-sprint-7'));
  const names = body.features.map((f) => f.properties.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)), 'harus urut nama');
  const padar = body.features.find((f) => f.properties.slug === 'pulau-padar');
  assert.deepEqual(padar.geometry.coordinates, [119.583, -8.65]);
});

test('integrasi: wilayah dengan destinasi pending saja dan wilayah tak dikenal -> 404', { skip }, async () => {
  for (const id of [5319, 999999]) {
    for (const suffix of ['manifest', 'destinations']) {
      const { status, body } = await get(`/api/v1/offline-maps/regions/${id}/${suffix}`);
      assert.equal(status, 404, `${id}/${suffix}`);
      assert.equal(body.error.code, 'REGION_NOT_FOUND');
    }
  }
});

test('integrasi: ETag stabil antar permintaan dan 304 untuk If-None-Match yang cocok', { skip }, async () => {
  const a = await get('/api/v1/offline-maps/regions/5315/manifest');
  const b = await get('/api/v1/offline-maps/regions/5315/manifest');
  assert.equal(a.headers.get('etag'), b.headers.get('etag'));
  assert.equal(a.body.data.version, b.body.data.version);
  const cached = await get('/api/v1/offline-maps/regions/5315/manifest', { 'If-None-Match': a.headers.get('etag') });
  assert.equal(cached.status, 304);
});

test('integrasi: wilayah satu titik (Sumba Barat Daya) dan batas MAX_TILES', { skip }, async () => {
  const one = await get('/api/v1/offline-maps/regions/5317/manifest?zoom_min=10&zoom_max=14');
  assert.equal(one.status, 200);
  assert.ok(one.body.data.tiles.total_tiles >= 5, 'minimal 1 tile per zoom');
  const huge = await get('/api/v1/offline-maps/regions/5315/manifest?zoom_min=0&zoom_max=18&padding_km=50');
  assert.equal(huge.status, 422);
  assert.equal(huge.body.error.code, 'AREA_TOO_LARGE');
});
