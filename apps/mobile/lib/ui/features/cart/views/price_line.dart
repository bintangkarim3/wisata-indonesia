import '../../../../domain/models/cart_item.dart';
import '../../../core/format.dart';
import '../view_models/cart_controller.dart';

/// Rincian harga satu item untuk ditampilkan. Angkanya dari `CartController`,
/// layar hanya menyusun teks.
String priceLine(CartController cart, CartItem item) {
  final price = item.unitPrice;
  final subtotal = cart.subtotalOf(item);
  if (price == null || subtotal == null) return 'Harga belum tersedia';
  final factor = switch (item.priceUnit) {
    PriceUnit.perNight => ' × ${CartController.nightsOf(item) ?? 1} malam',
    PriceUnit.perDay => ' × ${item.duration ?? 1} hari',
    PriceUnit.perHour => ' × ${item.duration ?? 1} jam',
    PriceUnit.perTicket || PriceUnit.perTrip => '',
  };
  return '${rupiah(price)} × ${item.quantity}$factor = ${rupiah(subtotal)}';
}

/// Catatan di bawah total kalau ada item tanpa harga, atau `null`.
String? unpricedNote(CartController cart) => cart.hasUnpricedItems
    ? 'Total belum termasuk item yang harganya belum tersedia.'
    : null;

/// Keterangan jadwal satu item: tanggal, rentang tanggal dan jumlah malam
/// (penginapan), atau tanggal mulai dan lama sewa (kendaraan).
String scheduleLine(CartItem item) {
  final s = item.startDate;
  if (s == null) return 'Tanggal belum dipilih';
  final e = item.endDate;
  return switch (item.priceUnit) {
    PriceUnit.perNight =>
      e == null
          ? dateLabel(s)
          : '${dateLabel(s)} – ${dateLabel(e)} '
                '(${CartController.nightsOf(item) ?? 1} malam)',
    PriceUnit.perDay => '${dateLabel(s)} • ${item.duration ?? 1} hari',
    PriceUnit.perHour => '${dateLabel(s)} • ${item.duration ?? 1} jam',
    PriceUnit.perTicket || PriceUnit.perTrip => dateLabel(s),
  };
}
