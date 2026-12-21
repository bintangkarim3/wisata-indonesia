(function (root) {
  "use strict";

  const dataSource =
    typeof module !== "undefined" && module.exports
      ? require("./data.js")
      : root.NusantaraCustomData;

  const { SPK_PROFILES } = dataSource;

  const CRITERIA_META = [
    { key: "biaya", label: "Total Biaya", type: "cost" },
    { key: "jarak", label: "Jarak & Waktu", type: "cost" },
    { key: "kenyamanan", label: "Kenyamanan", type: "benefit" },
    { key: "rating", label: "Rating Wisatawan", type: "benefit" },
    { key: "ketersediaan", label: "Stok & Kapasitas", type: "benefit" },
  ];

  const EARTH_RADIUS_KM = 6371.0;

  function roundTo(val, digits) {
    const p = 10 ** digits;
    return Math.round(val * p) / p;
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(Number(lat2) - Number(lat1));
    const dLng = toRad(Number(lng2) - Number(lng1));
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(Number(lat1))) *
        Math.cos(toRad(Number(lat2))) *
        Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return roundTo(EARTH_RADIUS_KM * c, 2);
  }

  function estimateTravelMinutes(accDistKm, transDistKm, vehicleType) {
    const speedKmh =
      vehicleType === "motorbike" ? 32 : vehicleType === "car" ? 28 : 24;
    const totalDist = Number(accDistKm) + Number(transDistKm);
    const travelMinutes = Math.max(
      8,
      Math.round((totalDist / speedKmh) * 60 + 6)
    );
    // Pembanding rute tidak terintegrasi rata-rata 45 menit antar penginapan luar kota & titik temu
    const baselineMinutes = 45;
    const timeSavedMinutes = Math.max(0, baselineMinutes - travelMinutes);
    return {
      totalDistanceKm: roundTo(totalDist, 2),
      estimatedTravelMinutes: travelMinutes,
      timeSavedMinutes,
    };
  }

  function normalizeWeights(weights) {
    const base = weights || SPK_PROFILES.seimbang.weights;
    const keys = CRITERIA_META.map((c) => c.key);
    const sum = keys.reduce((acc, k) => acc + Math.max(0, Number(base[k] || 0)), 0);
    if (sum <= 0) {
      return { ...SPK_PROFILES.seimbang.weights };
    }
    const normalized = {};
    for (const k of keys) {
      normalized[k] = roundTo(Math.max(0, Number(base[k] || 0)) / sum, 4);
    }
    return normalized;
  }

  function calculateCustomTripPricing({ destination, accommodation, transport, days, pax }) {
    const safeDays = Math.max(1, Math.min(14, Number(days) || destination.defaultDays || 2));
    const safePax = Math.max(1, Math.min(20, Number(pax) || 2));
    const nights = Math.max(safeDays - 1, 1);

    const roomsNeeded = Math.ceil(safePax / Math.max(1, Number(accommodation.capacityPax) || 2));
    const vehiclesNeeded = Math.ceil(
      safePax / Math.max(1, Number(transport.capacityPassengers) || 2)
    );

    const ticketSubtotal = Math.round((Number(destination.ticketPrice) || 0) * safePax);
    const accommodationSubtotal = Math.round(
      (Number(accommodation.pricePerNight) || 0) * nights * roomsNeeded
    );
    const transportSubtotal = Math.round(
      (Number(transport.pricePerDay) || 0) * safeDays * vehiclesNeeded
    );

    const separateTotal = ticketSubtotal + accommodationSubtotal + transportSubtotal;
    // Potongan paket kustom 5% berlaku pada komponen menginap + transportasi saat dibundel bersama destinasi
    const comboDiscount = Math.round((accommodationSubtotal + transportSubtotal) * 0.05);
    const groupDiscountRate = safePax >= 6 ? 0.10 : safePax >= 4 ? 0.05 : 0;
    const groupDiscount = Math.round((separateTotal - comboDiscount) * groupDiscountRate);
    const finalTotal = Math.max(0, separateTotal - comboDiscount - groupDiscount);
    const costSaved = separateTotal - finalTotal;

    const stockSufficient =
      Number(accommodation.availableStock || 0) >= roomsNeeded &&
      Number(transport.availableUnits || 0) >= vehiclesNeeded;

    return {
      days: safeDays,
      nights,
      pax: safePax,
      roomsNeeded,
      vehiclesNeeded,
      ticketSubtotal,
      accommodationSubtotal,
      transportSubtotal,
      separateTotal,
      comboDiscount,
      groupDiscountRate,
      groupDiscount,
      finalTotal,
      costSaved,
      stockSufficient,
    };
  }

  function computeSpearman(sawList, topsisMap) {
    const n = sawList.length;
    if (n <= 1) return 1.0;
    let sumD2 = 0;
    for (let i = 0; i < n; i++) {
      const rankSaw = i + 1;
      const rankTopsis = topsisMap.get(sawList[i].comboId) || rankSaw;
      const d = rankSaw - rankTopsis;
      sumD2 += d * d;
    }
    return roundTo(1 - (6 * sumD2) / (n * (n * n - 1)), 4);
  }

  function rankCustomTripCombinations({
    destination,
    days,
    pax,
    maxRadiusKm = 10,
    maxBudget = 0,
    profileKey = "seimbang",
    customWeights = null,
  }) {
    const profile = SPK_PROFILES[profileKey] || SPK_PROFILES.seimbang;
    const weights = normalizeWeights(customWeights || profile.weights);
    const radiusLimit = Math.max(0.5, Number(maxRadiusKm) || 10);
    const budgetCap = Math.max(0, Number(maxBudget) || 0);

    const activeStays = (destination.accommodations || []).filter((a) => a.isActive !== false);
    const activeTransports = (destination.transports || []).filter((t) => t.isActive !== false);

    const rawCandidates = [];
    let filteredOutByRadius = 0;
    let filteredOutByStock = 0;

    for (const acc of activeStays) {
      const accDistKm = haversineKm(destination.lat, destination.lng, acc.lat, acc.lng);
      for (const trans of activeTransports) {
        const transDistKm = haversineKm(destination.lat, destination.lng, trans.lat, trans.lng);
        if (accDistKm > radiusLimit || transDistKm > radiusLimit) {
          filteredOutByRadius++;
          continue;
        }

        const pricing = calculateCustomTripPricing({
          destination,
          accommodation: acc,
          transport: trans,
          days,
          pax,
        });

        if (!pricing.stockSufficient) {
          filteredOutByStock++;
          continue;
        }

        const route = estimateTravelMinutes(accDistKm, transDistKm, trans.vehicleType);
        const combinedComfort = roundTo(
          Number(acc.comfortScore) * 0.6 + Number(trans.comfortScore) * 0.4,
          2
        );
        const combinedRating = roundTo(
          Number(acc.ratingAvg) * 0.55 + Number(trans.ratingAvg) * 0.45,
          2
        );

        const roomCapRatio = Math.min(
          1,
          pricing.pax / (pricing.roomsNeeded * Math.max(1, Number(acc.capacityPax) || 1))
        );
        const transCapRatio = Math.min(
          1,
          pricing.pax /
            (pricing.vehiclesNeeded * Math.max(1, Number(trans.capacityPassengers) || 1))
        );
        const stockHeadroom = Math.min(
          1,
          (Math.min(5, acc.availableStock - pricing.roomsNeeded + 1) +
            Math.min(5, trans.availableUnits - pricing.vehiclesNeeded + 1)) /
            10
        );
        const availabilityScore = roundTo(
          3.5 + ((roomCapRatio + transCapRatio) / 2) * 3.5 + stockHeadroom * 3.0,
          2
        );

        rawCandidates.push({
          comboId: `${acc.id}__${trans.id}`,
          destinationId: destination.id,
          destinationName: destination.name,
          accommodation: acc,
          transport: trans,
          accommodationDistanceKm: accDistKm,
          transportDistanceKm: transDistKm,
          totalDistanceKm: route.totalDistanceKm,
          estimatedTravelMinutes: route.estimatedTravelMinutes,
          timeSavedMinutes: route.timeSavedMinutes,
          pricing,
          withinBudget: budgetCap <= 0 || pricing.finalTotal <= budgetCap,
          criteria: {
            biaya: pricing.finalTotal,
            jarak: route.totalDistanceKm,
            kenyamanan: combinedComfort,
            rating: combinedRating,
            ketersediaan: availabilityScore,
          },
        });
      }
    }

    if (rawCandidates.length === 0) {
      return {
        profileKey: profile.key,
        profileLabel: profile.label,
        weights,
        spearmanRho: 1.0,
        totalEvaluated: 0,
        filteredOutByRadius,
        filteredOutByStock,
        overBudgetCount: 0,
        cheapestComboId: null,
        closestComboId: null,
        evaluations: [],
      };
    }

    const keys = CRITERIA_META.map((c) => c.key);
    const extrema = {};
    const norms = {};
    for (const c of CRITERIA_META) {
      const vals = rawCandidates.map((item) => item.criteria[c.key]);
      extrema[c.key] = {
        min: Math.min(...vals),
        max: Math.max(...vals),
      };
      const sqSum = vals.reduce((acc, v) => acc + v * v, 0);
      norms[c.key] = Math.sqrt(sqSum) || 1;
    }

    // Hitung SAW + TOPSIS matriks ternormalisasi terbobot
    const topsisWeighted = rawCandidates.map((item) => {
      let sawScore = 0;
      const normalizedSaw = {};
      const vTopsis = {};

      for (const c of CRITERIA_META) {
        const val = item.criteria[c.key];
        const { min, max } = extrema[c.key];
        let rSaw = 1;
        if (max === min) {
          rSaw = 1;
        } else if (c.type === "cost") {
          rSaw = val > 0 ? min / val : 1;
        } else {
          rSaw = max > 0 ? val / max : 1;
        }
        normalizedSaw[c.key] = roundTo(rSaw, 4);
        sawScore += weights[c.key] * rSaw;
        vTopsis[c.key] = (val / norms[c.key]) * weights[c.key];
      }

      return {
        item,
        sawScore: roundTo(sawScore, 4),
        normalizedSaw,
        vTopsis,
      };
    });

    const aPlus = {};
    const aMinus = {};
    for (const c of CRITERIA_META) {
      const col = topsisWeighted.map((row) => row.vTopsis[c.key]);
      if (c.type === "cost") {
        aPlus[c.key] = Math.min(...col);
        aMinus[c.key] = Math.max(...col);
      } else {
        aPlus[c.key] = Math.max(...col);
        aMinus[c.key] = Math.min(...col);
      }
    }

    const scored = topsisWeighted.map((row) => {
      let dPlusSq = 0;
      let dMinusSq = 0;
      for (const k of keys) {
        dPlusSq += (row.vTopsis[k] - aPlus[k]) ** 2;
        dMinusSq += (row.vTopsis[k] - aMinus[k]) ** 2;
      }
      const dPlus = Math.sqrt(dPlusSq);
      const dMinus = Math.sqrt(dMinusSq);
      const topsisScore =
        dPlus + dMinus === 0 ? 1.0 : roundTo(dMinus / (dPlus + dMinus), 4);

      return {
        ...row.item,
        sawScore: row.sawScore,
        topsisScore,
        normalizedSaw: row.normalizedSaw,
      };
    });

    // Jika anggaran ditentukan dan ada kandidat masuk anggaran, utamakan kandidat masuk anggaran dulu
    const budgetMatched = scored.filter((s) => s.withinBudget);
    const overBudgetCount = scored.length - budgetMatched.length;

    scored.sort((a, b) => {
      if (budgetCap > 0 && a.withinBudget !== b.withinBudget) {
        return a.withinBudget ? -1 : 1;
      }
      if (b.sawScore !== a.sawScore) return b.sawScore - a.sawScore;
      return b.topsisScore - a.topsisScore;
    });

    const topsisSorted = [...scored].sort((a, b) => {
      if (b.topsisScore !== a.topsisScore) return b.topsisScore - a.topsisScore;
      return b.sawScore - a.sawScore;
    });
    const topsisRankMap = new Map();
    topsisSorted.forEach((entry, idx) => {
      topsisRankMap.set(entry.comboId, idx + 1);
    });

    const cheapest = [...scored].sort((a, b) => a.pricing.finalTotal - b.pricing.finalTotal)[0];
    const closest = [...scored].sort((a, b) => a.totalDistanceKm - b.totalDistanceKm)[0];

    const evaluations = scored.map((entry, idx) => {
      const rank = idx + 1;
      let recommendationLabel = "Alternatif Layak";
      if (rank === 1) {
        recommendationLabel = "Rekomendasi Utama";
      } else if (entry.comboId === closest.comboId) {
        recommendationLabel = "Paling Dekat";
      } else if (entry.comboId === cheapest.comboId) {
        recommendationLabel = "Paling Hemat";
      }

      const contribution = CRITERIA_META.map((c) => ({
        key: c.key,
        label: c.label,
        value: roundTo(weights[c.key] * entry.normalizedSaw[c.key], 4),
      }));

      return {
        ...entry,
        rank,
        topsisRank: topsisRankMap.get(entry.comboId) || rank,
        recommendationLabel,
        contribution,
      };
    });

    return {
      profileKey: profile.key,
      profileLabel: profile.label,
      weights,
      spearmanRho: computeSpearman(evaluations, topsisRankMap),
      totalEvaluated: evaluations.length,
      filteredOutByRadius,
      filteredOutByStock,
      overBudgetCount,
      cheapestComboId: cheapest.comboId,
      closestComboId: closest.comboId,
      evaluations,
    };
  }

  const api = {
    CRITERIA_META,
    haversineKm,
    estimateTravelMinutes,
    normalizeWeights,
    calculateCustomTripPricing,
    rankCustomTripCombinations,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.NusantaraCustomEngine = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
