import 'package:material_ui/material_ui.dart';

import '../../../../data/repositories/trip_api.dart';
import '../../../../domain/models/cart_item.dart';
import '../../../core/format.dart';
import '../view_models/cart_controller.dart';
import 'price_line.dart';

/// Ringkasan checkout: daftar item dan total akhir.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key, required this.api, required this.cart});

  final TripApi api;
  final CartController cart;

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  bool _busy = false;

  String _typeLabel(CartItemType t) => switch (t) {
    CartItemType.destination => 'Destinasi',
    CartItemType.accommodation => 'Penginapan',
    CartItemType.transport => 'Transportasi',
  };

  /// Keranjang tersimpan di perangkat, jadi bisa berisi tanggal yang sudah lewat.
  List<CartItem> _expiredItems() {
    final n = DateTime.now();
    final today = DateTime(n.year, n.month, n.day);
    return widget.cart.items.where((i) {
      final d = i.date;
      return d != null && DateTime(d.year, d.month, d.day).isBefore(today);
    }).toList();
  }

  Future<void> _book() async {
    final expired = _expiredItems();
    if (expired.isNotEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Tanggal sudah lewat: ${expired.map((i) => i.name).join(', ')}. '
            'Ubah tanggalnya di keranjang.',
          ),
        ),
      );
      return;
    }

    setState(() => _busy = true);
    try {
      final code = await widget.api.createBooking(widget.cart.items);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Pemesanan dibuat'),
          content: Text('Kode booking: $code'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('OK'),
            ),
          ],
        ),
      );
      await widget.cart.clear();
      if (!mounted) return;
      Navigator.of(context).popUntil((r) => r.isFirst);
    } on TripApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.message)));
    } catch (_) {
      // Error jaringan (tidak ada koneksi, timeout) bukan TripApiException.
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Gagal memesan. Periksa koneksi lalu coba lagi.'),
        ),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cart = widget.cart;
    return Scaffold(
      appBar: AppBar(title: const Text('Ringkasan checkout')),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              children: [
                for (final item in cart.items)
                  ListTile(
                    title: Text(item.name),
                    subtitle: Text(
                      '${_typeLabel(item.type)} • '
                      '${item.date == null ? 'tanggal belum dipilih' : dateLabel(item.date!)}\n'
                      '${priceLine(cart, item)}',
                    ),
                    isThreeLine: true,
                    trailing: Text(
                      cart.subtotalOf(item) == null
                          ? '-'
                          : rupiah(cart.subtotalOf(item)!),
                    ),
                  ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Total (${cart.totalQuantity} unit)'),
                    Text(
                      rupiah(cart.totalPrice),
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  ],
                ),
                if (unpricedNote(cart) != null)
                  Text(
                    unpricedNote(cart)!,
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: _busy || cart.isEmpty ? null : _book,
                  child: Text(_busy ? 'Memproses...' : 'Pesan sekarang'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
