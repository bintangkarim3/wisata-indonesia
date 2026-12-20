"use strict";

const fetch = require("node-fetch");
const AIProvider = require("./base");

class OpenRouterProvider extends AIProvider {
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
        "AI_CONFIG_ERROR: OPENROUTER_API_KEY tidak diatur di environment"
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
          "HTTP-Referer": "https://nusantarago.local",
          "X-Title": "NusantaraGo AI Itinerary",
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "user", content: prompt }],
          temperature:
            parseFloat(process.env.AI_TEMPERATURE) || 0.7,
          max_tokens:
            parseInt(process.env.AI_MAX_OUTPUT_TOKENS, 10) || 2048,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error(
            "QUOTA_EXCEEDED: Kuota OpenRouter API terlampaui"
          );
        }
        throw new Error(
          `AI_SERVER_ERROR: OpenRouter merespons status ${response.status}`
        );
      }

      const data = await response.json();

      if (!data.choices || data.choices.length === 0) {
        throw new Error(
          "AI_EMPTY_RESPONSE: OpenRouter tidak mengembalikan pilihan"
        );
      }

      return data.choices[0].message.content || "";
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        throw new Error(
          "AI_TIMEOUT: OpenRouter tidak merespons dalam batas waktu"
        );
      }
      throw err;
    }
  }
}

module.exports = OpenRouterProvider;
