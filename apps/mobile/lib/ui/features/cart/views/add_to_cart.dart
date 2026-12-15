import 'package:material_ui/material_ui.dart';

import '../../../../domain/models/cart_item.dart';
import '../view_models/cart_controller.dart';

/// Minta tanggal, tambahkan ke keranjang, lalu tampilkan hasilnya di SnackBar
/// (pesan error dari controller kalau ditolak).
Future<void> pickDateAndAdd(
  BuildContext context,
  CartController cart,
  CartItem Function(DateTime date) build,
) async {
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final date = await showDatePicker(
    context: context,
    initialDate: today,
    firstDate: today,
    lastDate: today.add(const Duration(days: 365)),
    helpText: 'Pilih tanggal',
  );
  if (date == null || !context.mounted) return;

  final item = build(date);
  final error = await cart.add(item);
  if (!context.mounted) return;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(content: Text(error ?? '${item.name} masuk keranjang')),
    );
}

/// Untuk penginapan (rentang tanggal) dan kendaraan (tanggal + durasi).
/// Tiket destinasi tetap memakai [pickDateAndAdd].
Future<void> pickScheduleAndAdd(
  BuildContext context,
  CartController cart,
  PriceUnit unit,
  CartItem Function(DateTime start, DateTime? end, int? duration) build,
) async {
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final last = today.add(const Duration(days: 365));
  DateTime start;
  DateTime? end;
  int? duration;

  if (unit == PriceUnit.perNight) {
    final range = await showDateRangePicker(
      context: context,
      firstDate: today,
      lastDate: last,
      helpText: 'Pilih tanggal masuk dan keluar',
    );
    if (range == null || !context.mounted) return;
    start = range.start;
    end = range.end;
  } else {
    final date = await showDatePicker(
      context: context,
      initialDate: today,
      firstDate: today,
      lastDate: last,
      helpText: 'Pilih tanggal',
    );
    if (date == null || !context.mounted) return;
    start = date;
    if (unit == PriceUnit.perDay || unit == PriceUnit.perHour) {
      duration = await askDuration(context, unit);
      if (duration == null || !context.mounted) return;
    }
  }

  final item = build(start, end, duration);
  final error = await cart.add(item);
  if (!context.mounted) return;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(content: Text(error ?? '${item.name} masuk keranjang')),
    );
}

/// Kotak pilih lama sewa (hari atau jam). Mengembalikan `null` kalau dibatalkan.
Future<int?> askDuration(
  BuildContext context,
  PriceUnit unit, {
  int initial = 1,
  String confirmLabel = 'Tambah',
}) {
  final label = unit == PriceUnit.perDay ? 'hari' : 'jam';
  var value = initial;
  return showDialog<int>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => AlertDialog(
        title: Text('Lama sewa ($label)'),
        content: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            IconButton(
              icon: const Icon(Icons.remove_circle_outline),
              onPressed: value > 1 ? () => setState(() => value--) : null,
            ),
            Text('$value $label'),
            IconButton(
              icon: const Icon(Icons.add_circle_outline),
              onPressed: () => setState(() => value++),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, value),
            child: Text(confirmLabel),
          ),
        ],
      ),
    ),
  );
}
