"use strict";

/**
 * File: backend/data/sarPosts.mock.js
 * Tanggung Jawab: Imanuel Julival Lumban Gaol
 * Deskripsi: Data pos SAR, Polsek, dan Posko Wisata NusantaraGo beserta koordinat GPS.
 */

// Daftar array objek pos SAR / Polsek terdekat di kawasan wisata Indonesia
// Properti tiap pos: id, name, type ("BASARNAS" | "POLSEK" | "POSKO_WISATA"), phone, province, latitude, longitude
const sarPostsMock = [
  {
    id: "sar-001",
    name: "Basarnas Yogyakarta (Borobudur)",
    type: "BASARNAS",
    phone: "+62 274 886123",
    province: "Yogyakarta",
    latitude: -7.6069,
    longitude: 110.2043,
  },
  {
    id: "sar-002",
    name: "Pos SAR Bromo",
    type: "BASARNAS",
    phone: "+62 335 441209",
    province: "Jawa Timur",
    latitude: -7.9425,
    longitude: 112.9530,
  },
  {
    id: "sar-003",
    name: "Pos SAR Labuan Bajo",
    type: "BASARNAS",
    phone: "+62 385 215006",
    province: "Nusa Tenggara Timur",
    latitude: -8.4989,
    longitude: 119.8696,
  },
  {
    id: "sar-004",
    name: "Pos SAR Danau Toba",
    type: "BASARNAS",
    phone: "+62 624 21566",
    province: "Sumatera Utara",
    latitude: 2.6167,
    longitude: 98.8167,
  },
  {
    id: "polsek-001",
    name: "Polsek Pantai Kuta",
    type: "POLSEK",
    phone: "+62 361 751234",
    province: "Bali",
    latitude: -8.7197,
    longitude: 115.1685,
  },
  {
    id: "posko-001",
    name: "Posko Wisata Danau Toba",
    type: "POSKO_WISATA",
    phone: "+62 624 22100",
    province: "Sumatera Utara",
    latitude: 2.6500,
    longitude: 98.8333,
  },
];

module.exports = sarPostsMock;
