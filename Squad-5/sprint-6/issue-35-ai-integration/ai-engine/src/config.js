"use strict";

const PROVIDERS = {
  gemini: {
    apiKeyEnv: "GEMINI_API_KEY",
    modelEnv: "GEMINI_MODEL",
    urlEnv: "GEMINI_API_URL",
    defaultModel: "gemini-1.5-flash",
    defaultUrl:
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent",
  },
  openrouter: {
    apiKeyEnv: "OPENROUTER_API_KEY",
    modelEnv: "OPENROUTER_MODEL",
    urlEnv: "OPENROUTER_API_URL",
    defaultModel: "openrouter/auto",
    defaultUrl: "https://openrouter.ai/api/v1/chat/completions",
  },
  openai: {
    apiKeyEnv: "OPENAI_API_KEY",
    modelEnv: "OPENAI_MODEL",
    urlEnv: "OPENAI_API_URL",
    defaultModel: "gpt-3.5-turbo",
    defaultUrl: "https://api.openai.com/v1/chat/completions",
  },
  anthropic: {
    apiKeyEnv: "ANTHROPIC_API_KEY",
    modelEnv: "ANTHROPIC_MODEL",
    urlEnv: "ANTHROPIC_API_URL",
    defaultModel: "claude-3-haiku-20240307",
    defaultUrl: "https://api.anthropic.com/v1/messages",
  },
  ollama: {
    apiKeyEnv: null,
    modelEnv: "OLLAMA_MODEL",
    urlEnv: "OLLAMA_API_URL",
    defaultModel: "llama3",
    defaultUrl: "http://localhost:11434/api/generate",
  },
};

function getProviderConfig(providerName) {
  const config = PROVIDERS[providerName];
  if (!config) {
    throw new Error(
      `AI_CONFIG_ERROR: Provider '${providerName}' tidak didukung`
    );
  }
  return config;
}

function getActiveProvider() {
  return process.env.AI_PROVIDER || "gemini";
}

module.exports = {
  getProviderConfig,
  getActiveProvider,
  PROVIDERS,
};
