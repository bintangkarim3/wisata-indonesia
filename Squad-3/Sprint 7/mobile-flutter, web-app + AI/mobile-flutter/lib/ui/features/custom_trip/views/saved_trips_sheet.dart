import 'package:material_ui/material_ui.dart';

import '../../../core/app_theme.dart';
import '../view_models/custom_trip_view_model.dart';

class SavedTripsSheet extends StatelessWidget {
  final CustomTripViewModel viewModel;

  const SavedTripsSheet({super.key, required this.viewModel});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: viewModel,
      builder: (context, _) {
        final palette = NusantaraColors.of(context);
        final trips = viewModel.savedTrips;
        final deleted = viewModel.lastDeletedTrip;

        return SafeArea(
          top: false,
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Paket Kustom Tersimpan',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    Text(
                      '${trips.length} rencana',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: palette.c5,
                      ),
                    ),
                  ],
                ),
                if (deleted != null) ...[
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: palette.amberBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: palette.gold),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Paket ${deleted.destinationName} dihapus.',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: palette.ink,
                            ),
                          ),
                        ),
                        TextButton(
                          key: const Key('btn_undo_delete_trip'),
                          onPressed: viewModel.restoreDeletedTrip,
                          child: const Text('Urungkan'),
                        ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                if (trips.isEmpty)
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: palette.bg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: palette.border),
                    ),
                    child: Text(
                      'Belum ada paket kustom disimpan. Tekan Simpan pada kombinasi rekomendasi.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: palette.muted),
                    ),
                  )
                else
                  ...trips.map(
                    (trip) => Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    trip.destinationName,
                                    style: const TextStyle(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                                IconButton(
                                  key: Key('btn_delete_saved_${trip.id}'),
                                  tooltip: 'Hapus',
                                  onPressed: () =>
                                      viewModel.deleteSavedTrip(trip.id),
                                  icon: const Icon(
                                    Icons.delete_outline,
                                    color: Color(0xFFC42B2B),
                                  ),
                                ),
                              ],
                            ),
                            Text(
                              '${trip.accommodation.name} (${trip.pricing.roomsNeeded} kmr) + ${trip.transport.modelName} (${trip.pricing.vehiclesNeeded} unit)',
                              style: TextStyle(
                                fontSize: 12,
                                color: palette.muted,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    '${trip.totalDistanceKm.toStringAsFixed(2)} km · ${trip.estimatedTravelMinutes} mnt (hemat ${trip.timeSavedMinutes} mnt)',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: palette.savings,
                                    ),
                                  ),
                                ),
                                Text(
                                  formatRupiah(trip.pricing.finalTotal),
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w800,
                                    color: palette.accent,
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
          ),
        );
      },
    );
  }
}
