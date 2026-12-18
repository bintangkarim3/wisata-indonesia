import 'dart:math' as math;

import '../models/custom_trip_model.dart';

class CustomTripRecommendationUseCase {
  static const double earthRadiusKm = 6371.0;

  double _roundTo(double val, int digits) {
    final factor = math.pow(10, digits).toDouble();
    return (val * factor).roundToDouble() / factor;
  }

  double haversineKm(double lat1, double lng1, double lat2, double lng2) {
    double toRad(double deg) => deg * math.pi / 180.0;
    final dLat = toRad(lat2 - lat1);
    final dLng = toRad(lng2 - lng1);
    final a =
        math.pow(math.sin(dLat / 2), 2) +
        math.cos(toRad(lat1)) *
            math.cos(toRad(lat2)) *
            math.pow(math.sin(dLng / 2), 2);
    final c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
    return _roundTo(earthRadiusKm * c, 2);
  }

  ({double totalDistanceKm, int estimatedTravelMinutes, int timeSavedMinutes})
  estimateTravelMinutes(
    double accDistKm,
    double transDistKm,
    TransportVehicleType vehicleType,
  ) {
    final speedKmh = switch (vehicleType) {
      TransportVehicleType.motorbike => 32.0,
      TransportVehicleType.car => 28.0,
      TransportVehicleType.jeep => 24.0,
    };
    final totalDist = accDistKm + transDistKm;
    final minutes = math.max(8, ((totalDist / speedKmh) * 60 + 6).round());
    const baselineMinutes = 45;
    final saved = math.max(0, baselineMinutes - minutes);
    return (
      totalDistanceKm: _roundTo(totalDist, 2),
      estimatedTravelMinutes: minutes,
      timeSavedMinutes: saved,
    );
  }

  SpkWeights normalizeWeights(SpkWeights weights) {
    final sum =
        math.max(0.0, weights.biaya) +
        math.max(0.0, weights.jarak) +
        math.max(0.0, weights.kenyamanan) +
        math.max(0.0, weights.rating) +
        math.max(0.0, weights.ketersediaan);
    if (sum <= 0) {
      return SpkProfile.seimbang.defaultWeights;
    }
    return SpkWeights(
      biaya: _roundTo(math.max(0.0, weights.biaya) / sum, 4),
      jarak: _roundTo(math.max(0.0, weights.jarak) / sum, 4),
      kenyamanan: _roundTo(math.max(0.0, weights.kenyamanan) / sum, 4),
      rating: _roundTo(math.max(0.0, weights.rating) / sum, 4),
      ketersediaan: _roundTo(math.max(0.0, weights.ketersediaan) / sum, 4),
    );
  }

  TripCombinationPricing calculatePricing({
    required DestinationItem destination,
    required NearbyAccommodation accommodation,
    required NearbyTransport transport,
    required int days,
    required int pax,
  }) {
    final safeDays = days.clamp(1, 14);
    final safePax = pax.clamp(1, 20);
    final nights = math.max(safeDays - 1, 1);

    final roomsNeeded = (safePax / math.max(1, accommodation.capacityPax))
        .ceil();
    final vehiclesNeeded = (safePax / math.max(1, transport.capacityPassengers))
        .ceil();

    final ticketSubtotal = destination.ticketPrice * safePax;
    final accommodationSubtotal =
        accommodation.pricePerNight * nights * roomsNeeded;
    final transportSubtotal = transport.pricePerDay * safeDays * vehiclesNeeded;

    final separateTotal =
        ticketSubtotal + accommodationSubtotal + transportSubtotal;
    final comboDiscount = ((accommodationSubtotal + transportSubtotal) * 0.05)
        .round();
    final groupDiscountRate = safePax >= 6
        ? 0.10
        : safePax >= 4
        ? 0.05
        : 0.0;
    final groupDiscount = ((separateTotal - comboDiscount) * groupDiscountRate)
        .round();
    final finalTotal = math.max(
      0,
      separateTotal - comboDiscount - groupDiscount,
    );
    final costSaved = separateTotal - finalTotal;

    final stockSufficient =
        accommodation.availableStock >= roomsNeeded &&
        transport.availableUnits >= vehiclesNeeded;

    return TripCombinationPricing(
      days: safeDays,
      nights: nights,
      pax: safePax,
      roomsNeeded: roomsNeeded,
      vehiclesNeeded: vehiclesNeeded,
      ticketSubtotal: ticketSubtotal,
      accommodationSubtotal: accommodationSubtotal,
      transportSubtotal: transportSubtotal,
      separateTotal: separateTotal,
      comboDiscount: comboDiscount,
      groupDiscountRate: groupDiscountRate,
      groupDiscount: groupDiscount,
      finalTotal: finalTotal,
      costSaved: costSaved,
      stockSufficient: stockSufficient,
    );
  }

  RankingResult rankCombinations({
    required DestinationItem destination,
    required int days,
    required int pax,
    double maxRadiusKm = 10.0,
    SpkProfile profile = SpkProfile.seimbang,
    SpkWeights? customWeights,
  }) {
    final weights = normalizeWeights(customWeights ?? profile.defaultWeights);
    final radiusLimit = math.max(0.5, maxRadiusKm);

    final activeStays = destination.accommodations
        .where((a) => a.isActive)
        .toList();
    final activeTrans = destination.transports
        .where((t) => t.isActive)
        .toList();

    final raw = <_RawCandidate>[];
    int filteredOutRadius = 0;
    int filteredOutStock = 0;

    for (final acc in activeStays) {
      final accDist = haversineKm(
        destination.lat,
        destination.lng,
        acc.lat,
        acc.lng,
      );
      for (final trans in activeTrans) {
        final transDist = haversineKm(
          destination.lat,
          destination.lng,
          trans.lat,
          trans.lng,
        );
        if (accDist > radiusLimit || transDist > radiusLimit) {
          filteredOutRadius++;
          continue;
        }
        final pricing = calculatePricing(
          destination: destination,
          accommodation: acc,
          transport: trans,
          days: days,
          pax: pax,
        );
        if (!pricing.stockSufficient) {
          filteredOutStock++;
          continue;
        }

        final route = estimateTravelMinutes(
          accDist,
          transDist,
          trans.vehicleType,
        );
        final combinedComfort = _roundTo(
          acc.comfortScore * 0.6 + trans.comfortScore * 0.4,
          2,
        );
        final combinedRating = _roundTo(
          acc.ratingAvg * 0.55 + trans.ratingAvg * 0.45,
          2,
        );

        final roomCapRatio = math.min(
          1.0,
          pricing.pax / (pricing.roomsNeeded * math.max(1, acc.capacityPax)),
        );
        final transCapRatio = math.min(
          1.0,
          pricing.pax /
              (pricing.vehiclesNeeded * math.max(1, trans.capacityPassengers)),
        );
        final stockHeadroom = math.min(
          1.0,
          (math.min(5, acc.availableStock - pricing.roomsNeeded + 1) +
                  math.min(
                    5,
                    trans.availableUnits - pricing.vehiclesNeeded + 1,
                  )) /
              10.0,
        );
        final availabilityScore = _roundTo(
          3.5 +
              ((roomCapRatio + transCapRatio) / 2) * 3.5 +
              stockHeadroom * 3.0,
          2,
        );

        raw.add(
          _RawCandidate(
            comboId: '${acc.id}__${trans.id}',
            accommodation: acc,
            transport: trans,
            accDistKm: accDist,
            transDistKm: transDist,
            totalDistKm: route.totalDistanceKm,
            travelMinutes: route.estimatedTravelMinutes,
            timeSavedMinutes: route.timeSavedMinutes,
            pricing: pricing,
            combinedComfort: combinedComfort,
            combinedRating: combinedRating,
            availabilityScore: availabilityScore,
          ),
        );
      }
    }

    if (raw.isEmpty) {
      return RankingResult(
        profile: profile,
        normalizedWeights: weights,
        spearmanRho: 1.0,
        totalEvaluated: 0,
        filteredOutByRadius: filteredOutRadius,
        filteredOutByStock: filteredOutStock,
        cheapestComboId: null,
        closestComboId: null,
        evaluations: const [],
      );
    }

    final criteriaList = [
      (
        isCost: true,
        weight: weights.biaya,
        read: (_RawCandidate r) => r.pricing.finalTotal.toDouble(),
      ),
      (
        isCost: true,
        weight: weights.jarak,
        read: (_RawCandidate r) => r.totalDistKm,
      ),
      (
        isCost: false,
        weight: weights.kenyamanan,
        read: (_RawCandidate r) => r.combinedComfort,
      ),
      (
        isCost: false,
        weight: weights.rating,
        read: (_RawCandidate r) => r.combinedRating,
      ),
      (
        isCost: false,
        weight: weights.ketersediaan,
        read: (_RawCandidate r) => r.availabilityScore,
      ),
    ];

    final mins = <double>[];
    final maxs = <double>[];
    final norms = <double>[];

    for (final c in criteriaList) {
      final vals = raw.map(c.read).toList();
      mins.add(vals.reduce(math.min));
      maxs.add(vals.reduce(math.max));
      final sqSum = vals.fold<double>(0, (acc, v) => acc + v * v);
      norms.add(sqSum == 0 ? 1.0 : math.sqrt(sqSum));
    }

    final vMatrix = List<List<double>>.generate(raw.length, (i) {
      return List<double>.generate(criteriaList.length, (j) {
        return (criteriaList[j].read(raw[i]) / norms[j]) *
            criteriaList[j].weight;
      });
    });

    final aPlus = List<double>.generate(criteriaList.length, (j) {
      final col = vMatrix.map((row) => row[j]);
      return criteriaList[j].isCost
          ? col.reduce(math.min)
          : col.reduce(math.max);
    });
    final aMinus = List<double>.generate(criteriaList.length, (j) {
      final col = vMatrix.map((row) => row[j]);
      return criteriaList[j].isCost
          ? col.reduce(math.max)
          : col.reduce(math.min);
    });

    final tempScored = <_TempScored>[];
    for (var i = 0; i < raw.length; i++) {
      final cand = raw[i];
      double sawScore = 0;
      double dPlusSq = 0;
      double dMinusSq = 0;

      for (var j = 0; j < criteriaList.length; j++) {
        final c = criteriaList[j];
        final val = c.read(cand);
        final minV = mins[j];
        final maxV = maxs[j];
        double rSaw = 1.0;
        if (maxV != minV) {
          rSaw = c.isCost
              ? (val > 0 ? minV / val : 1.0)
              : (maxV > 0 ? val / maxV : 1.0);
        }
        sawScore += c.weight * rSaw;
        dPlusSq += math.pow(vMatrix[i][j] - aPlus[j], 2);
        dMinusSq += math.pow(vMatrix[i][j] - aMinus[j], 2);
      }

      final dPlus = math.sqrt(dPlusSq);
      final dMinus = math.sqrt(dMinusSq);
      final topsisScore = (dPlus + dMinus) == 0
          ? 1.0
          : _roundTo(dMinus / (dPlus + dMinus), 4);

      tempScored.add(
        _TempScored(
          cand: cand,
          sawScore: _roundTo(sawScore, 4),
          topsisScore: topsisScore,
        ),
      );
    }

    tempScored.sort((a, b) {
      final cmp = b.sawScore.compareTo(a.sawScore);
      return cmp != 0 ? cmp : b.topsisScore.compareTo(a.topsisScore);
    });

    final topsisSorted = [...tempScored]
      ..sort((a, b) {
        final cmp = b.topsisScore.compareTo(a.topsisScore);
        return cmp != 0 ? cmp : b.sawScore.compareTo(a.sawScore);
      });
    final topsisRankMap = <String, int>{};
    for (var i = 0; i < topsisSorted.length; i++) {
      topsisRankMap[topsisSorted[i].cand.comboId] = i + 1;
    }

    final cheapest = [...tempScored]
      ..sort(
        (a, b) =>
            a.cand.pricing.finalTotal.compareTo(b.cand.pricing.finalTotal),
      );
    final closest = [...tempScored]
      ..sort((a, b) => a.cand.totalDistKm.compareTo(b.cand.totalDistKm));
    final cheapestId = cheapest.first.cand.comboId;
    final closestId = closest.first.cand.comboId;

    final evaluations = <CombinationEvaluation>[];
    for (var i = 0; i < tempScored.length; i++) {
      final row = tempScored[i];
      final rank = i + 1;
      String label = 'Alternatif Layak';
      if (rank == 1) {
        label = 'Rekomendasi Utama';
      } else if (row.cand.comboId == closestId) {
        label = 'Paling Dekat';
      } else if (row.cand.comboId == cheapestId) {
        label = 'Paling Hemat';
      }

      evaluations.add(
        CombinationEvaluation(
          comboId: row.cand.comboId,
          destinationId: destination.id,
          destinationName: destination.name,
          accommodation: row.cand.accommodation,
          transport: row.cand.transport,
          accommodationDistanceKm: row.cand.accDistKm,
          transportDistanceKm: row.cand.transDistKm,
          totalDistanceKm: row.cand.totalDistKm,
          estimatedTravelMinutes: row.cand.travelMinutes,
          timeSavedMinutes: row.cand.timeSavedMinutes,
          pricing: row.cand.pricing,
          combinedComfort: row.cand.combinedComfort,
          combinedRating: row.cand.combinedRating,
          availabilityScore: row.cand.availabilityScore,
          sawScore: row.sawScore,
          topsisScore: row.topsisScore,
          rank: rank,
          topsisRank: topsisRankMap[row.cand.comboId] ?? rank,
          recommendationLabel: label,
        ),
      );
    }

    double spearman = 1.0;
    final n = evaluations.length;
    if (n > 1) {
      double sumD2 = 0;
      for (final e in evaluations) {
        final d = e.rank - e.topsisRank;
        sumD2 += d * d;
      }
      spearman = _roundTo(1.0 - (6.0 * sumD2) / (n * (n * n - 1)), 4);
    }

    return RankingResult(
      profile: profile,
      normalizedWeights: weights,
      spearmanRho: spearman,
      totalEvaluated: evaluations.length,
      filteredOutByRadius: filteredOutRadius,
      filteredOutByStock: filteredOutStock,
      cheapestComboId: cheapestId,
      closestComboId: closestId,
      evaluations: evaluations,
    );
  }
}

class _RawCandidate {
  final String comboId;
  final NearbyAccommodation accommodation;
  final NearbyTransport transport;
  final double accDistKm;
  final double transDistKm;
  final double totalDistKm;
  final int travelMinutes;
  final int timeSavedMinutes;
  final TripCombinationPricing pricing;
  final double combinedComfort;
  final double combinedRating;
  final double availabilityScore;

  const _RawCandidate({
    required this.comboId,
    required this.accommodation,
    required this.transport,
    required this.accDistKm,
    required this.transDistKm,
    required this.totalDistKm,
    required this.travelMinutes,
    required this.timeSavedMinutes,
    required this.pricing,
    required this.combinedComfort,
    required this.combinedRating,
    required this.availabilityScore,
  });
}

class _TempScored {
  final _RawCandidate cand;
  final double sawScore;
  final double topsisScore;

  const _TempScored({
    required this.cand,
    required this.sawScore,
    required this.topsisScore,
  });
}
