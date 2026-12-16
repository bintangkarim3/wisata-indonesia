'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { lonToTileX, latToTileY, padBbox, planTiles, MAX_MERCATOR_LAT } = require('../src/offline/tile-math');

// Nilai acuan di bawah dicocokkan dengan perhitungan terpisah memakai rumus lain (asinh).

test('tile: titik (0,0) di zoom 1 ada di tile (1,1); zoom 0 selalu tile (0,0)', () => {
  assert.equal(lonToTileX(0, 1), 1);
  assert.equal(latToTileY(0, 1), 1);
  assert.equal(lonToTileX(110.36708, 0), 0);
  assert.equal(latToTileY(-7.78278, 0), 0);
});

test('tile: Tugu Yogyakarta di zoom 10 dan 14', () => {
  assert.deepEqual([lonToTileX(110.36708, 10), latToTileY(-7.78278, 10)], [825, 534]);
  assert.deepEqual([lonToTileX(110.36708, 14), latToTileY(-7.78278, 14)], [13214, 8547]);
});

test('tile: titik di Manggarai Barat di zoom 12', () => {
  assert.deepEqual([lonToTileX(119.49, 12), latToTileY(-8.65, 12)], [3407, 2146]);
});

test('tile: nilai di luar batas dijepit ke tile paling pinggir', () => {
  const z = 5;
  const last = 2 ** z - 1;
  assert.equal(lonToTileX(-180, z), 0);
  assert.equal(lonToTileX(180, z), last);
  assert.equal(lonToTileX(-500, z), 0);
  assert.equal(lonToTileX(500, z), last);
  assert.equal(latToTileY(90, z), 0);
  assert.equal(latToTileY(-90, z), last);
});

test('tile: utara punya y lebih kecil dari selatan', () => {
  assert.ok(latToTileY(10, 8) < latToTileY(-10, 8));
});

test('planTiles: seluruh dunia di zoom z berisi 4^z tile', () => {
  const dunia = { west: -180, south: -MAX_MERCATOR_LAT, east: 180, north: MAX_MERCATOR_LAT };
  for (let z = 0; z <= 6; z += 1) {
    assert.equal(planTiles(dunia, z, z, 1).total_tiles, 4 ** z, `zoom ${z}`);
  }
});

test('planTiles: jumlah tile per level = kolom x baris, total = jumlah semua level, ukuran = total x rata-rata', () => {
  const bbox = { west: 119.471827, south: -8.668087, east: 119.905873, north: -8.478613 };
  const plan = planTiles(bbox, 10, 14, 20000);
  assert.equal(plan.zoom_min, 10);
  assert.equal(plan.zoom_max, 14);
  assert.equal(plan.levels.length, 5);
  for (const lv of plan.levels) {
    assert.equal(lv.count, (lv.x_max - lv.x_min + 1) * (lv.y_max - lv.y_min + 1));
  }
  assert.deepEqual(plan.levels.map((lv) => lv.count), [3, 8, 24, 66, 210]);
  assert.equal(plan.total_tiles, 311);
  assert.equal(plan.estimated_bytes, 311 * 20000);
});

test('planTiles: makin besar zoom, tile tidak pernah berkurang', () => {
  const bbox = { west: 110.2, south: -8.1, east: 110.6, north: -7.6 };
  const { levels } = planTiles(bbox, 0, 16, 1);
  for (let i = 1; i < levels.length; i += 1) {
    assert.ok(levels[i].count >= levels[i - 1].count, `zoom ${levels[i].z}`);
  }
});

test('planTiles: satu titik tetap menghasilkan minimal satu tile per zoom', () => {
  const titik = { west: 119.055, south: -9.602, east: 119.055, north: -9.602 };
  const plan = planTiles(titik, 8, 12, 1);
  assert.deepEqual(plan.levels.map((lv) => lv.count), [1, 1, 1, 1, 1]);
});

test('planTiles: setiap titik di dalam kotak wilayah jatuh di dalam rentang tile yang direncanakan', () => {
  const bbox = { west: 119.471827, south: -8.668087, east: 119.905873, north: -8.478613 };
  const plan = planTiles(bbox, 6, 15, 1);
  let seed = 12345; // pembangkit angka acak sederhana supaya hasil tes selalu sama
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 200; i += 1) {
    const lon = bbox.west + rand() * (bbox.east - bbox.west);
    const lat = bbox.south + rand() * (bbox.north - bbox.south);
    for (const lv of plan.levels) {
      const x = lonToTileX(lon, lv.z);
      const y = latToTileY(lat, lv.z);
      assert.ok(x >= lv.x_min && x <= lv.x_max, `x zoom ${lv.z}`);
      assert.ok(y >= lv.y_min && y <= lv.y_max, `y zoom ${lv.z}`);
    }
  }
});

test('padBbox: padding 0 tidak mengubah kotak, padding positif melebarkan ke semua arah', () => {
  const bbox = { west: 119.49, south: -8.65, east: 119.8877, north: -8.4967 };
  assert.deepEqual(padBbox(bbox, 0), bbox);
  const p = padBbox(bbox, 2);
  assert.ok(p.west < bbox.west && p.south < bbox.south && p.east > bbox.east && p.north > bbox.north);
  assert.deepEqual(p, { west: 119.471827, south: -8.668087, east: 119.905873, north: -8.478613 });
});

test('padBbox: 110,574 km = 1 derajat lintang di khatulistiwa', () => {
  const p = padBbox({ west: 0, south: 0, east: 0, north: 0 }, 110.574);
  assert.equal(p.south, -1);
  assert.equal(p.north, 1);
  assert.ok(Math.abs(p.east - 0.993299) < 1e-5);
});

test('padBbox: hasil dijepit ke batas peta dunia', () => {
  const p = padBbox({ west: -179.9, south: -85, east: 179.9, north: 85 }, 50);
  assert.equal(p.west, -180);
  assert.equal(p.east, 180);
  assert.ok(p.north <= MAX_MERCATOR_LAT && p.south >= -MAX_MERCATOR_LAT);
});
