import 'package:material_ui/material_ui.dart';

import '../../../../domain/models/custom_trip_model.dart';
import '../../../core/app_theme.dart';
import '../view_models/custom_trip_view_model.dart';

class SpkMatrixSheet extends StatelessWidget {
  final CustomTripViewModel viewModel;

  const SpkMatrixSheet({super.key, required this.viewModel});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: viewModel,
      builder: (context, _) {
        final palette = NusantaraColors.of(context);
        final result = viewModel.rankingResult;
        final w = viewModel.customWeights;
        final norm = result.normalizedWeights;

        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.84,
          minChildSize: 0.5,
          maxChildSize: 0.94,
          builder: (context, scrollCtrl) {
            return SafeArea(
              top: false,
              child: ListView(
                controller: scrollCtrl,
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                children: [
                  Row(
                    children: [
                      const Expanded(
                        child: Text(
                          'Asisten SPK (SAW & TOPSIS)',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: palette.surfaceAlt,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          'Spearman ${result.spearmanRho.toStringAsFixed(2)}',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: palette.accent,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: SpkProfile.values.map((p) {
                      final active = p == viewModel.profile;
                      return ChoiceChip(
                        key: Key('sheet_prof_${p.name}'),
                        label: Text(p.label),
                        selected: active,
                        selectedColor: palette.accent,
                        labelStyle: TextStyle(
                          color: active ? Colors.white : palette.ink,
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                        ),
                        onSelected: (_) => viewModel.selectProfile(p),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 12),
                  _weightSlider(
                    palette: palette,
                    keyId: 'slider_w_biaya',
                    label: 'Total Biaya (Cost)',
                    pct: (norm.biaya * 100).round(),
                    value: w.biaya,
                    onChanged: (v) =>
                        viewModel.updateCustomWeights(w.copyWith(biaya: v)),
                  ),
                  _weightSlider(
                    palette: palette,
                    keyId: 'slider_w_jarak',
                    label: 'Jarak & Waktu Tempuh (Cost)',
                    pct: (norm.jarak * 100).round(),
                    value: w.jarak,
                    onChanged: (v) =>
                        viewModel.updateCustomWeights(w.copyWith(jarak: v)),
                  ),
                  _weightSlider(
                    palette: palette,
                    keyId: 'slider_w_nyaman',
                    label: 'Kenyamanan Menginap & Armada',
                    pct: (norm.kenyamanan * 100).round(),
                    value: w.kenyamanan,
                    onChanged: (v) => viewModel.updateCustomWeights(
                      w.copyWith(kenyamanan: v),
                    ),
                  ),
                  _weightSlider(
                    palette: palette,
                    keyId: 'slider_w_rating',
                    label: 'Rating Wisatawan',
                    pct: (norm.rating * 100).round(),
                    value: w.rating,
                    onChanged: (v) =>
                        viewModel.updateCustomWeights(w.copyWith(rating: v)),
                  ),
                  _weightSlider(
                    palette: palette,
                    keyId: 'slider_w_stok',
                    label: 'Stok & Efisiensi Kapasitas',
                    pct: (norm.ketersediaan * 100).round(),
                    value: w.ketersediaan,
                    onChanged: (v) => viewModel.updateCustomWeights(
                      w.copyWith(ketersediaan: v),
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Peringkat Kombinasi Saat Ini',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 8),
                  ...result.evaluations
                      .take(6)
                      .map(
                        (e) => Card(
                          margin: const EdgeInsets.only(bottom: 8),
                          child: Padding(
                            padding: const EdgeInsets.all(10),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '#${e.rank} ${e.accommodation.name} + ${e.transport.modelName}',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 13,
                                        ),
                                      ),
                                      Text(
                                        '${e.totalDistanceKm.toStringAsFixed(2)} km · ${e.estimatedTravelMinutes} mnt · ${formatRupiah(e.pricing.finalTotal)}',
                                        style: TextStyle(
                                          fontSize: 11,
                                          color: palette.muted,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    Text(
                                      'SAW ${e.sawScore.toStringAsFixed(3)}',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 12,
                                        color: palette.accent,
                                      ),
                                    ),
                                    Text(
                                      'TOP ${e.topsisScore.toStringAsFixed(3)}',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: palette.c5,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Widget _weightSlider({
    required NusantaraColors palette,
    required String keyId,
    required String label,
    required int pct,
    required double value,
    required ValueChanged<double> onChanged,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                label,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            Text(
              '$pct%',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: palette.accent,
              ),
            ),
          ],
        ),
        Slider(
          key: Key(keyId),
          value: value.clamp(0.05, 0.60),
          min: 0.05,
          max: 0.60,
          divisions: 11,
          onChanged: onChanged,
        ),
      ],
    );
  }
}
