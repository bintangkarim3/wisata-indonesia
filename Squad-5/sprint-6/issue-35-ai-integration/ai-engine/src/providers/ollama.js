"use strict";

const fetch = require("node-fetch");
const AIProvider = require("./base");

class OllamaProvider extends AIProvider {
  constructor(config) {
    super(config);
    this.model = process.env[config.modelEnv] || config.defaultModel;
    this.url = process.env[config.urlEnv] || config.defaultUrl;
    this.timeoutMs =
      parseInt(process.env.AI_REQUEST_TIMEOUT_MS, 10) || 30000;
  }

  async callAI(prompt) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          prompt: prompt,
          stream: false,
          options: {
            temperature:
              parseFloat(process.env.AI_TEMPERATURE) || 0.7,
            num_predict:
              parseInt(process.env.AI_MAX_OUTPUT_TOKENS, 10) || 2048,
          },
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(
          `AI_SERVER_ERROR: Ollama merespons status ${response.status}`
        );
      }

      const data = await response.json();

      if (!data.response) {
        throw new Error(
          "AI_EMPTY_RESPONSE: Ollama tidak mengembalikan respons"
        );
      }

      return data.response;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        throw new Error(
          "AI_TIMEOUT: Ollama tidak merespons dalam batas waktu"
        );
      }
      throw err;
    }
  }
}

module.exports = OllamaProvider;
