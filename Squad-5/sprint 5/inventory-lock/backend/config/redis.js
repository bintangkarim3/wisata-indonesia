"use strict";

/**
 * File: backend/config/redis.js
 * Tanggung Jawab: Rafael Elano Prasetya
 * Deskripsi: Inisialisasi koneksi Redis (ioredis) dengan fallback otomatis jika Redis offline.
 */

const DEFAULT_REDIS_URL = "redis://localhost:6379";

function createRedisClient(options = {}) {
  const redisDisabled =
    String(process.env.USE_MEMORY_FALLBACK || "").toLowerCase() === "true" ||
    String(process.env.REDIS_DISABLED || "").toLowerCase() === "true" ||
    String(process.env.REDIS_URL || "").toLowerCase() === "disabled";

  if (redisDisabled) {
    return null;
  }

  let Redis;
  try {
    Redis = require("ioredis");
  } catch (err) {
    console.warn(
      `[Redis] Paket ioredis tidak tersedia (${err.message}). Menggunakan mode in-memory fallback.`,
    );
    return null;
  }

  const redisUrl = options.redisUrl || process.env.REDIS_URL || DEFAULT_REDIS_URL;
  let everConnected = false;
  let hasLoggedFallback = false;

  const client = new Redis(redisUrl, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: Number(options.connectTimeout) || 1500,
    retryStrategy(times) {
      // Jika sejak awal Redis offline, hentikan retry agar segera fallback ke in-memory
      // dan tidak menahan event loop saat pengujian otomatis.
      if (!everConnected) {
        return null;
      }
      if (times > 3) {
        return null;
      }
      return Math.min(times * 500, 2000);
    },
  });

  client.on("connect", () => {
    if (client.stream && typeof client.stream.unref === "function") {
      client.stream.unref();
    }
    console.log(`[Redis] Terhubung ke ${redisUrl}`);
  });

  client.on("ready", () => {
    everConnected = true;
    hasLoggedFallback = false;
    console.log(`[Redis] Koneksi Redis siap digunakan (${redisUrl})`);
  });

  client.on("error", (err) => {
    if (!hasLoggedFallback) {
      hasLoggedFallback = true;
      const reason = err && err.message ? err.message : "koneksi ditolak";
      console.warn(
        `[Redis] Tidak dapat terhubung ke ${redisUrl} (${reason}). Otomatis berjalan pada mode in-memory fallback.`,
      );
    }
  });

  // Coba sambungkan secara non-blocking; jika gagal, putuskan bersih agar fallback in-memory aktif
  client.connect().catch(() => {
    if (!everConnected) {
      client.disconnect();
    }
  });

  return client;
}

module.exports = {
  DEFAULT_REDIS_URL,
  createRedisClient,
};
