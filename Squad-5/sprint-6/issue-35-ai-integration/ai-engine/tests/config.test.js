"use strict";

const assert = require("assert");
const { getProviderConfig, getActiveProvider, PROVIDERS } = require("../src/config");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log("PASS:", name);
    passed++;
  } catch (err) {
    console.log("FAIL:", name, "-", err.message);
    failed++;
  }
}

test("getProviderConfig mengembalikan konfigurasi Gemini", () => {
  const config = getProviderConfig("gemini");
  assert.strictEqual(config.apiKeyEnv, "GEMINI_API_KEY");
  assert.strictEqual(config.defaultModel, "gemini-1.5-flash");
});

test("getProviderConfig mengembalikan konfigurasi OpenRouter", () => {
  const config = getProviderConfig("openrouter");
  assert.strictEqual(config.apiKeyEnv, "OPENROUTER_API_KEY");
  assert.strictEqual(config.defaultModel, "openrouter/auto");
});

test("getProviderConfig mengembalikan konfigurasi OpenAI", () => {
  const config = getProviderConfig("openai");
  assert.strictEqual(config.apiKeyEnv, "OPENAI_API_KEY");
  assert.strictEqual(config.defaultModel, "gpt-3.5-turbo");
});

test("getProviderConfig mengembalikan konfigurasi Anthropic", () => {
  const config = getProviderConfig("anthropic");
  assert.strictEqual(config.apiKeyEnv, "ANTHROPIC_API_KEY");
  assert.strictEqual(config.defaultModel, "claude-3-haiku-20240307");
});

test("getProviderConfig mengembalikan konfigurasi Ollama", () => {
  const config = getProviderConfig("ollama");
  assert.strictEqual(config.apiKeyEnv, null);
  assert.strictEqual(config.defaultModel, "llama3");
});

test("getProviderConfig melempar error untuk provider yang tidak didukung", () => {
  assert.throws(() => {
    getProviderConfig("provider-tidak-valid");
  }, /tidak didukung/);
});

test("getActiveProvider mengembalikan gemini sebagai default", () => {
  const original = process.env.AI_PROVIDER;
  delete process.env.AI_PROVIDER;
  assert.strictEqual(getActiveProvider(), "gemini");
  if (original) {
    process.env.AI_PROVIDER = original;
  }
});

test("PROVIDERS mengandung 5 provider", () => {
  assert.strictEqual(Object.keys(PROVIDERS).length, 5);
  assert.ok(PROVIDERS.gemini);
  assert.ok(PROVIDERS.openrouter);
  assert.ok(PROVIDERS.openai);
  assert.ok(PROVIDERS.anthropic);
  assert.ok(PROVIDERS.ollama);
});

console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
process.exit(failed > 0 ? 1 : 0);
