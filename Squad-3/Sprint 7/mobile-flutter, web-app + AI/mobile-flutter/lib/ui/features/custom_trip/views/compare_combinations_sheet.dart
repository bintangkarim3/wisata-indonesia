import 'package:material_ui/material_ui.dart';

import '../../../../domain/models/custom_trip_model.dart';
import '../../../core/app_theme.dart';

class CompareCombinationsSheet extends StatelessWidget {
  final CombinationEvaluation first;
  final CombinationEvaluation second;
  final ValueChanged<CombinationEvaluation> onChoose;

  const CompareCombinationsSheet({
    super.key,
    required this.first,
    required this.second,
    required this.onChoose,
  });

  @override
  Widget build(BuildContext context) {
    final palette = NusantaraColors.of(context);
    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Perbandingan Top 2 Kombinasi',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 12),
            _compareRow(
              palette: palette,
              label: 'Kombinasi',
              valA:
                  '#1 ${first.accommodation.name}\n+ ${first.transport.modelName}',
              valB:
                  '#2 ${second.accommodation.name}\n+ ${second.transport.modelName}',
            ),
            _compareRow(
              palette: palette,
              label: 'Total Jarak Haversine',
              valA: '${first.totalDistanceKm.toStringAsFixed(2)} km',
              valB: '${second.totalDistanceKm.toStringAsFixed(2)} km',
            ),
            _compareRow(
              palette: palette,
              label: 'Estimasi Waktu',
              valA: '${first.estimatedTravelMinutes} mnt',
              valB: '${second.estimatedTravelMinutes} mnt',
            ),
            _compareRow(
              palette: palette,
              label: 'Total Biaya Paket',
              valA: formatRupiah(first.pricing.finalTotal),
              valB: formatRupiah(second.pricing.finalTotal),
            ),
            _compareRow(
              palette: palette,
              label: 'Hemat vs Pesan Terpisah',
              valA: formatRupiah(first.pricing.costSaved),
              valB: formatRupiah(second.pricing.costSaved),
            ),
            _compareRow(
              palette: palette,
              label: 'Skor SAW / TOPSIS',
              valA:
                  '${first.sawScore.toStringAsFixed(3)} / ${first.topsisScore.toStringAsFixed(3)}',
              valB:
                  '${second.sawScore.toStringAsFixed(3)} / ${second.topsisScore.toStringAsFixed(3)}',
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: FilledButton(
                    key: const Key('btn_pick_compare_first'),
                    style: FilledButton.styleFrom(
                      backgroundColor: palette.gold,
                      foregroundColor: palette.ink,
                      textStyle: const TextStyle(fontWeight: FontWeight.w700),
                      minimumSize: const Size(0, 44),
                    ),
                    onPressed: () => onChoose(first),
                    child: const Text('Pilih #1'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton(
                    key: const Key('btn_pick_compare_second'),
                    onPressed: () => onChoose(second),
                    child: const Text('Pilih #2'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _compareRow({
    required NusantaraColors palette,
    required String label,
    required String valA,
    required String valB,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: palette.bg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: palette.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: palette.muted,
            ),
          ),
          const SizedBox(height: 4),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  valA,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: palette.accent,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  valB,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: palette.ink,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
