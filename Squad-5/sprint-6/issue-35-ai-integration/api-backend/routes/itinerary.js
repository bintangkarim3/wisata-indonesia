"use strict";

const express = require("express");
const router = express.Router();
const {
  generateItinerary,
  getAllItineraries,
  getItineraryById,
} = require("../controllers/itineraryController");

router.post("/generate", generateItinerary);
router.get("/", getAllItineraries);
router.get("/:id", getItineraryById);

module.exports = router;
