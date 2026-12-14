"use strict";

/**
 * File: backend/data/inventory.mock.js
 * Tanggung Jawab: Rafael Elano Prasetya
 * Deskripsi: Data simulasi stok item wisata untuk pengujian lock 15 menit,
 *            multi-item bundling, atomic rollback, dan simulasi race condition.
 */

const inventoryMock = [
  {
    itemType: "accommodation",
    itemId: "HOMESTAY-CANDI-01",
    itemName: "Homestay Griya Borobudur (Kamar Terakhir)",
    date: "2026-12-20",
    totalQuota: 5,
    soldQuota: 4, // Sisa 1 kamar! Ideal untuk uji race condition 2+ user bersamaan
  },
  {
    itemType: "ticket",
    itemId: "TKT-BOROBUDUR",
    itemName: "Tiket Masuk Candi Borobudur (Zona 1)",
    date: "2026-12-20",
    totalQuota: 100,
    soldQuota: 50, // Sisa 50 tiket (sesuai contoh payload kontrak API di README)
  },
  {
    itemType: "transport",
    itemId: "SHUTTLE-YIA-BRB-01",
    itemName: "Shuttle Bandara YIA - Borobudur",
    date: "2026-12-20",
    totalQuota: 12,
    soldQuota: 10, // Sisa 2 kursi untuk skenario bundling tiket + penginapan + transport
  },
  {
    itemType: "package",
    itemId: "PKG-BOROBUDUR-2D1N",
    itemName: "Paket Tur Heritage Borobudur & Punthuk Setumbu 2H1M",
    date: "2026-12-20",
    totalQuota: 10,
    soldQuota: 8, // Sisa 2 paket
  },
  {
    itemType: "transport",
    itemId: "JEEP-BROMO-01",
    itemName: "Jeep Bromo Sunrise (Kuota Habis)",
    date: "2026-12-20",
    totalQuota: 2,
    soldQuota: 2, // Sisa 0! Ideal untuk uji atomic rollback saat multi-item bundling
  },
];

module.exports = inventoryMock;
