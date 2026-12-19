'use strict';

// Test integrasi terhadap PostgreSQL + PostGIS SUNGGUHAN.
// Hanya jalan bila DATABASE_URL diatur dan sql/01–04 sudah dijalankan; tanpa itu test DILEWATI (skip).
//   PowerShell:  $env:DATABASE_URL="postgresql://nusantara:nusantara_dev@localhost:5432/nusantarago"; npm test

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
  server = createServer(pool);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (pool) await pool.end();
});

const get = async (path) => {
  const res = await fetch(base + path);
  return { status: res.status, body: await res.json() };
};

test('integrasi: Tugu Yogyakarta radius 5000 m -> transportasi demo terdekat dulu', { skip }, async () => {
  const { status, body } = await get('/api/v1/destinations/tugu-yogyakarta/proximity?radius=5000&type=transport');
  assert.equal(status, 200);
  const names = body.data.transports.map((t) => t.service_name);
  assert.deepEqual(names.slice(0, 3), [
    '[DEMO] Rental Mobil Tugu', '[DEMO] Rental Motor Malioboro', '[DEMO] Bus Pariwisata Yogyakarta',
  ]);
  const jarak = body.data.transports.map((t) => t.distance_m);
  assert.deepEqual([...jarak].sort((a, b) => a - b), jarak, 'harus urut dari yang terdekat');
  assert.ok(jarak.every((d) => d <= 5000));
});

test('integrasi: layanan jauh dan tanpa koordinat tidak ikut muncul', { skip }, async () => {
  const { body } = await get('/api/v1/destinations/tugu-yogyakarta/proximity?radius=5000');
  const names = body.data.transports.map((t) => t.service_name);
  assert.ok(!names.includes('[DEMO] Jeep Wisata Parangtritis'));
  assert.ok(!names.includes('[DEMO] Rental Mobil Tanpa Koordinat'));
  assert.ok(!names.some((n) => /Indramayu/.test(n)));
});

test('integrasi: filter vehicle_type tidak membedakan huruf besar/kecil', { skip }, async () => {
  const { body } = await get('/api/v1/destinations/tugu-yogyakarta/proximity?type=transport&vehicle_type=motor');
  assert.ok(body.data.transports.length >= 1);
  assert.ok(body.data.transports.every((t) => t.vehicle_type.toLowerCase() === 'motor'));
});

test('integrasi: penginapan dan transportasi muncul bersama (type=all)', { skip }, async () => {
  const { body } = await get('/api/v1/destinations/tugu-yogyakarta/proximity');
  assert.ok(body.data.accommodations.length >= 1);
  assert.ok(body.data.transports.length >= 1);
  assert.equal(body.meta.accommodation_count, body.data.accommodations.length);
  assert.equal(body.meta.transport_count, body.data.transports.length);
});

test('integrasi: Pantai Parangtritis -> jeep Parangtritis muncul', { skip }, async () => {
  const { body } = await get('/api/v1/destinations/pantai-parangtritis/proximity?type=transport&radius=5000');
  assert.ok(body.data.transports.some((t) => t.service_name === '[DEMO] Jeep Wisata Parangtritis'));
});

test('integrasi: destinasi pending -> 404', { skip }, async () => {
  const { status, body } = await get('/api/v1/destinations/usulan-warga-sprint-5/proximity');
  assert.equal(status, 404);
  assert.equal(body.error.code, 'DESTINATION_NOT_FOUND');
});
