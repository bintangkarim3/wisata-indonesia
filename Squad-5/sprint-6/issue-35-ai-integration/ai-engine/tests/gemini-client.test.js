"use strict";

const assert = require("assert");
const GeminiProvider = require("../src/providers/gemini");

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

test("GeminiProvider melempar error jika GEMINI_API_KEY tidak diset saat callAI", async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const config = {
    apiKeyEnv: "GEMINI_API_KEY",
    modelEnv: "GEMINI_MODEL",
    urlEnv: "GEMINI_API_URL",
    defaultModel: "gemini-1.5-flash",
    defaultUrl:
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent",
  };

  const provider = new GeminiProvider(config);
  await assert.rejects(
    provider.callAI("prompt tes"),
    /AI_CONFIG_ERROR/
  );

  if (originalKey) {
    process.env.GEMINI_API_KEY = originalKey;
  }
});

test("GeminiProvider dapat diinstantiate dengan API key", () => {
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-key-123";

  const config = {
    apiKeyEnv: "GEMINI_API_KEY",
    modelEnv: "GEMINI_MODEL",
    urlEnv: "GEMINI_API_URL",
    defaultModel: "gemini-1.5-flash",
    defaultUrl:
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent",
  };

  const provider = new GeminiProvider(config);
  assert.ok(provider, "GeminiProvider harus dapat dibuat");
  assert.strictEqual(provider.apiKey, "test-key-123");

  process.env.GEMINI_API_KEY = originalKey;
});

console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
process.exit(failed > 0 ? 1 : 0);
