import 'package:material_ui/material_ui.dart';

import '../../../../data/repositories/trip_api.dart';
import '../../../../domain/models/cart_item.dart';
import '../../../core/format.dart';
import '../view_models/cart_controller.dart';
import 'add_to_cart.dart';
import 'checkout_screen.dart';
import 'price_line.dart';

/// Hanya untuk demo: true membuka date picker ke belakang supaya aturan
/// "tanggal tidak boleh lewat" bisa ditunjukkan (skrip demo langkah 10).
/// Ubah ke false untuk rilis.
const demoAllowPastDates = true;

String _groupLabel(CartItemType t) => switch (t) {
  CartItemType.destination => 'Destinasi',
  CartItemType.accommodation => 'Penginapan',
  CartItemType.transport => 'Transportasi',
};

class CartScreen extends StatelessWidget {
  const CartScreen({super.key, required this.api, required this.cart});

  final TripApi api;
  final CartController cart;

  /// Pesan peringatan dari validasi controller (kapasitas, tanggal lewat).
  void _showError(BuildContext context, String? error) {
    if (error == null) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(error)));
  }

  Future<void> _changeQty(
    BuildContext context,
    CartItem item,
    int delta,
  ) async {
    final error = await cart.updateQuantity(item.key, item.quantity + delta);
    if (!context.mounted) return;
    _showError(context, error);
  }

  Future<void> _changeDate(BuildContext context, CartItem item) async {
    final n = DateTime.now();
    final today = DateTime(n.year, n.month, n.day);
    final firstDate = demoAllowPastDates
        ? today.subtract(const Duration(days: 365))
        : today;
    final lastDate = today.add(const Duration(days: 365));

    // initialDate harus berada di antara firstDate dan lastDate, kalau tidak
    // date picker error (misalnya item tersimpan bertanggal sudah lewat).
    var initial = item.date ?? today;
    if (initial.isBefore(firstDate)) initial = firstDate;
    if (initial.isAfter(lastDate)) initial = lastDate;

    final date = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: firstDate,
      lastDate: lastDate,
    );
    if (date == null) return;
    final error = await cart.updateDate(item.key, date);
    if (!context.mounted) return;
    _showError(context, error);
  }

  /// Ubah tanggal masuk dan keluar penginapan.
  Future<void> _changeRange(BuildContext context, CartItem item) async {
    final n = DateTime.now();
    final today = DateTime(n.year, n.month, n.day);
    final firstDate = demoAllowPastDates
        ? today.subtract(const Duration(days: 365))
        : today;
    final lastDate = today.add(const Duration(days: 365));

    // Rentang awal harus berada di antara firstDate dan lastDate, kalau tidak
    // date picker error (misalnya item tersimpan bertanggal sudah lewat).
    var start = item.startDate ?? today;
    var end = item.endDate ?? start.add(const Duration(days: 1));
    if (start.isBefore(firstDate)) start = firstDate;
    if (start.isAfter(lastDate)) start = lastDate;
    if (end.isBefore(start)) end = start;
    if (end.isAfter(lastDate)) end = lastDate;

    final range = await showDateRangePicker(
      context: context,
      firstDate: firstDate,
      lastDate: lastDate,
      initialDateRange: DateTimeRange(start: start, end: end),
      helpText: 'Pilih tanggal masuk dan keluar',
    );
    if (range == null || !context.mounted) return;
    final error = await cart.updateDates(
      item.key,
      startDate: range.start,
      endDate: range.end,
    );
    if (!context.mounted) return;
    _showError(context, error);
  }

  /// Ubah lama sewa kendaraan (hari atau jam).
  Future<void> _changeDuration(BuildContext context, CartItem item) async {
    final d = await askDuration(
      context,
      item.priceUnit,
      initial: item.duration ?? 1,
      confirmLabel: 'Simpan',
    );
    if (d == null || !context.mounted) return;
    final error = await cart.updateDates(item.key, duration: d);
    if (!context.mounted) return;
    _showError(context, error);
  }

  /// Tombol ubah tanggal, sesuai jenis item: rentang tanggal untuk penginapan,
  /// tanggal dan lama sewa untuk kendaraan per hari atau per jam.
  Widget _scheduleRow(BuildContext context, CartItem item) {
    final style = TextButton.styleFrom(
      padding: const EdgeInsets.only(right: 12),
      minimumSize: const Size(0, 32),
    );
    final isRange = item.priceUnit == PriceUnit.perNight;
    final hasDuration =
        item.priceUnit == PriceUnit.perDay ||
        item.priceUnit == PriceUnit.perHour;
    final unitLabel = item.priceUnit == PriceUnit.perDay ? 'hari' : 'jam';
    return Wrap(
      children: [
        TextButton.icon(
          style: style,
          icon: const Icon(Icons.event, size: 18),
          label: Text(
            item.startDate == null
                ? 'Pilih tanggal'
                : isRange
                ? scheduleLine(item)
                : dateLabel(item.startDate!),
          ),
          onPressed: () => isRange
              ? _changeRange(context, item)
              : _changeDate(context, item),
        ),
        if (hasDuration)
          TextButton.icon(
            style: style,
            icon: const Icon(Icons.timer_outlined, size: 18),
            label: Text('Lama sewa: ${item.duration ?? 1} $unitLabel'),
            onPressed: () => _changeDuration(context, item),
          ),
      ],
    );
  }

  Widget _tile(BuildContext context, CartItem item) {
    return Column(
      children: [
        ListTile(
          title: Text(item.name),
          subtitle: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(priceLine(cart, item)),
              _scheduleRow(context, item),
            ],
          ),
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton(
                tooltip: 'Kurangi',
                icon: const Icon(Icons.remove_circle_outline),
                onPressed: () => _changeQty(context, item, -1),
              ),
              Text('${item.quantity}'),
              IconButton(
                tooltip: 'Tambah',
                icon: const Icon(Icons.add_circle_outline),
                onPressed: () => _changeQty(context, item, 1),
              ),
              IconButton(
                tooltip: 'Hapus',
                icon: const Icon(Icons.delete_outline),
                onPressed: () => cart.remove(item.key),
              ),
            ],
          ),
        ),
        const Divider(height: 1),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: cart,
      builder: (context, _) {
        if (cart.isEmpty) {
          return const Center(child: Text('Keranjang masih kosong'));
        }

        // Item dikelompokkan per jenis.
        final rows = <Widget>[];
        for (final type in CartItemType.values) {
          final group = cart.items.where((i) => i.type == type).toList();
          if (group.isEmpty) continue;
          final groupTotal = cart.groupTotal(type);
          rows.add(
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    _groupLabel(type),
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  Text(rupiah(groupTotal)),
                ],
              ),
            ),
          );
          rows.addAll(group.map((i) => _tile(context, i)));
        }

        return Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Keranjang',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
            ),
            Expanded(child: ListView(children: rows)),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${cart.totalQuantity} unit'),
                        Text(
                          rupiah(cart.totalPrice),
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        if (unpricedNote(cart) != null)
                          Text(
                            unpricedNote(cart)!,
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                      ],
                    ),
                  ),
                  FilledButton(
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => CheckoutScreen(api: api, cart: cart),
                      ),
                    ),
                    child: const Text('Checkout'),
                  ),
                ],
              ),
            ),
          ],
        );
      },
    );
  }
}
