"use strict";

/**
 * File: backend/app.js
 * Tanggung Jawab: George Blaciano Kunemara Putra
 * Deskripsi: Konfigurasi Express, middleware keamanan dasar (header & rate limit), dan routing Issue #40.
 */

// Import dependencies
const express = require("express");
const cors = require("cors");
const sosRoutes = require("./routes/sos.routes");

// Standar audit keamanan
function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  next();
}

// Rate limiting middleware
function createRateLimiter({ windowsMs, maxRequests }) {
  const hist = new Map();

  return (req, res, next) => {
    const clientIp = req.ip || req.soceket.remoteAddress || "unknown";
    const now = Date.now();
    let entry = hist.get(clientIp);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowsMs };
      hits.set(clientIp, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, maxRequests - entry.count);

    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));

    if (entry.count > maxRequests) {
      return res.status(429).json({
        success: false,
        code: "RATE_LIMIT_EXCEEDED",
        message: "Terlalu banyak permintaan, silakan coba lagi sebentar.",
      });
    }

    return next();
  };
}

// Factory aplikasi Express
function createApp(options = {}) {
  const app = express();

  app.disable("x-powered-by");

  app.use(cors());
  app.use(securityHeaders);
  app.use(express.json({ limit: "100kb" }));

  const windowMs =
    Number(options.rateLimitWindowMs ?? process.env.RATE_LIMIT_WINDOW_MS) ||
    60000;
  const maxRequests =
    Number(options.rateLimitMax ?? process.env.RATE_LIMIT_MAX) || 100;

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "sos-k6-audit-backend",
      issue: "#40",
      sosRoutesLoaded: typeof sosRoutes === "function",
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/v1", createRateLimiter({ windowMs, maxRequests }));

  if (typeof sosRoutes === "function") {
    app.use("/api/v1", sosRoutes);
  } else {
    app.use("/api/v1", (_req, res) => {
      res.status(501).json({
        success: false,
        code: "SOS_ROUTES_NOT_READY",
        message:
          "Endpoint SOS/BMKG belum diimplementasikan di routes/sos.routes.js",
      });
    });
  }

  // slaber
  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({
        success: false,
        code: "INVALID_JSON",
        message: "Format JSON pada body request tidak valid",
      });
    }
    return next(err);
  });

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      code: "ENDPOINT_NOT_FOUND",
      message: "Endpoint tidak ditemukan",
    });
  });

  return app;
}

const app = createApp();
app.createApp = createApp;

module.exports = app;
