'use strict';

const http = require('node:http');
const { createPool } = require('./db');
const { createProximityHandler } = require('./proximity/handler');

/**
 * Menjalankan server endpoint proximity.
 *   npm start   (membaca .env: DATABASE_URL dan PORT)
 * Contoh:
 *   http://localhost:3200/api/v1/destinations/tugu-yogyakarta/proximity?radius=5000
 */
function createServer(db, options) {
  return http.createServer(createProximityHandler(db, options));
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3200;
  const pool = createPool();
  const server = createServer(pool);

  server.listen(port, () => {
    console.log(`Server proximity berjalan di http://localhost:${port}`);
    console.log(`Coba: http://localhost:${port}/api/v1/destinations/tugu-yogyakarta/proximity`);
  });

  const shutdown = () => {
    server.close(() => pool.end().then(() => process.exit(0)));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createServer };
