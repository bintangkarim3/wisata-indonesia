"use strict";

const PromptBuilder = require("./prompt-builder");
const Parser = require("./parser");
const { getActiveProvider, getProviderConfig } = require("./config");
const GeminiProvider = require("./providers/gemini");
const OpenRouterProvider = require("./providers/openrouter");
const OpenAIProvider = require("./providers/openai");
const AnthropicProvider = require("./providers/anthropic");
const OllamaProvider = require("./providers/ollama");

const PROVIDER_CLASSES = {
  gemini: GeminiProvider,
  openrouter: OpenRouterProvider,
  openai: OpenAIProvider,
  anthropic: AnthropicProvider,
  ollama: OllamaProvider,
};

/**
 * Generator Itinerary Wisata menggunakan AI provider yang dapat dikonfigurasi.
 *
 * @param {Object} params
 * @param {string} params.destination - Nama kota/wisata tujuan (wajib)
 * @param {number} params.duration_days - Durasi perjalanan 1-7 hari (wajib)
 * @param {string[]} [params.preferences] - Preferensi wisatawan
 * @param {string} [params.budget_level] - "hemat" | "menengah" | "mewah"
 * @param {string} [providerName] - Nama provider (override env AI_PROVIDER)
 * @returns {Promise<Object>} ItineraryResult sesuai itinerary-contract.json
 */
async function generateItinerary(params, providerName) {
  if (!params || typeof params !== "object") {
    throw new Error("INVALID_INPUT: params harus berupa objek");
  }
  if (!params.destination || typeof params.destination !== "string") {
    throw new Error("INVALID_INPUT: destination wajib diisi");
  }
  if (
    !params.duration_days ||
    params.duration_days < 1 ||
    params.duration_days > 7
  ) {
    throw new Error(
      "INVALID_INPUT: duration_days harus antara 1 dan 7"
    );
  }

  const normalizedParams = {
    destination: params.destination.trim(),
    duration_days: parseInt(params.duration_days, 10),
    preferences: Array.isArray(params.preferences)
      ? params.preferences
      : [],
    budget_level: params.budget_level || "menengah",
  };

  const selectedProvider = providerName || getActiveProvider();
  const config = getProviderConfig(selectedProvider);
  const ProviderClass = PROVIDER_CLASSES[selectedProvider];

  if (!ProviderClass) {
    throw new Error(
      `AI_CONFIG_ERROR: Provider '${selectedProvider}' tidak tersedia`
    );
  }

  const aiClient = new ProviderClass(config);
  const prompt = PromptBuilder.build(normalizedParams);
  const aiResponse = await aiClient.callAI(prompt);
  const itinerary = Parser.parse(aiResponse, normalizedParams);

  return itinerary;
}

module.exports = {
  generateItinerary,
  PROVIDER_CLASSES,
  getActiveProvider,
};
