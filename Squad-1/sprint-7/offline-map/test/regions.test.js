'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  REGIONS_SQL, REGION_BY_ID_SQL, REGION_DESTINATIONS_SQL,
  findRegions, findRegionById, findRegionDestinations, mapRegion, mapPin,
} = require('../src/offline/regions');

// Database palsu: mencatat query dan mengembalikan baris yang sudah disiapkan.
function fakeDb(rows) {
  const calls = [];
  return { calls, async query(sql, args) { calls.push({ sql, args }); return { rows }; } };
}

const ROW = {
  regency_id: '5315', regency_name: 'Kabupaten Manggarai Barat', province_id: '53', province_name: 'Nusa Tenggara Timur',
  destination_count: '4', west: '119.49', south: '-8.65', east: '119.8877', north: '-8.4967',
  last_updated: new Date('2026-12-14T05:09:01.446Z'),
};

test('SQL wilayah: hanya destinasi approved, dikelompokkan per kabupaten, urut provinsi lalu nama', () => {
  for (const sql of [REGIONS_SQL, REGION_BY_ID_SQL]) {
    assert.match(sql, /d\.status = 'approved'/);
    assert.match(sql, /GROUP BY r\.id, r\.name, p\.id, p\.name/);
    assert.match(sql, /MIN\(d\.longitude\)/);
    assert.match(sql, /MAX\(d\.latitude\)/);
  }
  assert.match(REGIONS_SQL, /ORDER BY p\.name ASC, r\.name ASC/);
  assert.match(REGIONS_SQL, /LIMIT \$1::int OFFSET \$2::int/);
  assert.match(REGIONS_SQL, /\$3::int IS NULL OR p\.id = \$3::int/);
  assert.match(REGION_BY_ID_SQL, /r\.id = \$1::int/);
  assert.match(REGION_DESTINATIONS_SQL, /d\.status = 'approved' AND d\.regency_id = \$1::int/);
});

test('SQL wilayah: tidak menyentuh tabel Squad lain dan semua nilai lewat parameter', () => {
  for (const sql of [REGIONS_SQL, REGION_BY_ID_SQL, REGION_DESTINATIONS_SQL]) {
    assert.doesNotMatch(sql, /accommodation|transport/i);
    assert.doesNotMatch(sql, /\$\{|'\s*\+/);
  }
});

test('indeks sql/01 sejalan dengan query: parsial untuk status approved pada regency_id', () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'sql', '01_index_offline.sql'), 'utf8');
  assert.match(sql, /CREATE INDEX IF NOT EXISTS idx_destinations_regency_approved/);
  assert.match(sql, /ON destinations \(regency_id\)/);
  assert.match(sql, /WHERE status = 'approved'/);
});

test('findRegions: mengirim argumen (limit, offset, province) dengan urutan benar', async () => {
  const db = fakeDb([]);
  await findRegions(db, { limit: 25, offset: 50, provinceId: 53 });
  assert.equal(db.calls[0].sql, REGIONS_SQL);
  assert.deepEqual(db.calls[0].args, [25, 50, 53]);
  await findRegions(db, { limit: 50, offset: 0, provinceId: null });
  assert.deepEqual(db.calls[1].args, [50, 0, null]);
});

test('mapRegion: angka dari teks menjadi angka, tanggal menjadi ISO', () => {
  assert.deepEqual(mapRegion(ROW), {
    regency_id: 5315, name: 'Kabupaten Manggarai Barat', province_id: 53, province_name: 'Nusa Tenggara Timur',
    destination_count: 4,
    bbox: { west: 119.49, south: -8.65, east: 119.8877, north: -8.4967 },
    last_updated: '2026-12-14T05:09:01.446Z',
  });
});

test('mapRegion: tanggal kosong atau rusak menjadi null', () => {
  assert.equal(mapRegion({ ...ROW, last_updated: null }).last_updated, null);
  assert.equal(mapRegion({ ...ROW, last_updated: 'bukan tanggal' }).last_updated, null);
});

test('findRegionById: null bila tidak ada baris, objek wilayah bila ada', async () => {
  assert.equal(await findRegionById(fakeDb([]), 9999), null);
  const db = fakeDb([ROW]);
  const region = await findRegionById(db, 5315);
  assert.equal(region.regency_id, 5315);
  assert.equal(db.calls[0].sql, REGION_BY_ID_SQL);
  assert.deepEqual(db.calls[0].args, [5315]);
});

test('findRegionDestinations: pin dengan koordinat angka dan alamat kosong menjadi null', async () => {
  const db = fakeDb([{
    id: 'abc', name: 'Pulau Padar', slug: 'pulau-padar', category: 'Wisata Alam',
    latitude: '-8.65', longitude: '119.583', address: undefined, updated_at: '2026-12-14T05:09:01.446Z',
  }]);
  const pins = await findRegionDestinations(db, 5315);
  assert.equal(db.calls[0].sql, REGION_DESTINATIONS_SQL);
  assert.deepEqual(db.calls[0].args, [5315]);
  assert.deepEqual(pins, [{
    id: 'abc', name: 'Pulau Padar', slug: 'pulau-padar', category: 'Wisata Alam',
    latitude: -8.65, longitude: 119.583, address: null, updated_at: '2026-12-14T05:09:01.446Z',
  }]);
  assert.equal(mapPin({ id: 'x', name: 'y', slug: 'z', category: 'c', latitude: 1, longitude: 2, address: 'Jl. A' }).address, 'Jl. A');
});
