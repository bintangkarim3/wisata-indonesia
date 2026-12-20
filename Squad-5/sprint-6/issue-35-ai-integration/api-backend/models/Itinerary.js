"use strict";

const { v4: uuidv4 } = require("uuid");
const { readDatabase, writeDatabase } = require("../config/db");

class Itinerary {
  constructor(data) {
    this.id = uuidv4();
    this.itinerary_id = data.itinerary_id || null;
    this.user_id = data.user_id || "anonymous";
    this.destination = data.destination;
    this.duration_days = data.duration_days;
    this.preferences = data.preferences || [];
    this.budget_level = data.budget_level || "menengah";
    this.generated_itinerary = data.generated_itinerary || null;
    this.status = data.status || "completed";
    this.created_at = new Date().toISOString();
    this.updated_at = this.created_at;
  }

  static findAll() {
    return readDatabase();
  }

  static findById(id) {
    const records = readDatabase();
    return records.find((r) => r.id === id) || null;
  }

  static create(data) {
    const itinerary = new Itinerary(data);
    const records = readDatabase();
    records.push(itinerary);
    writeDatabase(records);
    return itinerary;
  }

  static update(id, updates) {
    const records = readDatabase();
    const index = records.findIndex((r) => r.id === id);
    if (index === -1) {
      return null;
    }
    records[index] = { ...records[index], ...updates, updated_at: new Date().toISOString() };
    writeDatabase(records);
    return records[index];
  }

  static delete(id) {
    const records = readDatabase();
    const index = records.findIndex((r) => r.id === id);
    if (index === -1) {
      return false;
    }
    records.splice(index, 1);
    writeDatabase(records);
    return true;
  }
}

module.exports = Itinerary;
