"use strict";

const assert = require("assert");
const PromptBuilder = require("../src/prompt-builder");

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

test("PromptBuilder menghasilkan prompt yang mengandung destinasi", () => {
  const prompt = PromptBuilder.build({
    destination: "Bali",
    duration_days: 3,
    preferences: ["alam", "budaya"],
    budget_level: "menengah",
  });
  assert.ok(prompt.includes("Bali"), "Prompt harus mengandung nama destinasi");
  assert.ok(prompt.includes("3 hari"), "Prompt harus mencakup durasi");
  assert.ok(prompt.includes("alam"), "Prompt harus mencakup preferensi");
  assert.ok(prompt.includes("menengah"), "Prompt harus mencakup tingkat anggaran");
});

test("PromptBuilder tanpa preferensi tetap menghasilkan prompt valid", () => {
  const prompt = PromptBuilder.build({
    destination: "Yogyakarta",
    duration_days: 1,
    preferences: [],
    budget_level: "hemat",
  });
  assert.ok(typeof prompt === "string" && prompt.length > 0);
  assert.ok(prompt.includes("Yogyakarta"));
  assert.ok(prompt.includes("hemat"));
});

test("PromptBuilder dengan preferensi banyak mencakup semua preferensi", () => {
  const prompt = PromptBuilder.build({
    destination: "Jakarta",
    duration_days: 2,
    preferences: ["kuliner", "belanja", "alam"],
    budget_level: "mewah",
  });
  assert.ok(prompt.includes("kuliner"));
  assert.ok(prompt.includes("belanja"));
  assert.ok(prompt.includes("alam"));
  assert.ok(prompt.includes("mewah"));
});

console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
process.exit(failed > 0 ? 1 : 0);
