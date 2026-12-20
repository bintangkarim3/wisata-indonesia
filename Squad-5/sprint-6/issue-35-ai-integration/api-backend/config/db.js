"use strict";

const path = require("path");
const fs = require("fs");

const DB_FILE = process.env.DB_FILE || path.join(__dirname, "../data/itineraries.json");
const DATA_DIR = path.dirname(DB_FILE);

// Pastikan direktori data ada
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Inisialisasi file database jika belum ada
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
}

function readDatabase() {
  const raw = fs.readFileSync(DB_FILE, "utf8");
  return JSON.parse(raw);
}

function writeDatabase(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
  DB_FILE,
  readDatabase,
  writeDatabase,
};
