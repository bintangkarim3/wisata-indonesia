'use strict';

const { sendJson, sendError } = require('../http-utils');
const { parseRegionId, parseTileParams, parseListParams } = require('./validate');
const { findRegions, findRegionById, findRegionDestinations } = require('./regions');
const { padBbox, planTiles } = require('./tile-math');
const { buildManifest, buildPinsGeoJson, etagOf, isNotModified } = require('./package-builder');

const LIST_RE = /^\/api\/v1\/offline-maps\/regions\/?$/;
const MANIFEST_RE = /^\/api\/v1\/offline-maps\/regions\/([^/]+)\/manifest\/?$/;
const PINS_RE = /^\/api\/v1\/offline-maps\/regions\/([^/]+)\/destinations\/?$/;

const DEFAULTS = {
  tileUrlTemplate: 'https://tiles.example.com/{z}/{x}/{y}.png',
  avgTileBytes: 20000,
  maxTiles: 20000,
};

/** Mengirim JSON dengan ETag. Bila klien mengirim If-None-Match yang cocok, balas 304 tanpa isi. */
function sendCachedJson(req, res, body) {
  const payload = JSON.stringify(body);
  const etag = etagOf(payload);
  const headers = { ETag: etag, 'Cache-Control': 'public, no-cache' };
  if (isNotModified(req.headers['if-none-match'], etag)) {
    res.writeHead(304, headers);
    return res.end();
  }
  res.writeHead(200, {
    ...headers,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  return res.end(payload);
}

/**
 * Handler HTTP untuk paket peta offline.
 *   GET /api/v1/offline-maps/regions                           daftar wilayah yang bisa diunduh
 *   GET /api/v1/offline-maps/regions/{regency_id}/manifest      daftar tile, perkiraan ukuran, versi
 *   GET /api/v1/offline-maps/regions/{regency_id}/destinations  pin destinasi (GeoJSON)
 *
 * Kode status: 200, 304 (isi belum berubah), 400 (parameter atau id tidak valid), 404 (rute atau wilayah
 * tidak ada), 405 (bukan GET), 422 (wilayah terlalu besar untuk satu paket), 500 (detail tidak dikirim ke klien).
 */
function createOfflineHandler(db, options = {}) {
  const { logger = console, tileUrlTemplate, avgTileBytes, maxTiles } = { ...DEFAULTS, ...options };

  return async function handle(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'If-None-Match');
    res.setHeader('Access-Control-Expose-Headers', 'ETag');

    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/health') {
      return sendJson(res, 200, { status: 'ok' });
    }

    const isList = LIST_RE.test(url.pathname);
    const manifestMatch = MANIFEST_RE.exec(url.pathname);
    const pinsMatch = PINS_RE.exec(url.pathname);
    if (!isList && !manifestMatch && !pinsMatch) {
      return sendError(res, 404, 'NOT_FOUND', 'Rute tidak ditemukan');
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET, OPTIONS');
      return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Hanya method GET yang didukung');
    }

    try {
      if (isList) {
        const params = parseListParams(url.searchParams);
        if (!params.ok) return sendError(res, 400, 'INVALID_PARAMETER', 'Parameter tidak valid', params.details);
        const regions = await findRegions(db, params.value);
        return sendJson(res, 200, {
          data: regions.map((r) => ({
            ...r,
            manifest_url: `/api/v1/offline-maps/regions/${r.regency_id}/manifest`,
          })),
          meta: { count: regions.length, limit: params.value.limit, offset: params.value.offset },
        });
      }

      let rawId;
      try {
        rawId = decodeURIComponent((manifestMatch || pinsMatch)[1]);
      } catch {
        rawId = null;
      }
      const regencyId = parseRegionId(rawId);
      if (regencyId === null) {
        return sendError(res, 400, 'INVALID_REGION', 'id wilayah (kabupaten/kota) harus bilangan bulat positif');
      }

      if (manifestMatch) {
        const params = parseTileParams(url.searchParams);
        if (!params.ok) return sendError(res, 400, 'INVALID_PARAMETER', 'Parameter tidak valid', params.details);
        const { zoomMin, zoomMax, paddingKm } = params.value;

        const region = await findRegionById(db, regencyId);
        if (!region) {
          return sendError(res, 404, 'REGION_NOT_FOUND', 'Wilayah tidak ditemukan atau belum punya destinasi yang disetujui');
        }

        const bbox = padBbox(region.bbox, paddingKm);
        const plan = planTiles(bbox, zoomMin, zoomMax, avgTileBytes);
        if (plan.total_tiles > maxTiles) {
          return sendError(res, 422, 'AREA_TOO_LARGE',
            'Wilayah terlalu besar untuk satu paket. Kurangi zoom_max atau padding_km.',
            { total_tiles: plan.total_tiles, max_tiles: maxTiles });
        }
        return sendCachedJson(req, res, { data: buildManifest({ region, bbox, plan, paddingKm, tileUrlTemplate }) });
      }

      const region = await findRegionById(db, regencyId);
      if (!region) {
        return sendError(res, 404, 'REGION_NOT_FOUND', 'Wilayah tidak ditemukan atau belum punya destinasi yang disetujui');
      }
      const destinations = await findRegionDestinations(db, regencyId);
      return sendCachedJson(req, res, buildPinsGeoJson(region, destinations));
    } catch (err) {
      logger.error('[offline-map] gagal memproses permintaan:', err);
      return sendError(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server');
    }
  };
}

module.exports = { createOfflineHandler, sendCachedJson, DEFAULTS };
