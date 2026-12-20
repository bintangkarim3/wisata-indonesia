"use strict";

const path = require("path");
const { generateItinerary } = require("../../ai-engine/src/index.js");
const Itinerary = require("../models/Itinerary");

const VALID_BUDGET_LEVELS = ["hemat", "menengah", "mewah"];

/**
 * Validasi input untuk generate itinerary.
 * @param {Object} body
 * @returns {Object} { valid: boolean, error?: string, normalized?: Object }
 */
function validateInput(body) {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "INVALID_INPUT: body harus berupa objek" };
  }
  if (!body.destination || typeof body.destination !== "string" || body.destination.trim() === "") {
    return { valid: false, error: "INVALID_INPUT: destination wajib diisi" };
  }
  if (
    !body.duration_days ||
    typeof body.duration_days !== "number" ||
    body.duration_days < 1 ||
    body.duration_days > 7
  ) {
    return { valid: false, error: "INVALID_INPUT: duration_days harus antara 1 dan 7" };
  }
  if (body.preferences !== undefined && !Array.isArray(body.preferences)) {
    return { valid: false, error: "INVALID_INPUT: preferences harus berupa array" };
  }
  if (body.budget_level && !VALID_BUDGET_LEVELS.includes(body.budget_level)) {
    return { valid: false, error: `INVALID_INPUT: budget_level harus salah satu dari ${VALID_BUDGET_LEVELS.join(", ")}` };
  }

  return {
    valid: true,
    normalized: {
      destination: body.destination.trim(),
      duration_days: parseInt(body.duration_days, 10),
      preferences: Array.isArray(body.preferences) ? body.preferences : [],
      budget_level: body.budget_level || "menengah",
    },
  };
}

/**
 * Generate itinerary melalui AI Engine dan simpan ke database.
 * @param {Object} params
 * @param {string} providerName
 * @returns {Promise<Object>} { success: true, data: Object }
 */
async function generateItineraryService(params, providerName) {
  const validation = validateInput(params);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  let aiResult;
  try {
    aiResult = await generateItinerary(validation.normalized, providerName);
  } catch (err) {
    // Map error dari AI Engine ke pesan yang lebih informatif
    if (err.message.includes("AI_CONFIG_ERROR")) {
      throw new Error("AI_CONFIG_ERROR: API key AI belum dikonfigurasi");
    }
    if (err.message.includes("QUOTA_EXCEEDED")) {
      throw new Error("AI_QUOTA_EXCEEDED: Kuota AI terlampaui");
    }
    if (err.message.includes("AI_TIMEOUT")) {
      throw new Error("AI_TIMEOUT: AI tidak merespons dalam batas waktu");
    }
    if (err.message.includes("PARSE_ERROR")) {
      throw new Error("AI_PARSE_ERROR: Hasil AI tidak dapat diproses");
    }
    throw new Error(`AI_ERROR: ${err.message}`);
  }

  const record = Itinerary.create({
    itinerary_id: aiResult.itinerary_id,
    user_id: params.user_id || "anonymous",
    destination: aiResult.destination,
    duration_days: aiResult.duration_days,
    preferences: aiResult.preferences,
    budget_level: aiResult.budget_level,
    generated_itinerary: aiResult,
    status: "completed",
  });

  return { success: true, data: record };
}

/**
 * Ambil semua itinerary dengan opsi filter dan paginasi.
 * @param {Object} filters
 * @returns {Object} { data: Array, total: number, page: number, limit: number }
 */
function getAllItineraries(filters = {}) {
  const records = Itinerary.findAll();

  let filtered = records;
  if (filters.destination) {
    filtered = filtered.filter((r) => r.destination === filters.destination);
  }
  if (filters.status) {
    filtered = filtered.filter((r) => r.status === filters.status);
  }
  if (filters.budget_level) {
    filtered = filtered.filter((r) => r.budget_level === filters.budget_level);
  }

  const page = parseInt(filters.page) || 1;
  const limit = parseInt(filters.limit) || 50;
  const start = (page - 1) * limit;
  const paginated = filtered.slice(start, start + limit);

  return {
    data: paginated,
    total: filtered.length,
    page,
    limit,
  };
}

/**
 * Ambil satu itinerary berdasarkan ID.
 * @param {string} id
 * @returns {Object|null}
 */
function getItineraryById(id) {
  return Itinerary.findById(id);
}

module.exports = {
  generateItineraryService,
  getAllItineraries,
  getItineraryById,
  validateInput,
};
