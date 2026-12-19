'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { TRANSPORTS_SQL, findTransports, mapTransport } = require('../src/proximity/transports');

const squash = (s) => s.replace(/\s+/g, ' ');

test('SQL transportasi: ST_DWithin pada titik geography, urut jarak terdekat, ada LIMIT', () => {
  const sql = squash(TRANSPORTS_SQL);
  assert.match(sql, /ST_DWithin\(ST_SetSRID\(ST_MakePoint\(t\.longitude::float8, t\.latitude::float8\), 4326\)::geography, o\.geog, \$2::float8\)/);
  assert.match(sql, /ST_Distance\(ST_SetSRID\(ST_MakePoint\(t\.longitude::float8, t\.latitude::float8\), 4326\)::geography, o\.geog\) AS distance_m/);
  assert.match(sql, /ORDER BY distance_m ASC, t\.transport_id ASC/);
  assert.match(sql, /LIMIT \$3::int/);
});

test('SQL transportasi: baris tanpa koordinat dikecualikan', () => {
  const sql = squash(TRANSPORTS_SQL);
  assert.match(sql, /t\.latitude IS NOT NULL/);
  assert.match(sql, /t\.longitude IS NOT NULL/);
});

test('SQL transportasi: titik pusat diambil dari destinasi lewat id', () => {
  assert.match(squash(TRANSPORTS_SQL), /SELECT coordinates::geography AS geog FROM destinations WHERE id = \$1::uuid/);
});

test('SQL transportasi: filter jenis kendaraan tidak membedakan huruf besar/kecil', () => {
  assert.match(squash(TRANSPORTS_SQL), /\$4::text IS NULL OR lower\(t\.vehicle_type\) = lower\(\$4::text\)/);
});

test('indeks di sql/02 memakai ekspresi yang sama dengan query (syarat agar indeks terpakai)', () => {
  const index = fs.readFileSync(path.join(__dirname, '..', 'sql', '02_index_transport.sql'), 'utf8');
  assert.match(index, /ON transport_services/);
  assert.match(index, /USING gist \(\(ST_SetSRID\(ST_MakePoint\(longitude::float8, latitude::float8\), 4326\)::geography\)\)/);
  assert.match(index, /WHERE latitude IS NOT NULL AND longitude IS NOT NULL/);
});

test('findTransports mengirim argumen (id, radius, limit, jenis) dengan urutan benar', async () => {
  let captured;
  const db = { query: async (sql, args) => { captured = args; return { rows: [] }; } };
  await findTransports(db, { destinationId: 'abc', radius: 2000, limit: 3, vehicleType: 'Motor' });
  assert.deepEqual(captured, ['abc', 2000, 3, 'Motor']);
  await findTransports(db, { destinationId: 'abc', radius: 2000, limit: 3, vehicleType: null });
  assert.deepEqual(captured, ['abc', 2000, 3, null]);
});

test('mapTransport: angka dari string DB menjadi angka, jarak dibulatkan 1 desimal', () => {
  const row = {
    transport_id: 'id-1', service_name: '[DEMO] Rental Mobil Tugu', vehicle_type: 'Mobil',
    rental_scheme: 'with_driver', capacity: 6, base_price: '600000.00', price_unit: 'per_day',
    address: 'Jl. Pangeran Mangkubumi', latitude: '-7.7840000', longitude: '110.3690000', distance_m: 251.2876,
  };
  assert.deepEqual(mapTransport(row), {
    id: 'id-1', service_name: '[DEMO] Rental Mobil Tugu', vehicle_type: 'Mobil',
    rental_scheme: 'with_driver', capacity: 6, base_price: 600000, price_unit: 'per_day',
    address: 'Jl. Pangeran Mangkubumi', latitude: -7.784, longitude: 110.369, distance_m: 251.3,
  });
});

test('mapTransport: bentuk respons sama dengan docs/contoh_respons_api_proximity.json', () => {
  const contoh = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'contoh_respons_api_proximity.json'), 'utf8'));
  const keys = Object.keys(contoh.data.transports[0]).sort();
  const m = mapTransport({
    transport_id: 'x', service_name: 'a', vehicle_type: 'Bus', rental_scheme: 'with_driver', capacity: 30,
    base_price: '1', price_unit: 'per_trip', address: 'b', latitude: '1', longitude: '2', distance_m: 1,
  });
  assert.deepEqual(Object.keys(m).sort(), keys);
});
