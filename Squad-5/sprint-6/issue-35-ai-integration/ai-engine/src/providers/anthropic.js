"use strict";

const fetch = require("node-fetch");
const AIProvider = require("./base");

class AnthropicProvider extends AIProvider {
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
        "AI_CONFIG_ERROR: ANTHROPIC_API_KEY tidak diatur di environment"
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens:
            parseInt(process.env.AI_MAX_OUTPUT_TOKENS, 10) || 2048,
          temperature:
            parseFloat(process.env.AI_TEMPERATURE) || 0.7,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error(
            "QUOTA_EXCEEDED: Kuota Anthropic API terlampaui"
          );
        }
        throw new Error(
          `AI_SERVER_ERROR: Anthropic merespons status ${response.status}`
        );
      }

      const data = await response.json();

      if (!data.content || data.content.length === 0) {
        throw new Error(
          "AI_EMPTY_RESPONSE: Anthropic tidak mengembalikan konten"
        );
      }

      return data.content[0].text || "";
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        throw new Error(
          "AI_TIMEOUT: Anthropic tidak merespons dalam batas waktu"
        );
      }
      throw err;
    }
  }
}

module.exports = AnthropicProvider;
