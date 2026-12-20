"use strict";

const { v4: uuidv4 } = require("uuid");

/**
 * Mengurai teks respons Gemini menjadi objek ItineraryResult yang valid.
 */
class Parser {
  /**
   * @param {string} rawText - Teks mentah dari AI
   * @param {Object} normalizedParams - Parameter input yang sudah dinormalisasi
   * @returns {Object} ItineraryResult
   */
  static parse(rawText, normalizedParams) {
    if (!rawText || typeof rawText !== "string") {
      throw new Error("PARSE_ERROR: Teks respons AI kosong atau tidak valid");
    }

    const cleanedText = this._cleanMarkdown(rawText);

    let parsed;
    try {
      parsed = JSON.parse(cleanedText);
    } catch (err) {
      throw new Error("PARSE_ERROR: Hasil AI tidak dapat diurai menjadi JSON");
    }

    this._validateStructure(parsed);

    return {
      itinerary_id: uuidv4(),
      destination: normalizedParams.destination,
      duration_days: normalizedParams.duration_days,
      preferences: normalizedParams.preferences,
      budget_level: normalizedParams.budget_level,
      days: parsed.days.map((day) => ({
        day: day.day,
        activities: (day.activities || []).map((activity) => ({
          time: activity.time || "09:00",
          place: activity.place || "Tidak ditentukan",
          duration_minutes: activity.duration_minutes || 60,
          category: activity.category || "umum",
          notes: activity.notes || "",
        })),
        estimated_cost_idr: day.estimated_cost_idr || 0,
      })),
      total_estimated_cost_idr:
        parsed.total_estimated_cost_idr ||
        parsed.days.reduce((sum, day) => sum + (day.estimated_cost_idr || 0), 0),
      generated_at: new Date().toISOString(),
      model: "gemini-1.5-flash",
      status: "success",
    };
  }

  /**
   * Menghapus penanda markdown code block jika ada.
   */
  static _cleanMarkdown(text) {
    return text
      .replace(/```json\s*/gi, "")
      .replace(/```\s*$/gi, "")
      .replace(/^```\s*/gi, "")
      .trim();
  }

  /**
   * Validasi struktur minimum JSON hasil AI.
   */
  static _validateStructure(data) {
    if (!data || typeof data !== "object") {
      throw new Error("PARSE_ERROR: Hasil AI bukan objek JSON");
    }
    if (!Array.isArray(data.days) || data.days.length === 0) {
      throw new Error("PARSE_ERROR: Field 'days' harus berupa array dan tidak kosong");
    }

    data.days.forEach((day, index) => {
      if (typeof day.day !== "number") {
        throw new Error(`PARSE_ERROR: Hari ${index + 1} harus memiliki field 'day' berupa angka`);
      }
      if (!Array.isArray(day.activities)) {
        throw new Error(`PARSE_ERROR: Hari ${index + 1} harus memiliki field 'activities' berupa array`);
      }
    });
  }
}

module.exports = Parser;
