'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { parseRegionId, parseTileParams, parseListParams } = require('../src/offline/validate');

const tile = (obj) => parseTileParams(new URLSearchParams(obj));
const list = (obj) => parseListParams(new URLSearchParams(obj));

test('id wilayah: bilangan bulat positif saja', () => {
  assert.equal(parseRegionId('5315'), 5315);
  assert.equal(parseRegionId('1'), 1);
  for (const bad of ['0', '-1', 'abc', '12a', '1e3', ' 12', '12 ', '01', '9.5', '', '1234567890',
    '5315;DROP TABLE destinations', "5315' OR '1'='1", null, undefined, 5315]) {
    assert.equal(parseRegionId(bad), null, `id ${JSON.stringify(bad)} harus ditolak`);
  }
});

test('tile: semua parameter opsional, default zoom 10 sampai 14 dan padding 2 km', () => {
  const r = tile({});
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { zoomMin: 10, zoomMax: 14, paddingKm: 2 });
});

test('tile: zoom_min dan zoom_max bilangan bulat 0..18', () => {
  assert.equal(tile({ zoom_min: '0', zoom_max: '18' }).ok, true);
  for (const bad of ['-1', '19', '1.5', 'abc', '', '1e1']) {
    const a = tile({ zoom_min: bad });
    assert.equal(a.ok, false, `zoom_min=${bad}`);
    assert.equal(a.details[0].field, 'zoom_min');
    const b = tile({ zoom_max: bad });
    assert.equal(b.ok, false, `zoom_max=${bad}`);
    assert.equal(b.details[0].field, 'zoom_max');
  }
});

test('tile: zoom_max tidak boleh lebih kecil dari zoom_min', () => {
  const r = tile({ zoom_min: '12', zoom_max: '11' });
  assert.equal(r.ok, false);
  assert.equal(r.details[0].field, 'zoom_max');
  assert.equal(tile({ zoom_min: '12', zoom_max: '12' }).ok, true);
  // zoom_min saja di atas default zoom_max (14) juga ditolak
  assert.equal(tile({ zoom_min: '15' }).ok, false);
});

test('tile: padding_km 0..50, boleh desimal', () => {
  assert.equal(tile({ padding_km: '0' }).value.paddingKm, 0);
  assert.equal(tile({ padding_km: '0.5' }).value.paddingKm, 0.5);
  assert.equal(tile({ padding_km: '50' }).ok, true);
  for (const bad of ['-1', '50.1', 'abc', '', 'Infinity', '1e999']) {
    const r = tile({ padding_km: bad });
    assert.equal(r.ok, false, `padding_km=${bad}`);
    assert.equal(r.details[0].field, 'padding_km');
  }
});

test('tile: semua kesalahan dilaporkan sekaligus per field', () => {
  const r = tile({ zoom_min: 'x', zoom_max: '99', padding_km: '-5' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.details.map((d) => d.field).sort(), ['padding_km', 'zoom_max', 'zoom_min']);
});

test('daftar: default limit 50, offset 0, tanpa filter provinsi', () => {
  const r = list({});
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { limit: 50, offset: 0, provinceId: null });
});

test('daftar: limit 1..200, offset 0 atau lebih, province_id bilangan bulat positif', () => {
  assert.deepEqual(list({ limit: '200', offset: '40', province_id: '53' }).value, { limit: 200, offset: 40, provinceId: 53 });
  for (const bad of ['0', '201', '-1', 'abc', '2.5', '']) {
    assert.equal(list({ limit: bad }).ok, false, `limit=${bad}`);
  }
  for (const bad of ['-1', 'abc', '1.5', '']) {
    assert.equal(list({ offset: bad }).ok, false, `offset=${bad}`);
  }
  for (const bad of ['0', '-3', 'abc', '5 3', '']) {
    const r = list({ province_id: bad });
    assert.equal(r.ok, false, `province_id=${bad}`);
    assert.equal(r.details[0].field, 'province_id');
  }
});
