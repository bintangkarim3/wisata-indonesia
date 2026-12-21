const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const dataModule = require("./data.js");
const engineModule = require("./recommendation-engine.js");

const PORT = Number(process.env.PORT || 3006);
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

function createInitialStore() {
  return {
    destinations: structuredClone(dataModule.INITIAL_DESTINATIONS),
    savedTrips: [],
  };
}

function readStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.destinations)) {
      return createInitialStore();
    }
    if (!Array.isArray(parsed.savedTrips)) {
      parsed.savedTrips = [];
    }
    return parsed;
  } catch {
    const fallback = createInitialStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), "utf8");
    return fallback;
  }
}

function writeStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(body);
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(new Error("Payload melebihi batas 1 MB"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("Format JSON tidak valid"));
      }
    });
    req.on("error", reject);
  });
}

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const formatRupiahServer = (num) =>
  "Rp" + Math.round(Number(num) || 0).toLocaleString("id-ID");

// Helper untuk membuat satu aktivitas itinerary
const act = (time, activity, location, packageNote) => ({ time, activity, location, packageNote });

function summarizePackageForAi({
  rank, comboId, recommendationLabel, accommodation: acc, transport: tr, pricing: pr,
  totalDistanceKm, estimatedTravelMinutes, timeSavedMinutes, sawScore, topsisScore,
}) {
  return {
    rank, comboId, label: recommendationLabel,
    accommodationId: acc.id, accommodationName: acc.name, roomName: acc.roomName, facilities: acc.facilities,
    transportId: tr.id, transportModel: tr.modelName, hubName: tr.hubName,
    totalDistanceKm, estimatedTravelMinutes, timeSavedMinutes,
    finalTotal: pr.finalTotal, costSaved: pr.costSaved,
    roomsNeeded: pr.roomsNeeded, vehiclesNeeded: pr.vehiclesNeeded,
    sawScore, topsisScore,
  };
}

function buildFallbackItinerary({ dest, days, pax, topPackages, travelStyle }) {
  const p = topPackages[0];
  const rp = formatRupiahServer;
  const highlights = dest.highlights || [dest.name];

  const itineraryDays = Array.from({ length: days }, (_, i) => {
    const day = i + 1;
    const spot = highlights[i % highlights.length];

    if (day === 1) return {
      day,
      theme: `Kedatangan & Eksplorasi ${spot}`,
      activities: [
        act("08:30", `Penjemputan peserta (${pax} orang) menggunakan ${p.transportModel}`, p.hubName,
          `Menggunakan armada paket #1 (${p.transportModel}) — estimasi tempuh ${p.estimatedTravelMinutes} menit.`),
        act("11:00", `Check-in dan istirahat singkat di ${p.accommodationName} (${p.roomName})`, p.accommodationName,
          `Membutuhkan ${p.roomsNeeded} kamar, fasilitas: ${(p.facilities || []).join(", ")}.`),
        act("14:30", `Eksplorasi utama: ${spot}`, dest.name,
          `Akses cepat dari penginapan (total jarak kombinasi ${p.totalDistanceKm} km).`),
      ],
    };

    if (day === days) return {
      day,
      theme: "Penutup & Kepulangan",
      activities: [
        act("07:00", `Sarapan di ${p.accommodationName} & kunjungan penutup ke ${spot}`, dest.name,
          `Memaksimalkan waktu hemat ${p.timeSavedMinutes} menit dari rute terintegrasi.`),
        act("12:00", `Check-out penginapan dan pengantaran pulang dengan ${p.transportModel}`, p.hubName,
          `Total biaya paket terintegrasi ${rp(p.finalTotal)} (hemat ${rp(p.costSaved)}).`),
      ],
    };

    return {
      day,
      theme: `Eksplorasi Penuh ${spot}`,
      activities: [
        act("06:00", `Perjalanan menuju ${spot} bersama ${p.transportModel}`, dest.name,
          `Didukung ${p.vehiclesNeeded} unit armada dari ${p.hubName}.`),
        act("13:00", `Wisata kuliner lokal & eksplorasi santai (${travelStyle || "fleksibel"})`, dest.region,
          `Kembali istirahat nyaman di ${p.accommodationName}.`),
      ],
    };
  });

  return {
    title: `Rencana Perjalanan ${days}H${Math.max(days - 1, 1)}M di ${dest.name}`,
    summary: `Itinerary ini disusun khusus untuk ${pax} orang di ${dest.name} (${dest.region}) dengan mengintegrasikan paket rekomendasi terbaik SPK: ${p.accommodationName} + ${p.transportModel}.`,
    recommendedPackageReason: `Dipilih sebagai peringkat #1 (Skor SAW ${p.sawScore}, TOPSIS ${p.topsisScore}) karena total biaya ${rp(p.finalTotal)} dengan hemat ${rp(p.costSaved)} dan jarak kombinasi hanya ${p.totalDistanceKm} km.`,
    days: itineraryDays,
    tips: [
      `Pesan paket ${p.accommodationName} + ${p.transportModel} lebih awal agar diskon paket tetap berlaku.`,
      `Gunakan titik temu ${p.hubName} untuk menghemat sekitar ${p.timeSavedMinutes} menit waktu tempuh.`,
    ],
  };
}

function buildItineraryPrompt({ dest, days, pax, profileLabel, travelStyle, topPackages }) {
  return `
Kamu adalah asisten perencana perjalanan NusantaraGo di Indonesia.
Susun rencana perjalanan (itinerary) selama ${days} hari untuk ${pax} orang ke destinasi berikut:
- Destinasi: ${dest.name} (${dest.region})
- Kategori: ${dest.category}
- Highlight wisata: ${(dest.highlights || []).join(", ")}
- Prioritas SPK pengguna: ${profileLabel}
- Gaya perjalanan tambahan: ${travelStyle || "Seimbang antara wisata alam, budaya, dan istirahat"}

ATURAN WAJIB INTEGRASI PAKET TUR:
1. Kamu WAJIB menggunakan data paket tur resmi dari mesin rekomendasi SPK (SAW/TOPSIS) di bawah ini. DILARANG mengarang nama hotel, homestay, armada, atau harga di luar data ini.
2. Jadikan paket peringkat #1 sebagai tulang punggung itinerary (sebutkan nama penginapan, tipe kamar, model kendaraan, dan hub penjemputan secara alami di dalam aktivitas harian).
3. Jelaskan secara singkat mengapa paket #1 unggul dibandingkan alternatif #2/#3 berdasarkan skor SAW, jarak, atau harga.

DATA PAKET TUR HASIL ENGINE SPK:
${JSON.stringify(topPackages, null, 2)}

Kembalikan HANYA JSON valid dengan skema persis seperti ini:
{
  "title": "string",
  "summary": "string",
  "recommendedPackageReason": "string",
  "days": [
    {
      "day": 1,
      "theme": "string",
      "activities": [
        { "time": "08:00", "activity": "string", "location": "string", "packageNote": "string" }
      ]
    }
  ],
  "tips": ["string"]
}`.trim();
}

async function generateAiItineraryWithGemini(params) {
  if (!GEMINI_API_KEY) {
    return { source: "fallback-local", plan: buildFallbackItinerary(params) };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { 
      "Content-Type": "application/json" ,
      "x-goog-api-key": GEMINI_API_KEY,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: buildItineraryPrompt(params) }] }],
      generationConfig: { temperature: 0.5, responseMimeType: "application/json" },
    }),
  });

  if (!response.ok) throw new Error(`Gemini API HTTP ${response.status}`);

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

  return { source: `gemini:${GEMINI_MODEL}`, plan: JSON.parse(rawText) };
}

function handleApi(req, res, urlPath) {
  const method = req.method || "GET";

  if (method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  if (method === "POST" && urlPath === "/api/ai-itinerary") {
    return parseJsonBody(req)
      .then(async (body) => {
        const store = readStore();
        const dest =
          store.destinations.find((d) => d.id === body.destinationId) ||
          store.destinations[0];
        const days = Math.max(1, Math.min(7, Number(body.days) || dest.defaultDays || 2));
        const pax = Math.max(1, Math.min(20, Number(body.pax) || 2));

        
        const ranking = engineModule.rankCustomTripCombinations({
          destination: dest,
          days,
          pax,
          maxRadiusKm: body.maxRadiusKm || 10,
          maxBudget: body.maxBudget || 0,
          profileKey: body.profileKey || "seimbang",
          customWeights: body.customWeights || null,
        });

        if (!ranking.evaluations || ranking.evaluations.length === 0) {
          return sendJson(res, 404, {
            error: "Tidak ada kombinasi paket tur yang memenuhi filter radius/stok saat ini.",
          });
        }

        
        const topEvaluations = ranking.evaluations.slice(0, 3);
        const topPackages = topEvaluations.map(summarizePackageForAi);

        
        let aiOutput;
        try {
          aiOutput = await generateAiItineraryWithGemini({
            dest,
            days,
            pax,
            profileLabel: ranking.profileLabel,
            travelStyle: String(body.travelStyle || "").trim(),
            topPackages,
          });
        } catch (aiErr) {
          console.warn("Gagal memanggil Gemini API, beralih ke fallback:", aiErr.message);
          aiOutput = {
            source: "fallback-error",
            plan: buildFallbackItinerary({
              dest,
              days,
              pax,
              topPackages,
              travelStyle: String(body.travelStyle || "").trim(),
            }),
          };
        }

        
        return sendJson(res, 200, {
          source: aiOutput.source,
          destination: { id: dest.id, name: dest.name, region: dest.region },
          profileLabel: ranking.profileLabel,
          spearmanRho: ranking.spearmanRho,
          itinerary: aiOutput.plan,
          recommendedPackages: topPackages,
        });
      })
      .catch((err) => sendJson(res, 400, { error: err.message }));
  }

  if (method === "GET" && urlPath === "/api/catalog") {
    const store = readStore();
    return sendJson(res, 200, {
      destinations: store.destinations,
      savedTrips: store.savedTrips,
      profiles: dataModule.SPK_PROFILES,
    });
  }

  if (method === "POST" && urlPath === "/api/recommendations") {
    return parseJsonBody(req)
      .then((body) => {
        const store = readStore();
        const dest = store.destinations.find((d) => d.id === body.destinationId) || store.destinations[0];
        const result = engineModule.rankCustomTripCombinations({
          destination: dest,
          days: body.days || dest.defaultDays,
          pax: body.pax || 2,
          maxRadiusKm: body.maxRadiusKm || 10,
          maxBudget: body.maxBudget || 0,
          profileKey: body.profileKey || "seimbang",
          customWeights: body.customWeights || null,
        });
        return sendJson(res, 200, result);
      })
      .catch((err) => sendJson(res, 400, { error: err.message }));
  }

  if (method === "GET" && urlPath === "/api/custom-trips") {
    const store = readStore();
    return sendJson(res, 200, { savedTrips: store.savedTrips });
  }

  if (method === "POST" && urlPath === "/api/custom-trips") {
    return parseJsonBody(req)
      .then((body) => {
        const store = readStore();
        const dest = store.destinations.find((d) => d.id === body.destinationId);
        if (!dest) return sendJson(res, 404, { error: "Destinasi tidak ditemukan" });
        const acc = dest.accommodations.find((a) => a.id === body.accommodationId);
        const trans = dest.transports.find((t) => t.id === body.transportId);
        if (!acc || !trans) {
          return sendJson(res, 404, { error: "Penginapan atau transportasi tidak ditemukan" });
        }

        const pricing = engineModule.calculateCustomTripPricing({
          destination: dest,
          accommodation: acc,
          transport: trans,
          days: body.days || dest.defaultDays,
          pax: body.pax || 2,
        });
        if (!pricing.stockSufficient) {
          return sendJson(res, 409, {
            error: "Stok kamar atau unit armada tersisa tidak mencukupi jumlah peserta.",
          });
        }

        const accDist = engineModule.haversineKm(dest.lat, dest.lng, acc.lat, acc.lng);
        const transDist = engineModule.haversineKm(dest.lat, dest.lng, trans.lat, trans.lng);
        const route = engineModule.estimateTravelMinutes(accDist, transDist, trans.vehicleType);

        const plan = {
          id: body.id || crypto.randomUUID(),
          destinationId: dest.id,
          destinationName: dest.name,
          accommodationId: acc.id,
          accommodationName: acc.name,
          roomName: acc.roomName,
          transportId: trans.id,
          transportModel: trans.modelName,
          hubName: trans.hubName,
          accommodationDistanceKm: accDist,
          transportDistanceKm: transDist,
          totalDistanceKm: route.totalDistanceKm,
          estimatedTravelMinutes: route.estimatedTravelMinutes,
          timeSavedMinutes: route.timeSavedMinutes,
          pricing,
          profileKey: body.profileKey || "seimbang",
          sawScore: Number(body.sawScore || 0),
          topsisScore: Number(body.topsisScore || 0),
          createdAt: body.createdAt || new Date().toISOString(),
        };

        store.savedTrips.unshift(plan);
        writeStore(store);
        return sendJson(res, 201, { savedTrip: plan, savedTrips: store.savedTrips });
      })
      .catch((err) => sendJson(res, 400, { error: err.message }));
  }

  if (method === "DELETE" && urlPath.startsWith("/api/custom-trips/")) {
    const id = decodeURIComponent(urlPath.replace("/api/custom-trips/", ""));
    const store = readStore();
    const next = store.savedTrips.filter((t) => t.id !== id);
    if (next.length === store.savedTrips.length) {
      return sendJson(res, 404, { error: "Paket tersimpan tidak ditemukan" });
    }
    store.savedTrips = next;
    writeStore(store);
    return sendJson(res, 200, { ok: true, savedTrips: store.savedTrips });
  }

  if (method === "PUT" && urlPath.startsWith("/api/inventory/accommodation/")) {
    const parts = urlPath.split("/").filter(Boolean);
    const destId = decodeURIComponent(parts[3] || "");
    const accId = decodeURIComponent(parts[4] || "");
    return parseJsonBody(req)
      .then((body) => {
        const store = readStore();
        const dest = store.destinations.find((d) => d.id === destId);
        if (!dest) return sendJson(res, 404, { error: "Destinasi tidak ditemukan" });
        const acc = dest.accommodations.find((a) => a.id === accId);
        if (!acc) return sendJson(res, 404, { error: "Penginapan tidak ditemukan" });

        if (body.pricePerNight !== undefined) {
          acc.pricePerNight = Math.max(50000, Number(body.pricePerNight) || acc.pricePerNight);
        }
        if (body.availableStock !== undefined) {
          acc.availableStock = Math.max(0, Math.round(Number(body.availableStock)));
        }
        if (body.isActive !== undefined) {
          acc.isActive = Boolean(body.isActive);
        }
        writeStore(store);
        return sendJson(res, 200, { accommodation: acc, destinations: store.destinations });
      })
      .catch((err) => sendJson(res, 400, { error: err.message }));
  }

  if (method === "PUT" && urlPath.startsWith("/api/inventory/transport/")) {
    const parts = urlPath.split("/").filter(Boolean);
    const destId = decodeURIComponent(parts[3] || "");
    const transId = decodeURIComponent(parts[4] || "");
    return parseJsonBody(req)
      .then((body) => {
        const store = readStore();
        const dest = store.destinations.find((d) => d.id === destId);
        if (!dest) return sendJson(res, 404, { error: "Destinasi tidak ditemukan" });
        const trans = dest.transports.find((t) => t.id === transId);
        if (!trans) return sendJson(res, 404, { error: "Armada tidak ditemukan" });

        if (body.pricePerDay !== undefined) {
          trans.pricePerDay = Math.max(50000, Number(body.pricePerDay) || trans.pricePerDay);
        }
        if (body.availableUnits !== undefined) {
          trans.availableUnits = Math.max(0, Math.round(Number(body.availableUnits)));
        }
        if (body.isActive !== undefined) {
          trans.isActive = Boolean(body.isActive);
        }
        writeStore(store);
        return sendJson(res, 200, { transport: trans, destinations: store.destinations });
      })
      .catch((err) => sendJson(res, 400, { error: err.message }));
  }

  if (method === "POST" && urlPath.startsWith("/api/inventory/accommodation/")) {
    const destId = decodeURIComponent(urlPath.replace("/api/inventory/accommodation/", ""));
    return parseJsonBody(req)
      .then((body) => {
        const store = readStore();
        const dest = store.destinations.find((d) => d.id === destId);
        if (!dest) return sendJson(res, 404, { error: "Destinasi tidak ditemukan" });

        const offsetKm = Math.max(0.2, Math.min(10, Number(body.distanceOffsetKm) || 1.2));
        const newAcc = {
          id: `${destId}-acc-${Date.now()}`,
          name: String(body.name || "Homestay Mitra Baru").trim(),
          roomName: String(body.roomName || "Kamar Standar").trim(),
          tier: dataModule.TIER_LABELS[body.tier] ? body.tier : "standard_homestay",
          address: dest.region,
          lat: dest.lat + offsetKm * 0.007,
          lng: dest.lng + offsetKm * 0.0055,
          capacityPax: Math.max(1, Number(body.capacityPax) || 2),
          pricePerNight: Math.max(100000, Number(body.pricePerNight) || 450000),
          comfortScore: Math.max(5, Math.min(10, Number(body.comfortScore) || 8.0)),
          ratingAvg: Math.max(3.5, Math.min(5, Number(body.ratingAvg) || 4.6)),
          availableStock: Math.max(1, Number(body.availableStock) || 4),
          facilities: ["WiFi", "Sarapan", "Dekat Destinasi"],
          photo500: "assets/img/photo-f99550429-500.jpg",
          photo960: "assets/img/photo-f99550429-960.jpg",
          isActive: true,
        };
        dest.accommodations.push(newAcc);
        writeStore(store);
        return sendJson(res, 201, { accommodation: newAcc, destinations: store.destinations });
      })
      .catch((err) => sendJson(res, 400, { error: err.message }));
  }

  if (method === "POST" && urlPath.startsWith("/api/inventory/transport/")) {
    const destId = decodeURIComponent(urlPath.replace("/api/inventory/transport/", ""));
    return parseJsonBody(req)
      .then((body) => {
        const store = readStore();
        const dest = store.destinations.find((d) => d.id === destId);
        if (!dest) return sendJson(res, 404, { error: "Destinasi tidak ditemukan" });

        const offsetKm = Math.max(0.2, Math.min(10, Number(body.distanceOffsetKm) || 1.0));
        const vType = dataModule.VEHICLE_LABELS[body.vehicleType] ? body.vehicleType : "car";
        const rScheme = dataModule.SCHEME_LABELS[body.rentalScheme]
          ? body.rentalScheme
          : vType === "motorbike"
          ? "self_drive"
          : "with_driver";

        const newTrans = {
          id: `${destId}-trans-${Date.now()}`,
          vehicleType: vType,
          modelName: String(body.modelName || "Armada Mitra Baru").trim(),
          rentalScheme: rScheme,
          hubName: String(body.hubName || "Titik Jemput Lokal").trim(),
          lat: dest.lat - offsetKm * 0.0065,
          lng: dest.lng + offsetKm * 0.005,
          capacityPassengers: Math.max(1, Number(body.capacityPassengers) || 4),
          pricePerDay: Math.max(80000, Number(body.pricePerDay) || 420000),
          comfortScore: Math.max(5, Math.min(10, Number(body.comfortScore) || 8.0)),
          ratingAvg: Math.max(3.5, Math.min(5, Number(body.ratingAvg) || 4.65)),
          availableUnits: Math.max(1, Number(body.availableUnits) || 3),
          features: ["Jemput Langsung", "Kondisi Prima"],
          isActive: true,
        };
        dest.transports.push(newTrans);
        writeStore(store);
        return sendJson(res, 201, { transport: newTrans, destinations: store.destinations });
      })
      .catch((err) => sendJson(res, 400, { error: err.message }));
  }

  if (method === "POST" && urlPath === "/api/inventory/reset") {
    const store = readStore();
    store.destinations = structuredClone(dataModule.INITIAL_DESTINATIONS);
    writeStore(store);
    return sendJson(res, 200, { destinations: store.destinations });
  }

  return sendJson(res, 404, { error: "Endpoint API tidak ditemukan" });
}

function serveStatic(res, urlPath) {
  let cleanPath = decodeURIComponent(urlPath.split("?")[0]);
  if (cleanPath === "/") cleanPath = "/index.html";

  const safePath = path.normalize(cleanPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(ROOT_DIR, safePath);

  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end("Akses ditolak");
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Berkas tidak ditemukan");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": mime });
    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath.startsWith("/api/")) {
    return handleApi(req, res, urlPath);
  }
  return serveStatic(res, urlPath);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`NusantaraGo Sprint 6 server aktif di http://127.0.0.1:${PORT}/`);
});
