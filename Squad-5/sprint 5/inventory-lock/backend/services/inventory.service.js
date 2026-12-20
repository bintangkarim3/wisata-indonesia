"use strict";

/**
 * File: backend/services/inventory.service.js
 * Tanggung Jawab: Rafael Elano Prasetya
 * Deskripsi: Logika bisnis reservasi kuota, multi-item bundling lock, rollback atomik, & konfirmasi.
 */

const crypto = require("crypto");
const { createRedisClient } = require("../config/redis");
const {
  RedlockService,
  buildInventoryLockKey,
  DEFAULT_LOCK_TTL_MS,
} = require("./redlock.service");
const inventoryDb = require("../data/inventory.mock");

const redisClient = createRedisClient();
const redlockService = new RedlockService(redisClient);
const activeReservations = new Map();

function createServiceError(message, statusCode, code, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  Object.assign(err, extra);
  return err;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function findInventoryItem(itemType, itemId, date) {
  return inventoryDb.find(
    (item) =>
      item.itemType === itemType &&
      item.itemId === itemId &&
      item.date === date,
  );
}

function purgeExpiredReservations(now = Date.now()) {
  for (const reservation of activeReservations.values()) {
    if (reservation.status === "LOCKED" && reservation.expiresAtMs <= now) {
      reservation.status = "EXPIRED";
    }
  }
}

function getActiveLocksSnapshot() {
  const now = Date.now();
  purgeExpiredReservations(now);

  if (!redlockService.isRedisReady()) {
    return redlockService.getActiveMemoryLocks();
  }

  const active = [];
  for (const reservation of activeReservations.values()) {
    if (reservation.status !== "LOCKED" || reservation.expiresAtMs <= now) {
      continue;
    }
    for (const lockItem of reservation.locks) {
      active.push({
        key: lockItem.key,
        remainingTtlMs: Math.max(0, reservation.expiresAtMs - now),
        expiresAt: lockItem.expiresAt,
        metadata: {
          userId: reservation.userId,
          reservationId: reservation.reservationId,
          quantity: lockItem.quantity,
        },
      });
    }
  }
  return active;
}

function getLockedQuotaByKey(activeLocks) {
  const map = new Map();
  for (const lock of activeLocks) {
    const qty = Number(lock && lock.metadata && lock.metadata.quantity) || 0;
    if (qty > 0) {
      map.set(lock.key, (map.get(lock.key) || 0) + qty);
    }
  }
  return map;
}

function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw createServiceError(
      "items wajib berupa array dengan minimal 1 item",
      400,
      "VALIDATION_ERROR",
    );
  }

  const mergedByKey = new Map();

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item || typeof item !== "object") {
      throw createServiceError(
        `items[${i}] harus berupa objek`,
        400,
        "VALIDATION_ERROR",
      );
    }

    if (
      !isNonEmptyString(item.itemType) ||
      !isNonEmptyString(item.itemId) ||
      !isNonEmptyString(item.date)
    ) {
      throw createServiceError(
        `items[${i}] wajib memiliki itemType, itemId, dan date yang valid`,
        400,
        "VALIDATION_ERROR",
      );
    }

    const quantity = item.quantity === undefined ? 1 : Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw createServiceError(
        `items[${i}].quantity harus berupa bilangan bulat positif (>= 1)`,
        400,
        "VALIDATION_ERROR",
      );
    }

    const itemType = item.itemType.trim();
    const itemId = item.itemId.trim();
    const date = item.date.trim();
    const key = buildInventoryLockKey(itemType, itemId, date);

    if (mergedByKey.has(key)) {
      mergedByKey.get(key).quantity += quantity;
    } else {
      mergedByKey.set(key, { itemType, itemId, date, quantity, key });
    }
  }

  // Urutkan berdasarkan key secara deterministik untuk mencegah lock-ordering deadlock
  return Array.from(mergedByKey.values()).sort((a, b) =>
    a.key.localeCompare(b.key),
  );
}

function verifyLockTokens(lockTokens, expectedLocks) {
  if (!Array.isArray(expectedLocks) || expectedLocks.length === 0) {
    return false;
  }

  if (isNonEmptyString(lockTokens)) {
    return (
      expectedLocks.length === 1 &&
      expectedLocks[0].lockToken === lockTokens.trim()
    );
  }

  if (Array.isArray(lockTokens)) {
    const tokenSet = new Set();
    const tokenByKey = new Map();

    for (const entry of lockTokens) {
      if (isNonEmptyString(entry)) {
        tokenSet.add(entry.trim());
      } else if (
        entry &&
        typeof entry === "object" &&
        isNonEmptyString(entry.lockToken)
      ) {
        const cleanToken = entry.lockToken.trim();
        tokenSet.add(cleanToken);
        if (isNonEmptyString(entry.key)) {
          tokenByKey.set(entry.key.trim(), cleanToken);
        }
      }
    }

    return expectedLocks.every((lockItem) => {
      if (tokenByKey.has(lockItem.key)) {
        return tokenByKey.get(lockItem.key) === lockItem.lockToken;
      }
      return tokenSet.has(lockItem.lockToken);
    });
  }

  if (lockTokens && typeof lockTokens === "object") {
    return expectedLocks.every(
      (lockItem) =>
        isNonEmptyString(lockTokens[lockItem.key]) &&
        lockTokens[lockItem.key].trim() === lockItem.lockToken,
    );
  }

  return false;
}

function listInventory() {
  const activeLocks = getActiveLocksSnapshot();
  const lockedByKey = getLockedQuotaByKey(activeLocks);

  const items = inventoryDb.map((item) => {
    const key = buildInventoryLockKey(item.itemType, item.itemId, item.date);
    const lockedQuota = lockedByKey.get(key) || 0;
    const remainingQuota = Math.max(0, item.totalQuota - item.soldQuota);
    const availableQuota = Math.max(0, remainingQuota - lockedQuota);

    return {
      ...item,
      lockedQuota,
      remainingQuota,
      availableQuota,
    };
  });

  return {
    items,
    activeLocks,
  };
}

async function lockInventoryItems({
  userId,
  items,
  ttlMs = DEFAULT_LOCK_TTL_MS,
}) {
  if (!isNonEmptyString(userId)) {
    throw createServiceError(
      "userId wajib diisi berupa string non-kosong",
      400,
      "VALIDATION_ERROR",
    );
  }

  const effectiveTtlMs = Number(ttlMs);
  if (!Number.isFinite(effectiveTtlMs) || effectiveTtlMs <= 0) {
    throw createServiceError(
      "ttlMs harus berupa angka positif dalam milidetik",
      400,
      "VALIDATION_ERROR",
    );
  }

  const normalizedUserId = userId.trim();
  const normalizedItems = normalizeItems(items);
  purgeExpiredReservations();

  const acquiredLocks = [];

  try {
    for (const reqItem of normalizedItems) {
      const stock = findInventoryItem(
        reqItem.itemType,
        reqItem.itemId,
        reqItem.date,
      );
      if (!stock) {
        throw createServiceError(
          `Item ${reqItem.itemId} (${reqItem.itemType}) untuk tanggal ${reqItem.date} tidak ditemukan`,
          404,
          "NOT_FOUND",
        );
      }

      // Tier 2 (pra-cek): pastikan stok tersisa mencukupi sebelum akuisisi lock
      const remainingQuota = stock.totalQuota - stock.soldQuota;
      if (remainingQuota < reqItem.quantity) {
        throw createServiceError(
          `Stok item ${reqItem.itemId} habis atau kuota tidak mencukupi (tersisa ${Math.max(0, remainingQuota)}, diminta ${reqItem.quantity})`,
          409,
          "OUT_OF_STOCK",
        );
      }

      // Tier 1: Redis Distributed Lock (TTL default 15 menit / 900.000 ms)
      const lockResult = await redlockService.acquireLock(
        reqItem.key,
        effectiveTtlMs,
        {
          userId: normalizedUserId,
          quantity: reqItem.quantity,
          itemType: reqItem.itemType,
          itemId: reqItem.itemId,
          date: reqItem.date,
        },
      );

      if (!lockResult.acquired) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((lockResult.remainingTtlMs || 1000) / 1000),
        );
        throw createServiceError(
          `Stok item ${reqItem.itemId} sedang dikunci oleh pengguna lain. Silakan coba lagi beberapa menit lagi.`,
          409,
          "INVENTORY_LOCKED",
          {
            remainingTtlMs: lockResult.remainingTtlMs,
            retryAfterSeconds,
          },
        );
      }

      acquiredLocks.push({
        key: lockResult.key,
        lockToken: lockResult.lockToken,
        expiresAt: lockResult.expiresAt,
        mode: lockResult.mode,
        itemType: reqItem.itemType,
        itemId: reqItem.itemId,
        date: reqItem.date,
        quantity: reqItem.quantity,
      });

      // Tier 2 (pasca-lock): validasi ulang kuota atomik agar stok tidak pernah minus
      if (stock.totalQuota - stock.soldQuota < reqItem.quantity) {
        throw createServiceError(
          `Stok item ${reqItem.itemId} sudah tidak mencukupi`,
          409,
          "OUT_OF_STOCK",
        );
      }
    }

    const reservationId = `RES-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const expiresAtMs = Math.min(
      ...acquiredLocks.map((lock) => new Date(lock.expiresAt).getTime()),
    );
    const expiresAt = new Date(expiresAtMs).toISOString();

    const reservationRecord = {
      reservationId,
      userId: normalizedUserId,
      status: "LOCKED",
      ttlMs: effectiveTtlMs,
      expiresAt,
      expiresAtMs,
      createdAt: new Date().toISOString(),
      locks: acquiredLocks,
    };

    activeReservations.set(reservationId, reservationRecord);

    return {
      reservationId: reservationRecord.reservationId,
      userId: reservationRecord.userId,
      status: reservationRecord.status,
      expiresAt: reservationRecord.expiresAt,
      ttlMs: reservationRecord.ttlMs,
      locks: reservationRecord.locks,
    };
  } catch (err) {
    // Atomic Rollback untuk Multi-Item Bundling:
    // Lepas seluruh lock yang sudah sempat diambil pada transaksi ini
    for (let i = acquiredLocks.length - 1; i >= 0; i -= 1) {
      const acquired = acquiredLocks[i];
      await redlockService
        .releaseLock(acquired.key, acquired.lockToken)
        .catch(() => {});
    }
    throw err;
  }
}

async function confirmReservation({ reservationId, lockTokens }) {
  if (!isNonEmptyString(reservationId)) {
    throw createServiceError(
      "reservationId wajib diisi",
      400,
      "VALIDATION_ERROR",
    );
  }

  purgeExpiredReservations();
  const reservation = activeReservations.get(reservationId.trim());
  if (!reservation) {
    throw createServiceError("Reservasi tidak ditemukan", 404, "NOT_FOUND");
  }

  if (reservation.status === "CONFIRMED") {
    throw createServiceError(
      "Reservasi sudah dikonfirmasi sebelumnya",
      409,
      "ALREADY_CONFIRMED",
    );
  }

  if (reservation.status === "RELEASED") {
    throw createServiceError(
      "Reservasi sudah dibatalkan/dilepas sebelumnya",
      409,
      "ALREADY_RELEASED",
    );
  }

  if (reservation.status === "EXPIRED") {
    throw createServiceError(
      "Masa penguncian 15 menit telah habis (kedaluwarsa). Silakan kunci ulang stok.",
      409,
      "LOCK_EXPIRED",
    );
  }

  if (reservation.status !== "LOCKED") {
    throw createServiceError(
      `Reservasi sedang diproses (${reservation.status})`,
      409,
      "CONFLICT",
    );
  }

  // Validasi pemilik token sebelum memproses perubahan stok
  if (!verifyLockTokens(lockTokens, reservation.locks)) {
    throw createServiceError(
      "lockToken tidak cocok atau tidak berhak mengonfirmasi reservasi ini",
      403,
      "TOKEN_MISMATCH",
    );
  }

  if (Date.now() >= reservation.expiresAtMs) {
    reservation.status = "EXPIRED";
    throw createServiceError(
      "Masa penguncian 15 menit telah habis (kedaluwarsa). Silakan kunci ulang stok.",
      409,
      "LOCK_EXPIRED",
    );
  }

  // Pastikan seluruh item masih memiliki kuota yang cukup sebelum melepas lock
  for (const lockItem of reservation.locks) {
    const stock = findInventoryItem(
      lockItem.itemType,
      lockItem.itemId,
      lockItem.date,
    );
    if (!stock || stock.totalQuota - stock.soldQuota < lockItem.quantity) {
      throw createServiceError(
        `Kuota item ${lockItem.itemId} sudah tidak mencukupi saat konfirmasi`,
        409,
        "OUT_OF_STOCK",
      );
    }
  }

  reservation.status = "CONFIRMING";

  // Verifikasi dan lepas seluruh lock secara aman menggunakan token pemilik
  for (let i = 0; i < reservation.locks.length; i += 1) {
    const lockItem = reservation.locks[i];
    const releaseResult = await redlockService.releaseLock(
      lockItem.key,
      lockItem.lockToken,
    );

    if (!releaseResult.released) {
      // Bersihkan sisa lock milik reservasi ini agar tidak menggantung
      for (let j = i + 1; j < reservation.locks.length; j += 1) {
        const rest = reservation.locks[j];
        await redlockService
          .releaseLock(rest.key, rest.lockToken)
          .catch(() => {});
      }

      if (releaseResult.reason === "TOKEN_MISMATCH") {
        reservation.status = "LOCKED";
        throw createServiceError(
          "lockToken tidak cocok dengan pemegang kunci aktif",
          403,
          "TOKEN_MISMATCH",
        );
      }

      reservation.status = "EXPIRED";
      throw createServiceError(
        "Lock sudah kedaluwarsa sebelum pembayaran dikonfirmasi",
        409,
        "LOCK_EXPIRED",
      );
    }
  }

  // Potong stok permanen secara atomik (sinkron tanpa jeda await)
  const updatedItems = [];
  for (const lockItem of reservation.locks) {
    const stock = findInventoryItem(
      lockItem.itemType,
      lockItem.itemId,
      lockItem.date,
    );
    stock.soldQuota += lockItem.quantity;
    updatedItems.push({
      itemType: stock.itemType,
      itemId: stock.itemId,
      itemName: stock.itemName,
      date: stock.date,
      quantity: lockItem.quantity,
      soldQuota: stock.soldQuota,
      remainingQuota: Math.max(0, stock.totalQuota - stock.soldQuota),
    });
  }

  reservation.status = "CONFIRMED";
  reservation.confirmedAt = new Date().toISOString();

  return {
    reservationId: reservation.reservationId,
    userId: reservation.userId,
    status: reservation.status,
    confirmedAt: reservation.confirmedAt,
    items: updatedItems,
  };
}

async function releaseReservation({ reservationId, lockTokens }) {
  if (!isNonEmptyString(reservationId)) {
    throw createServiceError(
      "reservationId wajib diisi",
      400,
      "VALIDATION_ERROR",
    );
  }

  purgeExpiredReservations();
  const reservation = activeReservations.get(reservationId.trim());
  if (!reservation) {
    throw createServiceError("Reservasi tidak ditemukan", 404, "NOT_FOUND");
  }

  if (reservation.status === "CONFIRMED") {
    throw createServiceError(
      "Reservasi sudah dikonfirmasi dan tidak dapat dilepas",
      409,
      "ALREADY_CONFIRMED",
    );
  }

  if (reservation.status === "RELEASED") {
    throw createServiceError(
      "Reservasi sudah dilepas sebelumnya",
      409,
      "ALREADY_RELEASED",
    );
  }

  if (reservation.status === "EXPIRED") {
    throw createServiceError(
      "Lock reservasi sudah kedaluwarsa secara otomatis",
      409,
      "LOCK_EXPIRED",
    );
  }

  if (reservation.status !== "LOCKED") {
    throw createServiceError(
      `Reservasi sedang diproses (${reservation.status})`,
      409,
      "CONFLICT",
    );
  }

  if (!verifyLockTokens(lockTokens, reservation.locks)) {
    throw createServiceError(
      "lockToken tidak cocok untuk melepas lock reservasi ini",
      403,
      "TOKEN_MISMATCH",
    );
  }

  reservation.status = "RELEASING";

  const releasedKeys = [];
  for (const lockItem of reservation.locks) {
    const releaseResult = await redlockService.releaseLock(
      lockItem.key,
      lockItem.lockToken,
    );
    if (releaseResult.released) {
      releasedKeys.push(lockItem.key);
    }
  }

  reservation.status = "RELEASED";
  reservation.releasedAt = new Date().toISOString();

  return {
    reservationId: reservation.reservationId,
    userId: reservation.userId,
    status: reservation.status,
    releasedAt: reservation.releasedAt,
    releasedKeys,
  };
}

module.exports = {
  redlockService,
  listInventory,
  lockInventoryItems,
  confirmReservation,
  releaseReservation,
};
