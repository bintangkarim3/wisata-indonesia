import test from "node:test";
import assert from "node:assert/strict";
import { roomsNeeded, nightCost, validateAccommodation } from "../src/accommodation.js";

const homestay = { id: "h1", name: "Homestay A", destination: "Bali", type: "homestay", local_owned: true, price_per_room_night: 300000, room_capacity: 2 };

test("jumlah kamar dibulatkan ke atas", () => {
  assert.equal(roomsNeeded(1, 2), 1);
  assert.equal(roomsNeeded(2, 2), 1);
  assert.equal(roomsNeeded(3, 2), 2);
  assert.equal(roomsNeeded(5, 2), 3);
  assert.equal(roomsNeeded(9, 4), 3);
});

test("biaya satu malam = jumlah kamar x harga kamar", () => {
  assert.equal(nightCost(homestay, 3), 600000);
  assert.equal(nightCost(homestay, 4), 600000);
  assert.equal(nightCost(homestay, 5), 900000);
});

test("data penginapan valid lolos", () => {
  assert.deepEqual(validateAccommodation(homestay), []);
});

test("data penginapan yang salah terdeteksi", () => {
  const bad = { ...homestay, type: "tenda", local_owned: "ya", price_per_room_night: 0, room_capacity: 0 };
  const errs = validateAccommodation(bad);
  assert.ok(errs.some((e) => e.includes("type")));
  assert.ok(errs.some((e) => e.includes("local_owned")));
  assert.ok(errs.some((e) => e.includes("price_per_room_night")));
  assert.ok(errs.some((e) => e.includes("room_capacity")));
});
