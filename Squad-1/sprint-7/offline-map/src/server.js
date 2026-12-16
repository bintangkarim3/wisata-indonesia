'use strict';

const http = require('node:http');
const { createPool } = require('./db');
const { createOfflineHandler } = require('./offline/handler');

/**
 * Menjalankan server paket peta offline.
 *   npm start   (membaca .env: DATABASE_URL, PORT, TILE_URL_TEMPLATE, TILE_AVG_BYTES, MAX_TILES)
 * Contoh:
 *   http://localhost:3300/api/v1/offline-maps/regions
 */
function createServer(db, options) {
  return http.createServer(createOfflineHandler(db, options));
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3300;
  const options = {};
  if (process.env.TILE_URL_TEMPLATE) options.tileUrlTemplate = process.env.TILE_URL_TEMPLATE;
  if (Number(process.env.TILE_AVG_BYTES) > 0) options.avgTileBytes = Number(process.env.TILE_AVG_BYTES);
  if (Number(process.env.MAX_TILES) > 0) options.maxTiles = Number(process.env.MAX_TILES);

  const pool = createPool();
  const server = createServer(pool, options);

  server.listen(port, () => {
    console.log(`Server offline map berjalan di http://localhost:${port}`);
    console.log(`Coba: http://localhost:${port}/api/v1/offline-maps/regions`);
  });

  const shutdown = () => {
    server.close(() => pool.end().then(() => process.exit(0)));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createServer };
