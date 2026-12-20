"use strict";

/**
 * File: backend/routes/sos.routes.js
 * Tanggung Jawab: Imanuel Julival Lumban Gaol
 * Deskripsi: Pendaftaran endpoint /api/v1/sos/* dan /api/v1/bmkg/*.
 */

const express = require("express");
const router = express.Router();
const {
  triggerSos,
  getAlerts,
  resolveAlert,
  getBmkgWarnings,
} = require("../controllers/sos.controller");

// POST /api/v1/sos/trigger - Pemicu sinyal darurat SOS
router.post("/sos/trigger", triggerSos);

// GET /api/v1/sos/alerts - Daftar alert SOS (opsional filter ?status=active|resolved)
router.get("/sos/alerts", getAlerts);

// PATCH /api/v1/sos/:id/resolve - Tandai alert sebagai terselesaikan
router.patch("/sos/:id/resolve", resolveAlert);

// GET /api/v1/bmkg/warnings - Peringatan cuaca/gempa dari BMKG
router.get("/bmkg/warnings", getBmkgWarnings);

module.exports = router;
