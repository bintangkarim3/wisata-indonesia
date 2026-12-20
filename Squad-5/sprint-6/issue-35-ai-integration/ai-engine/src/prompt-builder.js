"use strict";

/**
 * Membangun prompt untuk Gemini AI berdasarkan parameter perjalanan.
 */
class PromptBuilder {
  /**
   * @param {Object} params
   * @param {string} params.destination
   * @param {number} params.duration_days
   * @param {string[]} params.preferences
   * @param {string} params.budget_level
   * @returns {string}
   */
  static build(params) {
    const preferenceList =
      params.preferences && params.preferences.length > 0
        ? params.preferences.join(", ")
        : "tidak ada preferensi spesifik";

    return `Anda adalah perencana perjalanan wisata ahli di Indonesia.

TUGAS:
Buat rencana perjalanan (itinerary) untuk destinasi "${params.destination}" selama ${params.duration_days} hari.

PREFERENSI WISATAWAN: ${preferenceList}
TINGKAT ANGGARAN: ${params.budget_level}

ATURAN KELUARAN:
1. Berikan hasil dalam format JSON yang valid dan tunggal.
2. Jangan sertakan teks, penjelasan, atau markdown code block di luar JSON.
3. Struktur JSON harus mencakup:
   - destination (string)
   - duration_days (integer)
   - preferences (array string)
   - budget_level (string)
   - days (array): setiap hari memiliki "day" (integer) dan "activities" (array)
   - Setiap aktivitas memiliki: "time" (string HH:MM), "place" (string), "duration_minutes" (integer), "category" (string), "notes" (string)
   - estimated_cost_idr (integer per hari)
   - total_estimated_cost_idr (integer)
4. Estimasi biaya dalam mata uang IDR.
5. Aktivitas harus relevan dengan preferensi dan tingkat anggaran wisatawan.

CONTOH FORMAT:
{
  "destination": "${params.destination}",
  "duration_days": ${params.duration_days},
  "preferences": ${JSON.stringify(params.preferences)},
  "budget_level": "${params.budget_level}",
  "days": [
    {
      "day": 1,
      "activities": [
        {
          "time": "08:00",
          "place": "Contoh Tempat Wisata",
          "duration_minutes": 180,
          "category": "alam",
          "notes": "Menikmati pemandangan pagi"
        }
      ],
      "estimated_cost_idr": 150000
    }
  ],
  "total_estimated_cost_idr": 450000
}`;
  }
}

module.exports = PromptBuilder;
