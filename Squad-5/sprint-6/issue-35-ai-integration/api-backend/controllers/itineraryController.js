"use strict";

const itineraryService = require("../services/itineraryService");

/**
 * Handler: POST /api/v1/ai/itinerary/generate
 */
async function generateItinerary(req, res) {
  try {
    const result = await itineraryService.generateItineraryService(
      req.body,
      req.query.provider
    );
    return res.status(201).json(result);
  } catch (err) {
    let status = 500;
    let code = "AI_ERROR";

    if (err.message.startsWith("INVALID_INPUT")) {
      status = 400;
      code = err.message;
    } else if (err.message.includes("QUOTA_EXCEEDED")) {
      status = 500;
      code = "AI_QUOTA_EXCEEDED";
    } else if (err.message.includes("AI_TIMEOUT")) {
      status = 500;
      code = "AI_TIMEOUT";
    } else if (err.message.includes("AI_CONFIG_ERROR")) {
      status = 500;
      code = "AI_CONFIG_ERROR";
    } else if (err.message.includes("PARSE_ERROR")) {
      status = 500;
      code = "AI_PARSE_ERROR";
    }

    return res.status(status).json({
      success: false,
      error: code,
      message: err.message,
    });
  }
}

/**
 * Handler: GET /api/v1/ai/itineraries
 */
function getAllItineraries(req, res) {
  try {
    const filters = {
      destination: req.query.destination,
      status: req.query.status,
      budget_level: req.query.budget_level,
      page: req.query.page,
      limit: req.query.limit,
    };
    const result = itineraryService.getAllItineraries(filters);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: "SERVER_ERROR",
      message: err.message,
    });
  }
}

/**
 * Handler: GET /api/v1/ai/itineraries/:id
 */
function getItineraryById(req, res) {
  try {
    const record = itineraryService.getItineraryById(req.params.id);
    if (!record) {
      return res.status(404).json({
        success: false,
        error: "NOT_FOUND",
        message: "Itinerary tidak ditemukan",
      });
    }
    return res.json({ success: true, data: record });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: "SERVER_ERROR",
      message: err.message,
    });
  }
}

module.exports = {
  generateItinerary,
  getAllItineraries,
  getItineraryById,
};
