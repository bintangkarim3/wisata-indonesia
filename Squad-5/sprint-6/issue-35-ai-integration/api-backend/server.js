"use strict";

const express = require("express");
const cors = require("cors");
const itineraryRoutes = require("./routes/itinerary");

const app = express();
const PORT = process.env.PORT || 3006;

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "api-backend-itinerary" });
});

app.use("/api/v1/ai/itinerary", itineraryRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: "NOT_FOUND",
    message: "Endpoint tidak ditemukan",
  });
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    success: false,
    error: "SERVER_ERROR",
    message: err.message || "Terjadi kesalahan pada server",
  });
});

app.listen(PORT, () => {
  console.log(`API Backend Itinerary berjalan di http://localhost:${PORT}`);
});

module.exports = app;
