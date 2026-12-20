"use strict";

/**
 * File: backend/server.js
 * Tanggung Jawab: George Blaciano Kunemara Putra
 * Deskripsi: Entry point server Express (PORT 3004) untuk layanan SOS & Audit Issue #40.
 */

require("dotenv").config();
const app = require("./app");

const PORT = Number(process.env.PORT) || 3004;

app.listen(PORT, () => {
  console.log(
    `[Sprint 6 - Issue #40] Server SOS & Audit berjalan di http://localhost:${PORT}`,
  );
});
/*  */
