"use strict";

/**
 * File: backend/services/bmkg.service.js
 * Tanggung Jawab: Imanuel Julival Lumban Gaol
 * Deskripsi: Layanan peringatan dini cuaca ekstrem & gempa bumi dari BMKG (simulasi / integrasi).
 */

/**
 * Mendapatkan daftar peringatan cuaca/gempa dari BMKG (simulasi).
 * @param {Object} params
 * @param {string} [params.province] - Provinsi tujuan wisata
 * @param {number} [params.latitude] - Latitud lokasi
 * @param {number} [params.longitude] - Longitud lokasi
 * @returns {Array} Daftar peringatan dengan level bahaya: "WASPADA" | "SIAGA" | "AWAS"
 */
function getBmkgWarnings({ province, latitude, longitude } = {}) {
  // Simulasi data peringatan BMKG berdasarkan provinsi / koordinat
  const allWarnings = [
    {
      id: "bmkg-001",
      type: "cuaca_ekstrem",
      title: "Hujan Lebat dan Angin Kencang",
      area: "Bali",
      level: "WASPADA",
      description: "Kemungkinan hujan lebat disertai angin kencang di pantai selatan Bali. Waspadakan ombak tinggi.",
      issued_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      valid_until: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "bmkg-002",
      type: "gempa",
      title: "Gempa Bumi M 5.2",
      area: "Jawa Timur",
      level: "SIAGA",
      description: "Gempa berkekuatan 5.2 SR di wilayah Pantai Selatan Jawa Timur. Potensi ombak anomalous.",
      issued_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
      valid_until: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "bmkg-003",
      type: "cuaca_ekstrem",
      title: "Ombak Tinggi di Laut Hindia",
      area: "Nusa Tenggara Timur",
      level: "AWAS",
      description: "Tinggi ombak hingga 4-6 meter di Laut Hindia. Aktivitas pantai dan pelayaran dilarang sementara.",
      issued_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
      valid_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "bmkg-004",
      type: "cuaca_ekstrem",
      title: "Kabut Tebal di Sumatera",
      area: "Sumatera Utara",
      level: "WASPADA",
      description: "Kabut tebal mengurangi visibilitas di sekitar Danau Toba. Hindari perjalanan malam.",
      issued_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      valid_until: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    },
  ];

  // Jika province diberikan, prioraskan peringatan di area tersebut
  if (province) {
    const areaWarnings = allWarnings.filter(
      (w) => w.area.toLowerCase() === province.toLowerCase()
    );
    if (areaWarnings.length > 0) {
      return areaWarnings;
    }
  }

  // Jika latitude/longitude diberikan, bisa ditambahkan logika radius (disimulasi)
  if (latitude !== undefined && longitude !== undefined) {
    // Untuk prototype, kembalikan semua peringatan yang relevan untuk wilayah Indonesia
    return allWarnings;
  }

  return allWarnings;
}

module.exports = {
  getBmkgWarnings,
};
