"use strict";

/**
 * File: backend/controllers/sos.controller.js
 * Tanggung Jawab: Imanuel Julival Lumban Gaol
 * Deskripsi: Handler HTTP request/response untuk endpoint SOS & Peringatan BMKG.
 */

const sosService = require("../services/sos.service");
const bmkgService = require("../services/bmkg.service");

/**
 * POST /sos/trigger - Buat sinyal darurat SOS baru.
 * Body: { userId, latitude, longitude, emergencyType, notes }
 */
function triggerSos(req, res) {
  try {
    const { userId, latitude, longitude, emergencyType, notes } = req.body;

    if (
      latitude === undefined ||
      longitude === undefined ||
      typeof latitude !== "number" ||
      typeof longitude !== "number"
    ) {
      return res.status(400).json({
        success: false,
        error: "INVALID_INPUT",
        message: "latitude dan longitude wajib diisi sebagai angka",
      });
    }

    const alert = sosService.triggerSosAlert({
      userId,
      latitude,
      longitude,
      emergencyType,
      notes,
    });

    return res.status(201).json({
      success: true,
      data: alert,
    });
  } catch (err) {
    console.error("triggerSos error:", err);
    return res.status(500).json({
      success: false,
      error: "SERVER_ERROR",
      message: err.message || "Gagal memicu sinyal darurat SOS",
    });
  }
}

/**
 * GET /sos/alerts - Daftar alert SOS.
 * Query: ?status=active|resolved
 */
function getAlerts(req, res) {
  try {
    const { status } = req.query;
    const alerts = sosService.listSosAlerts({ status });
    return res.status(200).json({
      success: true,
      data: alerts,
      count: alerts.length,
    });
  } catch (err) {
    console.error("getAlerts error:", err);
    return res.status(500).json({
      success: false,
      error: "SERVER_ERROR",
      message: err.message || "Gagal mengambil daftar alert SOS",
    });
  }
}

/**
 * PATCH /sos/:id/resolve - Tandai alert sebagai terselesaikan.
 */
function resolveAlert(req, res) {
  try {
    const { id } = req.params;
    const updated = sosService.resolveSosAlert(id);

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: "NOT_FOUND",
        message: "Alert SOS tidak ditemukan",
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    console.error("resolveAlert error:", err);
    return res.status(500).json({
      success: false,
      error: "SERVER_ERROR",
      message: err.message || "Gagal menyelesaikan alert SOS",
    });
  }
}

/**
 * GET /bmkg/warnings - Peringatan cuaca/gempa BMKG.
 * Query: ?province=Bali&latitude=-8.7&longitude=115.2
 */
function getBmkgWarnings(req, res) {
  try {
    const { province, latitude, longitude } = req.query;
    const warnings = bmkgService.getBmkgWarnings({
      province,
      latitude: latitude !== undefined ? parseFloat(latitude) : undefined,
      longitude: longitude !== undefined ? parseFloat(longitude) : undefined,
    });

    return res.status(200).json({
      success: true,
      data: warnings,
      count: warnings.length,
    });
  } catch (err) {
    console.error("getBmkgWarnings error:", err);
    return res.status(500).json({
      success: false,
      error: "SERVER_ERROR",
      message: err.message || "Gagal mengambil peringatan BMKG",
    });
  }
}

module.exports = {
  triggerSos,
  getAlerts,
  resolveAlert,
  getBmkgWarnings,
};
