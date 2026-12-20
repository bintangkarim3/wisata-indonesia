"use strict";

class AIProvider {
  constructor(config) {
    this.config = config;
  }

  async callAI(prompt) {
    throw new Error(
      "Method callAI harus diimplementasikan oleh subclass"
    );
  }
}

module.exports = AIProvider;
