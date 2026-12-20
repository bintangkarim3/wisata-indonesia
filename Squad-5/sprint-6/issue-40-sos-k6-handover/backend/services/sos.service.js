"use strict";

/**
 * File: backend/services/sos.service.js
 * Tanggung Jawab: Imanuel Julival Lumban Gaol
 * Deskripsi: Perhitungan jarak Haversine ke pos SAR terdekat & pencatatan sinyal darurat SOS.
 */

const sarPostsMock = require("../data/sarPosts.mock");

/**
 * Menghitung jarak Haversine (km) antara dua koordinat GPS.
 * @param {number} lat1 - Latitud titik 1 (derajat)
 * @param {number} lon1 - Longitud titik 1 (derajat)
 * @param {number} lat2 - Latitud titik 2 (derajat)
 * @param {number} lon2 - Longitud titik 2 (derajat)
 * @returns {number} Jarak dalam kilometer
 */
function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const sosAlerts = [];

function triggerSosAlert({ userId, latitude, longitude, emergencyType, notes }) {
  const alertId = "sos-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  let nearest = null;
  let minDistance = Infinity;
  for (const post of sarPostsMock) {
    const distance = calculateHaversineKm(latitude, longitude, post.latitude, post.longitude);
    if (distance < minDistance) {
      minDistance = distance;
      nearest = { ...post, distance_km: Math.round(distance * 100) / 100 };
    }
  }

  const alert = {
    id: alertId,
    user_id: userId || "anonymous",
    latitude,
    longitude,
    emergency_type: emergencyType || "general",
    notes: notes || "",
    status: "active",
    nearest_sar_post: nearest,
    distance_to_sar_km: nearest ? nearest.distance_km : null,
    created_at: new Date().toISOString(),
    resolved_at: null,
  };

  sosAlerts.push(alert);
  return alert;
}

function listSosAlerts({ status } = {}) {
  if (!status) {
    return [...sosAlerts];
  }
  return sosAlerts.filter((a) => a.status === status);
}

function resolveSosAlert(alertId) {
  const alert = sosAlerts.find((a) => a.id === alertId);
  if (!alert) {
    return null;
  }
  alert.status = "resolved";
  alert.resolved_at = new Date().toISOString();
  return alert;
}

module.exports = {
  calculateHaversineKm,
  triggerSosAlert,
  listSosAlerts,
  resolveSosAlert,
  sosAlerts,
};
