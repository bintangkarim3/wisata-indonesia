"use strict";

const assert = require("assert");
const Parser = require("../src/parser");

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

test("Parser mengurai JSON valid menjadi ItineraryResult", () => {
  const raw = JSON.stringify({
    destination: "Bali",
    duration_days: 2,
    preferences: ["alam"],
    budget_level: "menengah",
    days: [
      {
        day: 1,
        activities: [
          {
            time: "08:00",
            place: "Pantai Kuta",
            duration_minutes: 180,
            category: "alam",
            notes: "Sunset pagi",
          },
        ],
        estimated_cost_idr: 150000,
      },
    ],
    total_estimated_cost_idr: 300000,
  });

  const result = Parser.parse(raw, {
    destination: "Bali",
    duration_days: 2,
    preferences: ["alam"],
    budget_level: "menengah",
  });

  assert.strictEqual(result.status, "success");
  assert.strictEqual(result.destination, "Bali");
  assert.strictEqual(result.duration_days, 2);
  assert.strictEqual(result.days.length, 1);
  assert.strictEqual(result.days[0].activities[0].place, "Pantai Kuta");
  assert.ok(result.itinerary_id, "Harus memiliki itinerary_id");
  assert.ok(result.generated_at, "Harus memiliki generated_at");
  assert.strictEqual(result.model, "gemini-1.5-flash");
});

test("Parser mengatasi teks dalam markdown code block", () => {
  const raw =
    '```json\n{"destination":"Lombok","duration_days":1,"preferences":[],"budget_level":"hemat","days":[{"day":1,"activities":[],"estimated_cost_idr":0}],"total_estimated_cost_idr":0}\n```';
  const result = Parser.parse(raw, {
    destination: "Lombok",
    duration_days: 1,
    preferences: [],
    budget_level: "hemat",
  });
  assert.strictEqual(result.destination, "Lombok");
  assert.strictEqual(result.status, "success");
});

test("Parser melempar error jika teks bukan JSON", () => {
  assert.throws(() => {
    Parser.parse("Ini bukan JSON", {
      destination: "Test",
      duration_days: 1,
      preferences: [],
      budget_level: "hemat",
    });
  }, /PARSE_ERROR/);
});

test("Parser melempar error jika field 'days' hilang atau kosong", () => {
  assert.throws(() => {
    Parser.parse('{"destination":"Test","duration_days":1}', {
      destination: "Test",
      duration_days: 1,
      preferences: [],
      budget_level: "hemat",
    });
  }, /PARSE_ERROR/);
});

test("Parser validasi setiap hari memiliki field 'day' dan 'activities'", () => {
  assert.throws(() => {
    Parser.parse(
      '{"destination":"Test","duration_days":1,"days":[{"day":1}]}',
      {
        destination: "Test",
        duration_days: 1,
        preferences: [],
        budget_level: "hemat",
      }
    );
  }, /PARSE_ERROR/);
});

console.log(`\nHasil: ${passed} lulus, ${failed} gagal`);
process.exit(failed > 0 ? 1 : 0);
