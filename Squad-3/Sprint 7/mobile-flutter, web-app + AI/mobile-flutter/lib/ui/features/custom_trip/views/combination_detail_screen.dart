import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/app_theme.dart';
import '../view_models/custom_trip_view_model.dart';
import 'compare_combinations_sheet.dart';
import 'spk_matrix_sheet.dart';

class CombinationDetailScreen extends StatelessWidget {
  final CustomTripViewModel viewModel;
  final VoidCallback onOpenSaved;

  const CombinationDetailScreen({
    super.key,
    required this.viewModel,
    required this.onOpenSaved,
  });

  void _openSpkSheet(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => SpkMatrixSheet(viewModel: viewModel),
    );
  }

  void _openCompareSheet(BuildContext context) {
    final evals = viewModel.rankingResult.evaluations;
    if (evals.length < 2) return;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => CompareCombinationsSheet(
        first: evals[0],
        second: evals[1],
        onChoose: (picked) {
          viewModel.selectCombination(picked);
          Navigator.of(context).pop();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: viewModel,
      builder: (context, _) {
        final palette = NusantaraColors.of(context);
        final dest = viewModel.currentDestination;
        final acc = viewModel.selectedAccommodation;
        final trans = viewModel.selectedTransport;
        final pricing = viewModel.activePricing;
        final route = viewModel.activeRouteMetrics;
        final accDist = viewModel.distanceForAccommodation(acc);
        final transDist = viewModel.distanceForTransport(trans);
        final scaled14 = MediaQuery.textScalerOf(context).scale(14);
        final compactBottomBar = scaled14 >= 17.0;
        final primaryBtnStyle = FilledButton.styleFrom(
          backgroundColor: palette.gold,
          foregroundColor: palette.ink,
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
          minimumSize: const Size(0, 44),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(10),
          ),
        );

        return Scaffold(
          appBar: AppBar(
            backgroundColor: palette.accent,
            foregroundColor: Colors.white,
            title: Text(dest.name),
            actions: [
              IconButton(
                tooltip: 'Riwayat Paket Kustom',
                onPressed: () {
                  HapticFeedback.selectionClick();
                  onOpenSaved();
                },
                icon: Badge.count(
                  count: viewModel.savedTrips.length,
                  isLabelVisible: viewModel.savedTrips.isNotEmpty,
                  backgroundColor: palette.gold,
                  textColor: palette.ink,
                  child: const Icon(
                    Icons.receipt_long_outlined,
                    color: Colors.white,
                  ),
                ),
              ),
              const SizedBox(width: 4),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Image.asset(
                  dest.assetPath,
                  height: 170,
                  width: double.infinity,
                  fit: BoxFit.cover,
                ),
              ),
              const SizedBox(height: 14),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Rute Terdekat (Haversine WGS84)',
                        style: TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                          color: palette.ink,
                        ),
                      ),
                      const SizedBox(height: 8),
                      _routeRow(
                        palette,
                        'Penginapan',
                        '${acc.name} (${accDist.toStringAsFixed(2)} km)',
                      ),
                      const SizedBox(height: 4),
                      _routeRow(
                        palette,
                        'Titik Jemput',
                        '${trans.modelName} (${transDist.toStringAsFixed(2)} km)',
                      ),
                      const SizedBox(height: 6),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: palette.savingsBg,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Text(
                          'Estimasi ${route.estimatedTravelMinutes} mnt total · Hemat ${route.timeSavedMinutes} mnt perjalanan',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: palette.savings,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              if (compactBottomBar)
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    OutlinedButton.icon(
                      key: const Key('btn_detail_spk'),
                      onPressed: () => _openSpkSheet(context),
                      icon: const Icon(Icons.tune, size: 16),
                      label: const Text('Asisten SPK'),
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      key: const Key('btn_detail_compare'),
                      onPressed: viewModel.rankingResult.evaluations.length >= 2
                          ? () => _openCompareSheet(context)
                          : null,
                      icon: const Icon(Icons.compare_arrows, size: 16),
                      label: const Text('Bandingkan Top 2'),
                    ),
                  ],
                )
              else
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        key: const Key('btn_detail_spk'),
                        onPressed: () => _openSpkSheet(context),
                        icon: const Icon(Icons.tune, size: 16),
                        label: const Text('Asisten SPK'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        key: const Key('btn_detail_compare'),
                        onPressed:
                            viewModel.rankingResult.evaluations.length >= 2
                            ? () => _openCompareSheet(context)
                            : null,
                        icon: const Icon(Icons.compare_arrows, size: 16),
                        label: const Text('Bandingkan Top 2'),
                      ),
                    ),
                  ],
                ),
              const SizedBox(height: 16),
              Text(
                '1. Tukar Penginapan Terdekat',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: palette.ink,
                ),
              ),
              const SizedBox(height: 8),
              ...dest.accommodations.map((stay) {
                final dist = viewModel.distanceForAccommodation(stay);
                final selected = stay.id == acc.id;
                final roomsNeeded = (viewModel.pax / stay.capacityPax).ceil();
                final enough =
                    stay.isActive && stay.availableStock >= roomsNeeded;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: InkWell(
                    key: Key('pick_stay_${stay.id}'),
                    onTap: enough
                        ? () => viewModel.pickAccommodation(stay.id)
                        : null,
                    borderRadius: BorderRadius.circular(12),
                    child: Ink(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: selected ? palette.selectedBg : palette.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: selected
                              ? palette.selectedBorder
                              : palette.border,
                          width: selected ? 1.8 : 1,
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  stay.name,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 14,
                                  ),
                                ),
                                Text(
                                  '${stay.roomName} · ${dist.toStringAsFixed(2)} km · ${stay.availableStock} stok',
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: palette.muted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '${formatRupiah(stay.pricePerNight)}/mlm',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              color: palette.accent,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              }),
              const SizedBox(height: 12),
              Text(
                '2. Tukar Transportasi Terdekat',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: palette.ink,
                ),
              ),
              const SizedBox(height: 8),
              ...dest.transports.map((t) {
                final dist = viewModel.distanceForTransport(t);
                final selected = t.id == trans.id;
                final unitsNeeded = (viewModel.pax / t.capacityPassengers)
                    .ceil();
                final enough = t.isActive && t.availableUnits >= unitsNeeded;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: InkWell(
                    key: Key('pick_trans_${t.id}'),
                    onTap: enough ? () => viewModel.pickTransport(t.id) : null,
                    borderRadius: BorderRadius.circular(12),
                    child: Ink(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: selected ? palette.selectedBg : palette.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: selected
                              ? palette.selectedBorder
                              : palette.border,
                          width: selected ? 1.8 : 1,
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  t.modelName,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 14,
                                  ),
                                ),
                                Text(
                                  '${t.vehicleType.label} · ${t.hubName} · ${dist.toStringAsFixed(2)} km',
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: palette.muted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '${formatRupiah(t.pricePerDay)}/hr',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              color: palette.accent,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              }),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Rincian Biaya Paket Kustom',
                        style: TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                        ),
                      ),
                      const SizedBox(height: 8),
                      _priceRow(
                        palette,
                        'Tiket Destinasi (${pricing.pax} org)',
                        formatRupiah(pricing.ticketSubtotal),
                      ),
                      _priceRow(
                        palette,
                        'Penginapan (${pricing.nights} mlm x ${pricing.roomsNeeded} kmr)',
                        formatRupiah(pricing.accommodationSubtotal),
                      ),
                      _priceRow(
                        palette,
                        'Transportasi (${pricing.days} hr x ${pricing.vehiclesNeeded} unit)',
                        formatRupiah(pricing.transportSubtotal),
                      ),
                      _priceRow(
                        palette,
                        'Potongan Paket Kustom (5%)',
                        '- ${formatRupiah(pricing.comboDiscount)}',
                        highlight: true,
                      ),
                      if (pricing.groupDiscount > 0)
                        _priceRow(
                          palette,
                          'Diskon Rombongan (${(pricing.groupDiscountRate * 100).round()}%)',
                          '- ${formatRupiah(pricing.groupDiscount)}',
                          highlight: true,
                        ),
                      const Divider(height: 16),
                      _priceRow(
                        palette,
                        'Total Akhir',
                        formatRupiah(pricing.finalTotal),
                        bold: true,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          bottomNavigationBar: SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
              decoration: BoxDecoration(
                color: palette.surface,
                border: Border(top: BorderSide(color: palette.border)),
              ),
              child: compactBottomBar
                  ? Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          '${formatRupiah(pricing.finalTotal)} · Hemat ${formatRupiah(pricing.costSaved)}',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: palette.accent,
                          ),
                        ),
                        const SizedBox(height: 8),
                        FilledButton(
                          key: const Key('btn_save_custom_plan'),
                          style: primaryBtnStyle,
                          onPressed: pricing.stockSufficient
                              ? () => _saveAndNotify(context)
                              : null,
                          child: const Text('Simpan Paket Kustom'),
                        ),
                      ],
                    )
                  : Row(
                      children: [
                        Expanded(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                formatRupiah(pricing.finalTotal),
                                style: TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w800,
                                  color: palette.accent,
                                ),
                              ),
                              Text(
                                'Hemat ${formatRupiah(pricing.costSaved)} & ${route.timeSavedMinutes} mnt',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: palette.savings,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),
                        FilledButton(
                          key: const Key('btn_save_custom_plan'),
                          style: primaryBtnStyle,
                          onPressed: pricing.stockSufficient
                              ? () => _saveAndNotify(context)
                              : null,
                          child: const Text('Simpan Paket'),
                        ),
                      ],
                    ),
            ),
          ),
        );
      },
    );
  }

  void _saveAndNotify(BuildContext context) {
    final saved = viewModel.saveActivePlan();
    if (saved != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Paket ${saved.destinationName} (${saved.accommodation.name}) berhasil disimpan.',
          ),
        ),
      );
    }
  }

  Widget _routeRow(NusantaraColors palette, String label, String value) {
    return Row(
      children: [
        SizedBox(
          width: 92,
          child: Text(
            label,
            style: TextStyle(fontSize: 12, color: palette.muted),
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
          ),
        ),
      ],
    );
  }

  Widget _priceRow(
    NusantaraColors palette,
    String label,
    String value, {
    bool highlight = false,
    bool bold = false,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                fontSize: bold ? 14 : 12,
                fontWeight: bold ? FontWeight.w800 : FontWeight.w500,
                color: highlight ? palette.savings : palette.ink,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Text(
            value,
            style: TextStyle(
              fontSize: bold ? 16 : 13,
              fontWeight: bold ? FontWeight.w800 : FontWeight.w700,
              color: highlight
                  ? palette.savings
                  : bold
                  ? palette.accent
                  : palette.ink,
            ),
          ),
        ],
      ),
    );
  }
}
