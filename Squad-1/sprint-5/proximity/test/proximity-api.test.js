'use strict';

// Test endpoint lewat HTTP sungguhan (server di port acak) dengan database PALSU,
// jadi bisa jalan tanpa PostgreSQL dan tanpa npm install.

const test = require('node:test');
const assert = require('node:assert/strict');

const { createServer } = require('../src/server');
const { FIND_BY_ID_SQL, FIND_BY_SLUG_SQL } = require('../src/proximity/destination');
const { ACCOMMODATIONS_SQL } = require('../src/proximity/accommodations');
const { TRANSPORTS_SQL } = require('../src/proximity/transports');

const TUGU = {
  id: '46c63a4b-eaa4-4e6f-8c8f-dd7199d3f06f', name: 'Tugu Yogyakarta', slug: 'tugu-yogyakarta',
  latitude: '-7.78278', longitude: '110.36708',
};
const ROW_PENGINAPAN = {
  accommodation_id: 'acc-1', name: '[DEMO] Homestay Malioboro', accommodation_type: 'Homestay',
  address: 'Jl. Pasar Kembang', latitude: '-7.7915', longitude: '110.3668', distance_m: 970.1,
  min_price: '250000.00', rooms_available: '4', room_types: '2',
};
const ROW_TRANSPORT = {
  transport_id: 'tr-1', service_name: '[DEMO] Rental Mobil Tugu', vehicle_type: 'Mobil',
  rental_scheme: 'with_driver', capacity: 6, base_price: '600000.00', price_unit: 'per_day',
  address: 'Jl. Pangeran Mangkubumi', latitude: '-7.784', longitude: '110.369', distance_m: 251.3,
};

/** Database palsu: mencatat semua query dan menjawab sesuai SQL yang dipanggil. */
function fakeDb({ fail = false } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, args) {
      calls.push({ sql, args });
      if (fail) throw new Error('koneksi database putus');
      if (sql === FIND_BY_ID_SQL) return { rows: args[0] === TUGU.id ? [TUGU] : [] };
      if (sql === FIND_BY_SLUG_SQL) return { rows: args[0] === TUGU.slug ? [TUGU] : [] };
      if (sql === ACCOMMODATIONS_SQL) return { rows: [ROW_PENGINAPAN] };
      if (sql === TRANSPORTS_SQL) return { rows: [ROW_TRANSPORT] };
      throw new Error('SQL tidak dikenal');
    },
  };
}

async function withServer(db, fn) {
  const silent = { error: () => {} };
  const server = createServer(db, { logger: silent });
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('200: slug valid -> destinasi, penginapan, transportasi, dan meta', async () => {
  const db = fakeDb();
  await withServer(db, async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/tugu-yogyakarta/proximity`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    const body = await res.json();
    assert.deepEqual(body.data.destination, {
      id: TUGU.id, name: 'Tugu Yogyakarta', slug: 'tugu-yogyakarta', latitude: -7.78278, longitude: 110.36708,
    });
    assert.equal(body.data.accommodations[0].name, '[DEMO] Homestay Malioboro');
    assert.equal(body.data.transports[0].service_name, '[DEMO] Rental Mobil Tugu');
    assert.deepEqual(body.meta, {
      radius_m: 5000, limit_per_type: 10, type: 'all', accommodation_count: 1, transport_count: 1,
    });
  });
});

test('200: bisa memakai UUID, dan query memakai id destinasi (bukan slug) untuk pencarian radius', async () => {
  const db = fakeDb();
  await withServer(db, async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/${TUGU.id.toUpperCase()}/proximity?radius=3000&limit=5`);
    assert.equal(res.status, 200);
    const transportCall = db.calls.find((c) => c.sql === TRANSPORTS_SQL);
    assert.deepEqual(transportCall.args, [TUGU.id, 3000, 5, null]);
  });
});

test('type=transport: penginapan tidak di-query, daftar penginapan kosong', async () => {
  const db = fakeDb();
  await withServer(db, async (base) => {
    const body = await (await fetch(`${base}/api/v1/destinations/tugu-yogyakarta/proximity?type=transport`)).json();
    assert.deepEqual(body.data.accommodations, []);
    assert.equal(body.data.transports.length, 1);
    assert.equal(db.calls.some((c) => c.sql === ACCOMMODATIONS_SQL), false);
  });
});

test('type=accommodation: transportasi tidak di-query, daftar transportasi kosong', async () => {
  const db = fakeDb();
  await withServer(db, async (base) => {
    const body = await (await fetch(`${base}/api/v1/destinations/tugu-yogyakarta/proximity?type=accommodation`)).json();
    assert.deepEqual(body.data.transports, []);
    assert.equal(db.calls.some((c) => c.sql === TRANSPORTS_SQL), false);
  });
});

test('filter vehicle_type dan accommodation_type diteruskan ke query', async () => {
  const db = fakeDb();
  await withServer(db, async (base) => {
    await fetch(`${base}/api/v1/destinations/tugu-yogyakarta/proximity?vehicle_type=Motor&accommodation_type=Homestay`);
    assert.equal(db.calls.find((c) => c.sql === TRANSPORTS_SQL).args[3], 'Motor');
    assert.equal(db.calls.find((c) => c.sql === ACCOMMODATIONS_SQL).args[3], 'Homestay');
  });
});

test('400: parameter tidak valid -> detail per field, database tidak disentuh', async () => {
  const db = fakeDb();
  await withServer(db, async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/tugu-yogyakarta/proximity?radius=0&type=pesawat`);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'INVALID_PARAMETER');
    assert.deepEqual(body.error.details.map((d) => d.field).sort(), ['radius', 'type']);
    assert.equal(db.calls.length, 0);
  });
});

test('400: rujukan destinasi berbahaya ditolak sebelum ke database', async () => {
  const db = fakeDb();
  await withServer(db, async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/${encodeURIComponent("x'; DROP TABLE destinations;--")}/proximity`);
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, 'INVALID_DESTINATION');
    assert.equal(db.calls.length, 0);
  });
});

test('404: destinasi tidak ada atau belum approved', async () => {
  await withServer(fakeDb(), async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/usulan-warga-sprint-5/proximity`);
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error.code, 'DESTINATION_NOT_FOUND');
  });
});

test('404: rute lain tidak dikenal', async () => {
  await withServer(fakeDb(), async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/tugu-yogyakarta`);
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error.code, 'NOT_FOUND');
  });
});

test('405: method selain GET ditolak dengan header Allow', async () => {
  await withServer(fakeDb(), async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/tugu-yogyakarta/proximity`, { method: 'POST' });
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('allow'), 'GET, OPTIONS');
    assert.equal((await res.json()).error.code, 'METHOD_NOT_ALLOWED');
  });
});

test('500: kesalahan database tidak membocorkan detail ke klien', async () => {
  await withServer(fakeDb({ fail: true }), async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/tugu-yogyakarta/proximity`);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error.code, 'INTERNAL_ERROR');
    assert.doesNotMatch(JSON.stringify(body), /koneksi database putus/);
  });
});

test('CORS: header Access-Control-Allow-Origin ada, OPTIONS dijawab 204', async () => {
  await withServer(fakeDb(), async (base) => {
    const res = await fetch(`${base}/api/v1/destinations/tugu-yogyakarta/proximity`, { method: 'OPTIONS' });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
  });
});

test('/health menjawab ok', async () => {
  await withServer(fakeDb(), async (base) => {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });
});
