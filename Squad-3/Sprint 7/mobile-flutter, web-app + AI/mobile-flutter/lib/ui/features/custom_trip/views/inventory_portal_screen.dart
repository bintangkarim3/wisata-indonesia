import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../domain/models/custom_trip_model.dart';
import '../../../core/app_theme.dart';
import '../view_models/custom_trip_view_model.dart';

class InventoryPortalScreen extends StatefulWidget {
  final CustomTripViewModel viewModel;

  const InventoryPortalScreen({super.key, required this.viewModel});

  @override
  State<InventoryPortalScreen> createState() => _InventoryPortalScreenState();
}

class _InventoryPortalScreenState extends State<InventoryPortalScreen> {
  String _selectedType = 'accommodation';

  void _openEditPriceSheet({
    required BuildContext context,
    required NusantaraColors palette,
    required String title,
    required int initialPrice,
    required ValueChanged<int> onSave,
  }) {
    final controller = TextEditingController(text: initialPrice.toString());
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetCtx) {
        return SafeArea(
          top: false,
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
              16,
              16,
              16,
              MediaQuery.viewInsetsOf(sheetCtx).bottom + 20,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Ubah Tarif: $title',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: controller,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Tarif Baru (Rp)',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: palette.gold,
                    foregroundColor: palette.ink,
                  ),
                  onPressed: () {
                    final parsed = int.tryParse(controller.text.trim());
                    if (parsed != null && parsed >= 50000) {
                      onSave(parsed);
                    }
                    Navigator.of(sheetCtx).pop();
                  },
                  child: const Text('Simpan Tarif'),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _openAddItemSheet(BuildContext context, NusantaraColors palette) {
    final dest = widget.viewModel.currentDestination;
    final nameCtrl = TextEditingController();
    final subCtrl = TextEditingController(
      text: _selectedType == 'accommodation'
          ? 'Kamar Mitra'
          : 'Titik Jemput Mitra',
    );
    final priceCtrl = TextEditingController(text: '460000');

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetCtx) {
        return SafeArea(
          top: false,
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
              16,
              16,
              16,
              MediaQuery.viewInsetsOf(sheetCtx).bottom + 20,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  _selectedType == 'accommodation'
                      ? 'Tambah Penginapan di ${dest.name}'
                      : 'Tambah Armada di ${dest.name}',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  key: const Key('input_add_name'),
                  controller: nameCtrl,
                  decoration: InputDecoration(
                    labelText: _selectedType == 'accommodation'
                        ? 'Nama Homestay / Villa'
                        : 'Model Armada',
                    border: const OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: subCtrl,
                  decoration: InputDecoration(
                    labelText: _selectedType == 'accommodation'
                        ? 'Nama Tipe Kamar'
                        : 'Nama Titik Jemput',
                    border: const OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: priceCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Tarif (Rp)',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  key: const Key('btn_submit_add_item'),
                  style: FilledButton.styleFrom(
                    backgroundColor: palette.gold,
                    foregroundColor: palette.ink,
                  ),
                  onPressed: () {
                    final name = nameCtrl.text.trim();
                    if (name.isEmpty) return;
                    final price = int.tryParse(priceCtrl.text.trim()) ?? 460000;
                    if (_selectedType == 'accommodation') {
                      widget.viewModel.addNewAccommodation(
                        destId: dest.id,
                        name: name,
                        roomName: subCtrl.text.trim(),
                        tier: AccommodationTier.deluxeHomestay,
                        capacityPax: 2,
                        pricePerNight: price,
                        distanceOffsetKm: 1.1,
                      );
                    } else {
                      widget.viewModel.addNewTransport(
                        destId: dest.id,
                        modelName: name,
                        vehicleType: TransportVehicleType.car,
                        hubName: subCtrl.text.trim(),
                        capacityPassengers: 6,
                        pricePerDay: price,
                        distanceOffsetKm: 0.9,
                      );
                    }
                    Navigator.of(sheetCtx).pop();
                  },
                  child: const Text('Tambahkan ke Katalog'),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.viewModel,
      builder: (context, _) {
        final vm = widget.viewModel;
        final palette = NusantaraColors.of(context);
        final dest = vm.currentDestination;
        final activeStays = dest.accommodations.where((a) => a.isActive).length;
        final activeTrans = dest.transports.where((t) => t.isActive).length;

        return Scaffold(
          appBar: AppBar(
            backgroundColor: palette.accent,
            foregroundColor: Colors.white,
            titleSpacing: 16,
            title: const Text(
              'Portal Inventori',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: Colors.white,
              ),
            ),
            actions: [
              TextButton(
                key: const Key('btn_reset_inventory'),
                style: TextButton.styleFrom(
                  foregroundColor: palette.gold,
                  minimumSize: const Size(0, 48),
                ),
                onPressed: () {
                  HapticFeedback.lightImpact();
                  vm.resetInventory();
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'Data penginapan dan armada dikembalikan ke awal.',
                      ),
                    ),
                  );
                },
                child: const Text(
                  'Reset Data',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          floatingActionButton: FloatingActionButton.extended(
            key: const Key('fab_add_inventory'),
            backgroundColor: palette.gold,
            foregroundColor: palette.ink,
            onPressed: () {
              HapticFeedback.selectionClick();
              _openAddItemSheet(context, palette);
            },
            icon: const Icon(Icons.add),
            label: Text(
              _selectedType == 'accommodation'
                  ? 'Tambah Opsi'
                  : 'Tambah Armada',
              style: const TextStyle(fontWeight: FontWeight.w800),
            ),
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 108),
            children: [
              DropdownButtonFormField<String>(
                initialValue: dest.id,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: 'Pilih Destinasi',
                  border: const OutlineInputBorder(),
                  filled: true,
                  fillColor: palette.surface,
                ),
                items: vm.destinations
                    .map(
                      (d) => DropdownMenuItem<String>(
                        value: d.id,
                        child: Text(d.name, overflow: TextOverflow.ellipsis),
                      ),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) {
                    HapticFeedback.selectionClick();
                    vm.selectDestination(v);
                  }
                },
              ),
              const SizedBox(height: 12),
              IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: _kpiTile(
                        palette: palette,
                        label: 'Penginapan Aktif',
                        value: '$activeStays / ${dest.accommodations.length}',
                        subtitle: 'Di ${dest.name}',
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _kpiTile(
                        palette: palette,
                        label: 'Armada Aktif',
                        value: '$activeTrans / ${dest.transports.length}',
                        subtitle: 'Unit siap jemput',
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: _kpiTile(
                        palette: palette,
                        label: 'Destinasi Fokus',
                        value: dest.name,
                        subtitle: dest.region,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _kpiTile(
                        palette: palette,
                        label: 'Paket Tersimpan',
                        value: '${vm.savedTrips.length} rencana',
                        subtitle: 'Riwayat kustom',
                        highlight: true,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(
                      value: 'accommodation',
                      label: Text('Penginapan'),
                    ),
                    ButtonSegment(
                      value: 'transport',
                      label: Text('Transportasi'),
                    ),
                  ],
                  selected: {_selectedType},
                  onSelectionChanged: (s) {
                    setState(() => _selectedType = s.first);
                  },
                ),
              ),
              const SizedBox(height: 12),
              if (_selectedType == 'accommodation')
                ...dest.accommodations.map((stay) {
                  final dist = vm.distanceForAccommodation(stay);
                  return Card(
                    margin: const EdgeInsets.only(bottom: 10),
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      stay.name,
                                      style: TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 14,
                                        color: palette.ink,
                                      ),
                                    ),
                                    Text(
                                      '${stay.roomName} · ${dist.toStringAsFixed(2)} km · ${formatRupiah(stay.pricePerNight)}/mlm',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: palette.muted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Switch(
                                value: stay.isActive,
                                onChanged: (val) =>
                                    vm.updateAccommodationInventory(
                                      destId: dest.id,
                                      accId: stay.id,
                                      isActive: val,
                                    ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            alignment: WrapAlignment.spaceBetween,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              OutlinedButton(
                                onPressed: () => _openEditPriceSheet(
                                  context: context,
                                  palette: palette,
                                  title: stay.name,
                                  initialPrice: stay.pricePerNight,
                                  onSave: (p) =>
                                      vm.updateAccommodationInventory(
                                        destId: dest.id,
                                        accId: stay.id,
                                        pricePerNight: p,
                                      ),
                                ),
                                child: const Text('Ubah Tarif'),
                              ),
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  IconButton(
                                    key: Key('btn_acc_minus_${stay.id}'),
                                    onPressed: () =>
                                        vm.updateAccommodationInventory(
                                          destId: dest.id,
                                          accId: stay.id,
                                          stockDelta: -1,
                                        ),
                                    icon: const Icon(
                                      Icons.remove_circle_outline,
                                    ),
                                  ),
                                  Text(
                                    '${stay.availableStock} kmr',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  IconButton(
                                    key: Key('btn_acc_plus_${stay.id}'),
                                    onPressed: () =>
                                        vm.updateAccommodationInventory(
                                          destId: dest.id,
                                          accId: stay.id,
                                          stockDelta: 1,
                                        ),
                                    icon: const Icon(Icons.add_circle_outline),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                })
              else
                ...dest.transports.map((t) {
                  final dist = vm.distanceForTransport(t);
                  return Card(
                    margin: const EdgeInsets.only(bottom: 10),
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      t.modelName,
                                      style: TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 14,
                                        color: palette.ink,
                                      ),
                                    ),
                                    Text(
                                      '${t.vehicleType.label} · ${dist.toStringAsFixed(2)} km · ${formatRupiah(t.pricePerDay)}/hr',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: palette.muted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Switch(
                                value: t.isActive,
                                onChanged: (val) => vm.updateTransportInventory(
                                  destId: dest.id,
                                  transId: t.id,
                                  isActive: val,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            alignment: WrapAlignment.spaceBetween,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              OutlinedButton(
                                onPressed: () => _openEditPriceSheet(
                                  context: context,
                                  palette: palette,
                                  title: t.modelName,
                                  initialPrice: t.pricePerDay,
                                  onSave: (p) => vm.updateTransportInventory(
                                    destId: dest.id,
                                    transId: t.id,
                                    pricePerDay: p,
                                  ),
                                ),
                                child: const Text('Ubah Tarif'),
                              ),
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  IconButton(
                                    key: Key('btn_trans_minus_${t.id}'),
                                    onPressed: () =>
                                        vm.updateTransportInventory(
                                          destId: dest.id,
                                          transId: t.id,
                                          unitDelta: -1,
                                        ),
                                    icon: const Icon(
                                      Icons.remove_circle_outline,
                                    ),
                                  ),
                                  Text(
                                    '${t.availableUnits} unit',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  IconButton(
                                    key: Key('btn_trans_plus_${t.id}'),
                                    onPressed: () =>
                                        vm.updateTransportInventory(
                                          destId: dest.id,
                                          transId: t.id,
                                          unitDelta: 1,
                                        ),
                                    icon: const Icon(Icons.add_circle_outline),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }),
            ],
          ),
        );
      },
    );
  }

  Widget _kpiTile({
    required NusantaraColors palette,
    required String label,
    required String value,
    required String subtitle,
    bool highlight = false,
  }) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: highlight ? palette.navy : palette.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: highlight ? palette.navy : palette.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: highlight ? const Color(0xFFC2D4CC) : palette.muted,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: highlight ? Colors.white : palette.accent,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 11,
              color: highlight ? const Color(0xFFC2D4CC) : palette.muted,
            ),
          ),
        ],
      ),
    );
  }
}
