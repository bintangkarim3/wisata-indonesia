"use strict";

const fetch = require("node-fetch");
const AIProvider = require("./base");

class GeminiProvider extends AIProvider {
  constructor(config) {
    super(config);
    this.apiKey = process.env[config.apiKeyEnv] || "";
    this.model = process.env[config.modelEnv] || config.defaultModel;
    this.url = process.env[config.urlEnv] || config.defaultUrl;
    this.timeoutMs =
      parseInt(process.env.AI_REQUEST_TIMEOUT_MS, 10) || 30000;
  }

  async callAI(prompt) {
    if (!this.apiKey) {
      throw new Error(
        "AI_CONFIG_ERROR: GEMINI_API_KEY tidak diatur di environment"
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.url}?key=${this.apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature:
              parseFloat(process.env.AI_TEMPERATURE) || 0.7,
            maxOutputTokens:
              parseInt(process.env.AI_MAX_OUTPUT_TOKENS, 10) || 2048,
          },
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error(
            "QUOTA_EXCEEDED: Kuota Gemini API terlampaui"
          );
        }
        throw new Error(
          `AI_SERVER_ERROR: Gemini merespons status ${response.status}`
        );
      }

      const data = await response.json();

      if (!data.candidates || data.candidates.length === 0) {
        throw new Error(
          "AI_EMPTY_RESPONSE: Gemini tidak mengembalikan kandidat"
        );
      }

      return data.candidates[0].content.parts[0].text || "";
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        throw new Error(
          "AI_TIMEOUT: Gemini API tidak merespons dalam batas waktu"
        );
      }
      throw err;
    }
  }
}

module.exports = GeminiProvider;
