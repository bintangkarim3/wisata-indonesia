'use strict';

const { sendJson, sendError } = require('../http-utils');
const { parseProximityParams } = require('./validate');
const { parseDestinationRef, findDestination } = require('./destination');
const { findAccommodations } = require('./accommodations');
const { findTransports } = require('./transports');

// /api/v1/destinations/{id atau slug}/proximity  (garis miring di akhir boleh)
const ROUTE_RE = /^\/api\/v1\/destinations\/([^/]+)\/proximity\/?$/;

/**
 * Membuat handler HTTP untuk endpoint proximity.
 * `db` cukup punya method query(sql, args), jadi di tes bisa diganti database palsu.
 *
 * Kode status:
 *   200 berhasil
 *   400 rujukan destinasi atau parameter tidak valid
 *   404 rute tidak dikenal, atau destinasi tidak ada / belum approved
 *   405 method selain GET (dan OPTIONS untuk CORS)
 *   500 kesalahan server/database (detail hanya dicatat di log, tidak dikirim ke klien)
 */
function createProximityHandler(db, { logger = console } = {}) {
  return async function handle(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/health') {
      return sendJson(res, 200, { status: 'ok' });
    }

    const match = ROUTE_RE.exec(url.pathname);
    if (!match) {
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

    let rawRef;
    try {
      rawRef = decodeURIComponent(match[1]);
    } catch {
      rawRef = null;
    }
    const ref = parseDestinationRef(rawRef);
    if (!ref) {
      return sendError(res, 400, 'INVALID_DESTINATION', 'id atau slug destinasi tidak valid');
    }

    const params = parseProximityParams(url.searchParams);
    if (!params.ok) {
      return sendError(res, 400, 'INVALID_PARAMETER', 'Parameter tidak valid', params.details);
    }
    const { radius, limit, type, accommodationType, vehicleType } = params.value;

    try {
      const destination = await findDestination(db, ref);
      if (!destination) {
        return sendError(res, 404, 'DESTINATION_NOT_FOUND', 'Destinasi tidak ditemukan atau belum disetujui');
      }

      const wantAccommodation = type === 'all' || type === 'accommodation';
      const wantTransport = type === 'all' || type === 'transport';
      const query = { destinationId: destination.id, radius, limit };

      const [accommodations, transports] = await Promise.all([
        wantAccommodation ? findAccommodations(db, { ...query, accommodationType }) : [],
        wantTransport ? findTransports(db, { ...query, vehicleType }) : [],
      ]);

      return sendJson(res, 200, {
        data: { destination, accommodations, transports },
        meta: {
          radius_m: radius,
          limit_per_type: limit,
          type,
          accommodation_count: accommodations.length,
          transport_count: transports.length,
        },
      });
    } catch (err) {
      logger.error('[proximity] gagal memproses permintaan:', err);
      return sendError(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server');
    }
  };
}

module.exports = { createProximityHandler, ROUTE_RE };
