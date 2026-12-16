'use strict';

// Test endpoint lewat HTTP sungguhan (server di port acak) dengan database PALSU,
// jadi bisa jalan tanpa PostgreSQL dan tanpa npm install.

const test = require('node:test');
const assert = require('node:assert/strict');

const { createServer } = require('../src/server');
const { REGIONS_SQL, REGION_BY_ID_SQL, REGION_DESTINATIONS_SQL } = require('../src/offline/regions');

const MANGGARAI_BARAT = {
  regency_id: 5315, regency_name: 'Kabupaten Manggarai Barat', province_id: 53, province_name: 'Nusa Tenggara Timur',
  destination_count: 4, west: 119.49, south: -8.65, east: 119.8877, north: -8.4967,
  last_updated: new Date('2026-12-14T05:09:01.446Z'),
};
const SUMBA = { ...MANGGARAI_BARAT, regency_id: 5317, regency_name: 'Kabupaten Sumba Barat Daya',
  destination_count: 1, west: 119.055, south: -9.602, east: 119.055, north: -9.602 };
const PINS = [
  { id: 'a', name: 'Labuan Bajo', slug: 'labuan-bajo', category: 'Wisata Alam', latitude: -8.4967, longitude: 119.8877, address: 'Labuan Bajo, Komodo', updated_at: new Date('2026-12-14T05:09:01.446Z') },
  { id: 'b', name: 'Pulau Padar', slug: 'pulau-padar', category: 'Wisata Alam', latitude: -8.65, longitude: 119.583, address: null, updated_at: new Date('2026-12-14T05:09:01.446Z') },
];

/** Database palsu: mencatat semua query dan menjawab sesuai SQL yang dipanggil. */
function fakeDb({ fail = false, region = MANGGARAI_BARAT, pins = PINS } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, args) {
      calls.push({ sql, args });
      if (fail) throw new Error('koneksi database putus');
      if (sql === REGIONS_SQL) return { rows: [MANGGARAI_BARAT, SUMBA] };
      if (sql === REGION_BY_ID_SQL) {
        if (args[0] === 5315) return { rows: [region] };
        if (args[0] === 5317) return { rows: [SUMBA] };
        return { rows: [] };
      }
      if (sql === REGION_DESTINATIONS_SQL) return { rows: args[0] === 5315 ? pins : [] };
      throw new Error('SQL tidak dikenal');
    },
  };
}

async function withServer(db, options, fn) {
  const server = createServer(db, { logger: { error: () => {} }, ...options });
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

// ---------- Daftar wilayah ----------

test('200: daftar wilayah memuat bbox, jumlah destinasi, dan alamat manifest', async () => {
  const db = fakeDb();
  await withServer(db, {}, async (base) => {
    const res = await fetch(`${base}/api/v1/offline-maps/regions`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    const body = await res.json();
    assert.equal(body.data.length, 2);
    assert.equal(body.data[0].regency_id, 5315);
    assert.equal(body.data[0].destination_count, 4);
    assert.deepEqual(body.data[0].bbox, { west: 119.49, south: -8.65, east: 119.8877, north: -8.4967 });
    assert.equal(body.data[0].manifest_url, '/api/v1/offline-maps/regions/5315/manifest');
    assert.deepEqual(body.meta, { count: 2, limit: 50, offset: 0 });
    assert.deepEqual(db.calls[0].args, [50, 0, null]);
  });
});

test('daftar wilayah: limit, offset, dan province_id diteruskan ke database', async () => {
  const db = fakeDb();
  await withServer(db, {}, async (base) => {
    await fetch(`${base}/api/v1/offline-maps/regions?limit=5&offset=10&province_id=53`);
    assert.deepEqual(db.calls[0].args, [5, 10, 53]);
  });
});

test('400: parameter daftar tidak valid, database tidak dipanggil', async () => {
  const db = fakeDb();
  await withServer(db, {}, async (base) => {
    for (const q of ['limit=0', 'limit=abc', 'offset=-1', 'province_id=abc']) {
      const res = await fetch(`${base}/api/v1/offline-maps/regions?${q}`);
      assert.equal(res.status, 400, q);
      assert.equal((await res.json()).error.code, 'INVALID_PARAMETER');
    }
    assert.equal(db.calls.length, 0);
  });
});

// ---------- Manifest ----------

test('200: manifest default (zoom 10-14, padding 2 km) -> 311 tile, sekitar 5,9 MB', async () => {
  const db = fakeDb();
  await withServer(db, { tileUrlTemplate: 'https://tiles.contoh.id/{z}/{x}/{y}.png' }, async (base) => {
    const res = await fetch(`${base}/api/v1/offline-maps/regions/5315/manifest`);
    assert.equal(res.status, 200);
    const { data } = await res.json();
    assert.equal(data.region.name, 'Kabupaten Manggarai Barat');
    assert.deepEqual(data.bbox, { west: 119.471827, south: -8.668087, east: 119.905873, north: -8.478613 });
    assert.equal(data.tiles.total_tiles, 311);
    assert.equal(data.tiles.estimated_mb, 5.9);
    assert.equal(data.tiles.url_template, 'https://tiles.contoh.id/{z}/{x}/{y}.png');
    assert.deepEqual(data.tiles.levels.map((l) => l.count), [3, 8, 24, 66, 210]);
    assert.match(data.version, /^[0-9a-f]{12}$/);
    assert.equal(data.destinations_url, '/api/v1/offline-maps/regions/5315/destinations');
    assert.deepEqual(db.calls[0].args, [5315]);
  });
});

test('manifest: zoom dan padding dari query dipakai', async () => {
  await withServer(fakeDb(), {}, async (base) => {
    const res = await fetch(`${base}/api/v1/offline-maps/regions/5315/manifest?zoom_min=8&zoom_max=9&padding_km=0`);
    const { data } = await res.json();
    assert.equal(data.padding_km, 0);
    assert.equal(data.tiles.zoom_min, 8);
    assert.equal(data.tiles.zoom_max, 9);
    assert.equal(data.tiles.levels.length, 2);
    assert.deepEqual(data.bbox, { west: 119.49, south: -8.65, east: 119.8877, north: -8.4967 });
  });
});

test('manifest: wilayah dengan satu destinasi tetap menghasilkan paket (kotak hanya padding)', async () => {
  await withServer(fakeDb(), {}, async (base) => {
    const res = await fetch(`${base}/api/v1/offline-maps/regions/5317/manifest`);
    assert.equal(res.status, 200);
    const { data } = await res.json();
    assert.equal(data.tiles.total_tiles, 11);
    assert.equal(data.region.destination_count, 1);
  });
});

test('304: manifest dengan If-None-Match yang cocok tidak mengirim isi', async () => {
  await withServer(fakeDb(), {}, async (base) => {
    const url = `${base}/api/v1/offline-maps/regions/5315/manifest`;
    const first = await fetch(url);
    const etag = first.headers.get('etag');
    assert.match(etag, /^"[0-9a-f]{20}"$/);
    assert.equal(first.headers.get('cache-control'), 'public, no-cache');
    await first.text();

    const again = await fetch(url, { headers: { 'If-None-Match': etag } });
    assert.equal(again.status, 304);
    assert.equal(await again.text(), '');
    assert.equal(again.headers.get('etag'), etag);

    const other = await fetch(url, { headers: { 'If-None-Match': '"lain"' } });
    assert.equal(other.status, 200);
  });
});

test('manifest: destinasi berubah -> ETag dan version berubah, 304 tidak dikirim lagi', async () => {
  let region = MANGGARAI_BARAT;
  const db = fakeDb();
  const original = db.query.bind(db);
  db.query = async (sql, args) => (sql === REGION_BY_ID_SQL && args[0] === 5315 ? { rows: [region] } : original(sql, args));
  await withServer(db, {}, async (base) => {
    const url = `${base}/api/v1/offline-maps/regions/5315/manifest`;
    const a = await fetch(url);
    const etagA = a.headers.get('etag');
    const versionA = (await a.json()).data.version;
    region = { ...MANGGARAI_BARAT, destination_count: 5, last_updated: new Date('2026-12-20T00:00:00Z') };
    const b = await fetch(url, { headers: { 'If-None-Match': etagA } });
    assert.equal(b.status, 200);
    assert.notEqual(b.headers.get('etag'), etagA);
    assert.notEqual((await b.json()).data.version, versionA);
  });
});

test('422: wilayah terlalu besar untuk satu paket, dengan rincian jumlah tile', async () => {
  await withServer(fakeDb(), { maxTiles: 100 }, async (base) => {
    const res = await fetch(`${base}/api/v1/offline-maps/regions/5315/manifest`);
    assert.equal(res.status, 422);
    const { error } = await res.json();
    assert.equal(error.code, 'AREA_TOO_LARGE');
    assert.deepEqual(error.details, { total_tiles: 311, max_tiles: 100 });
  });
  await withServer(fakeDb(), { maxTiles: 311 }, async (base) => {
    const res = await fetch(`${base}/api/v1/offline-maps/regions/5315/manifest`);
    assert.equal(res.status, 200, 'tepat di batas masih boleh');
  });
});

test('400: id wilayah tidak valid, database tidak dipanggil', async () => {
  const db = fakeDb();
  await withServer(db, {}, async (base) => {
    for (const id of ['abc', '0', '-1', '5315abc', '%20', '%ZZ', '1e3', '5315;DROP%20TABLE%20destinations', "5315'%20OR%20'1'='1"]) {
      for (const suffix of ['manifest', 'destinations']) {
        const res = await fetch(`${base}/api/v1/offline-maps/regions/${id}/${suffix}`);
        assert.equal(res.status, 400, `${id}/${suffix}`);
        assert.equal((await res.json()).error.code, 'INVALID_REGION');
      }
    }
    assert.equal(db.calls.length, 0);
  });
});

test('400: parameter manifest tidak valid, database tidak dipanggil', async () => {
  const db = fakeDb();
  await withServer(db, {}, async (base) => {
    for (const q of ['zoom_min=99', 'zoom_max=5&zoom_min=9', 'padding_km=-1', 'zoom_min=1.5', 'zoom_max=abc']) {
      const res = await fetch(`${base}/api/v1/offline-maps/regions/5315/manifest?${q}`);
      assert.equal(res.status, 400, q);
      const body = await res.json();
      assert.equal(body.error.code, 'INVALID_PARAMETER');
      assert.ok(body.error.details.length >= 1);
    }
    assert.equal(db.calls.length, 0);
  });
});

test('404: wilayah tidak ada atau belum punya destinasi approved', async () => {
  await withServer(fakeDb(), {}, async (base) => {
    for (const suffix of ['manifest', 'destinations']) {
      const res = await fetch(`${base}/api/v1/offline-maps/regions/9999/${suffix}`);
      assert.equal(res.status, 404, suffix);
      assert.equal((await res.json()).error.code, 'REGION_NOT_FOUND');
    }
  });
});

// ---------- Pin destinasi ----------

test('200: pin destinasi dalam format GeoJSON dengan koordinat [bujur, lintang]', async () => {
  const db = fakeDb();
  await withServer(db, {}, async (base) => {
    const res = await fetch(`${base}/api/v1/offline-maps/regions/5315/destinations`);
    assert.equal(res.status, 200);
    const geo = await res.json();
    assert.equal(geo.type, 'FeatureCollection');
    assert.equal(geo.properties.count, 2);
    assert.deepEqual(geo.features[0].geometry.coordinates, [119.8877, -8.4967]);
    assert.equal(geo.features[1].properties.name, 'Pulau Padar');
    assert.equal(geo.features[1].properties.address, null);
  });
});

test('304: pin destinasi dengan If-None-Match yang cocok', async () => {
  await withServer(fakeDb(), {}, async (base) => {
    const url = `${base}/api/v1/offline-maps/regions/5315/destinations`;
    const first = await fetch(url);
    const etag = first.headers.get('etag');
    await first.text();
    const again = await fetch(url, { headers: { 'If-None-Match': etag } });
    assert.equal(again.status, 304);
  });
});

// ---------- Rute, method, kesalahan ----------

test('404 rute tidak dikenal, 200 /health, 204 OPTIONS dengan CORS', async () => {
  await withServer(fakeDb(), {}, async (base) => {
    const notFound = await fetch(`${base}/api/v1/offline-maps/tidak-ada`);
    assert.equal(notFound.status, 404);
    assert.equal((await notFound.json()).error.code, 'NOT_FOUND');
    assert.equal((await fetch(`${base}/api/v1/offline-maps/regions/5315/lain`)).status, 404);

    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });

    const options = await fetch(`${base}/api/v1/offline-maps/regions`, { method: 'OPTIONS' });
    assert.equal(options.status, 204);
    assert.equal(options.headers.get('access-control-allow-origin'), '*');
  });
});

test('405: method selain GET ditolak', async () => {
  const db = fakeDb();
  await withServer(db, {}, async (base) => {
    for (const method of ['POST', 'PUT', 'DELETE']) {
      const res = await fetch(`${base}/api/v1/offline-maps/regions`, { method });
      assert.equal(res.status, 405, method);
      assert.match(res.headers.get('allow'), /GET/);
    }
    assert.equal(db.calls.length, 0);
  });
});

test('500: database putus -> pesan umum, detail tidak bocor', async () => {
  await withServer(fakeDb({ fail: true }), {}, async (base) => {
    for (const path of ['regions', 'regions/5315/manifest', 'regions/5315/destinations']) {
      const res = await fetch(`${base}/api/v1/offline-maps/${path}`);
      assert.equal(res.status, 500, path);
      const text = await res.text();
      assert.equal(JSON.parse(text).error.code, 'INTERNAL_ERROR');
      assert.doesNotMatch(text, /koneksi database putus/);
    }
  });
});
