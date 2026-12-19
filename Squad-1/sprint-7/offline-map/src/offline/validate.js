'use strict';

// Batas parameter. Diletakkan di satu tempat supaya mudah diubah.
const DEFAULT_ZOOM_MIN = 10;
const DEFAULT_ZOOM_MAX = 14;
const MAX_ZOOM = 18;
const DEFAULT_PADDING_KM = 2;
const MAX_PADDING_KM = 50;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

function toNumber(raw) {
  if (raw === null || raw === undefined || raw.trim() === '') return NaN;
  return Number(raw);
}

/** Bilangan bulat dari teks. Hanya angka biasa yang diterima ("1e1", "1.5", "-1", dan teks kosong ditolak). */
function toInt(raw) {
  if (raw === null || raw === undefined || !/^\d+$/.test(raw.trim())) return NaN;
  return Number(raw.trim());
}

/** id kabupaten/kota dari alamat URL: bilangan bulat positif, tanpa huruf, spasi, atau tanda lain. */
function parseRegionId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d{0,8}$/.test(raw)) return null;
  return Number(raw);
}

/**
 * Query string untuk manifest paket peta.
 *   zoom_min     opsional, bilangan bulat 0..18 (default 10)
 *   zoom_max     opsional, bilangan bulat 0..18 dan tidak lebih kecil dari zoom_min (default 14)
 *   padding_km   opsional, tambahan jarak di sekeliling wilayah, 0..50 km (default 2)
 * Mengembalikan { ok: true, value } atau { ok: false, details: [...] }.
 */
function parseTileParams(searchParams) {
  const details = [];

  let zoomMin = DEFAULT_ZOOM_MIN;
  if (searchParams.has('zoom_min')) {
    zoomMin = toInt(searchParams.get('zoom_min'));
    if (!Number.isInteger(zoomMin) || zoomMin < 0 || zoomMin > MAX_ZOOM) {
      details.push({ field: 'zoom_min', message: `zoom_min harus bilangan bulat antara 0 dan ${MAX_ZOOM}` });
    }
  }

  let zoomMax = DEFAULT_ZOOM_MAX;
  if (searchParams.has('zoom_max')) {
    zoomMax = toInt(searchParams.get('zoom_max'));
    if (!Number.isInteger(zoomMax) || zoomMax < 0 || zoomMax > MAX_ZOOM) {
      details.push({ field: 'zoom_max', message: `zoom_max harus bilangan bulat antara 0 dan ${MAX_ZOOM}` });
    }
  }

  if (details.length === 0 && zoomMax < zoomMin) {
    details.push({ field: 'zoom_max', message: 'zoom_max tidak boleh lebih kecil dari zoom_min' });
  }

  let paddingKm = DEFAULT_PADDING_KM;
  if (searchParams.has('padding_km')) {
    paddingKm = toNumber(searchParams.get('padding_km'));
    if (!Number.isFinite(paddingKm) || paddingKm < 0 || paddingKm > MAX_PADDING_KM) {
      details.push({ field: 'padding_km', message: `padding_km harus angka antara 0 dan ${MAX_PADDING_KM}` });
    }
  }

  if (details.length > 0) return { ok: false, details };
  return { ok: true, value: { zoomMin, zoomMax, paddingKm } };
}

/**
 * Query string untuk daftar wilayah.
 *   limit        opsional, 1..200 (default 50)
 *   offset       opsional, bilangan bulat >= 0 (default 0)
 *   province_id  opsional, id provinsi (bilangan bulat positif)
 */
function parseListParams(searchParams) {
  const details = [];

  let limit = DEFAULT_LIMIT;
  if (searchParams.has('limit')) {
    limit = toInt(searchParams.get('limit'));
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
      details.push({ field: 'limit', message: `limit harus bilangan bulat antara 1 dan ${MAX_LIMIT}` });
    }
  }

  let offset = 0;
  if (searchParams.has('offset')) {
    offset = toInt(searchParams.get('offset'));
    if (!Number.isInteger(offset) || offset < 0 || offset > 1e6) {
      details.push({ field: 'offset', message: 'offset harus bilangan bulat 0 atau lebih' });
    }
  }

  let provinceId = null;
  if (searchParams.has('province_id')) {
    provinceId = parseRegionId((searchParams.get('province_id') || '').trim());
    if (provinceId === null) {
      details.push({ field: 'province_id', message: 'province_id harus bilangan bulat positif' });
    }
  }

  if (details.length > 0) return { ok: false, details };
  return { ok: true, value: { limit, offset, provinceId } };
}

module.exports = {
  parseRegionId,
  parseTileParams,
  parseListParams,
  DEFAULT_ZOOM_MIN,
  DEFAULT_ZOOM_MAX,
  MAX_ZOOM,
  DEFAULT_PADDING_KM,
  MAX_PADDING_KM,
  DEFAULT_LIMIT,
  MAX_LIMIT,
};
