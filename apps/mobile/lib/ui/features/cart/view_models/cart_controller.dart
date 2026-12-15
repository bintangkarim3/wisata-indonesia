import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:nusantarago_mobile/domain/models/cart_item.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Mengelola isi keranjang Custom Trip dan menyimpannya di perangkat.
///
/// Hanya kelas ini yang menghitung subtotal dan total. Layar cukup
/// menampilkan hasilnya (`subtotalOf`, `groupTotal`, `totalPrice`).
///
/// Method yang mengubah keranjang dan bisa ditolak (`add`, `updateQuantity`,
/// `updateDate`, `updateDates`) mengembalikan pesan error, atau `null` kalau
/// berhasil.
class CartController extends ChangeNotifier {
  CartController({DateTime Function()? now}) : _now = now ?? DateTime.now;

  static const storageKey = 'custom_trip_cart';

  final DateTime Function() _now;
  final List<CartItem> _items = [];

  List<CartItem> get items => List.unmodifiable(_items);
  bool get isEmpty => _items.isEmpty;

  /// Total jumlah unit (bukan jumlah baris).
  int get totalQuantity => _items.fold(0, (sum, i) => sum + i.quantity);

  /// Jumlah malam penginapan: selisih tanggal keluar dan tanggal masuk.
  /// Mengembalikan `null` kalau salah satu tanggal belum ada.
  static int? nightsOf(CartItem item) {
    final s = item.startDate;
    final e = item.endDate;
    if (s == null || e == null) return null;
    return _dateOnly(e).difference(_dateOnly(s)).inDays;
  }

  /// Subtotal satu item dalam Rupiah, atau `null` kalau harga belum tersedia.
  ///
  /// - tiket: harga × jumlah
  /// - penginapan (`perNight`): harga × jumlah kamar × malam
  /// - kendaraan `perDay`/`perHour`: harga × jumlah unit × durasi
  /// - kendaraan `perTrip`: harga × jumlah unit (tanpa durasi)
  int? subtotalOf(CartItem item) {
    final price = item.unitPrice;
    if (price == null) return null;
    final factor = switch (item.priceUnit) {
      PriceUnit.perTicket || PriceUnit.perTrip => 1,
      PriceUnit.perNight => nightsOf(item) ?? 1,
      PriceUnit.perDay || PriceUnit.perHour => item.duration ?? 1,
    };
    return price * item.quantity * factor;
  }

  /// Total harga dalam Rupiah. Item tanpa harga tidak ikut dihitung; cek
  /// [hasUnpricedItems] untuk memberi catatan di layar.
  int get totalPrice => _items.fold(0, (sum, i) => sum + (subtotalOf(i) ?? 0));

  /// Total satu jenis item (untuk ringkasan per kelompok di keranjang).
  int groupTotal(CartItemType type) => _items
      .where((i) => i.type == type)
      .fold(0, (sum, i) => sum + (subtotalOf(i) ?? 0));

  /// True kalau ada item yang harganya belum tersedia (`unitPrice == null`).
  bool get hasUnpricedItems => _items.any((i) => i.unitPrice == null);

  /// Tambah item. Kalau sudah ada (id + tipe sama), jumlahnya ditambah.
  /// Ditolak kalau tanggal/durasi tidak valid, jumlah melebihi kapasitas, atau
  /// item yang sama sudah ada dengan tanggal berbeda.
  Future<String?> add(CartItem item) async {
    final index = _items.indexWhere((i) => i.key == item.key);
    final existing = index == -1 ? null : _items[index];
    final candidate = existing == null
        ? item
        : existing.copyWith(quantity: existing.quantity + item.quantity);
    final error =
        _checkItem(item) ??
        _checkSameDates(existing, item) ??
        _checkQuantity(candidate);
    if (error != null) return error;
    if (index == -1) {
      _items.add(candidate);
    } else {
      _items[index] = candidate;
    }
    await _commit();
    return null;
  }

  /// Ubah jumlah. Jumlah <= 0 menghapus item.
  /// Ditolak kalau melebihi kapasitas.
  Future<String?> updateQuantity(String key, int quantity) async {
    final index = _items.indexWhere((i) => i.key == key);
    if (index == -1) return 'Item tidak ditemukan.';
    if (quantity <= 0) {
      _items.removeAt(index);
      await _commit();
      return null;
    }
    final candidate = _items[index].copyWith(quantity: quantity);
    final error = _checkQuantity(candidate);
    if (error != null) return error;
    _items[index] = candidate;
    await _commit();
    return null;
  }

  /// Ubah tanggal mulai. Ditolak kalau tanggal sudah lewat.
  /// Untuk penginapan, jumlah malam dipertahankan (tanggal keluar ikut maju).
  Future<String?> updateDate(String key, DateTime date) =>
      updateDates(key, startDate: date);

  /// Ubah tanggal masuk/keluar dan/atau durasi. Ditolak kalau hasilnya tidak
  /// valid (tanggal lewat, keluar tidak setelah masuk, durasi < 1).
  Future<String?> updateDates(
    String key, {
    DateTime? startDate,
    DateTime? endDate,
    int? duration,
  }) async {
    final index = _items.indexWhere((i) => i.key == key);
    if (index == -1) return 'Item tidak ditemukan.';
    final old = _items[index];

    var newEnd = endDate;
    final oldNights = nightsOf(old);
    if (newEnd == null &&
        startDate != null &&
        old.priceUnit == PriceUnit.perNight &&
        oldNights != null) {
      newEnd = DateTime(
        startDate.year,
        startDate.month,
        startDate.day + oldNights,
      );
    }

    final candidate = old.copyWith(
      startDate: startDate,
      endDate: newEnd,
      duration: duration,
    );
    final error = _checkItem(candidate);
    if (error != null) return error;
    _items[index] = candidate;
    await _commit();
    return null;
  }

  Future<void> remove(String key) async {
    _items.removeWhere((i) => i.key == key);
    await _commit();
  }

  Future<void> clear() async {
    _items.clear();
    await _commit();
  }

  /// Muat keranjang yang tersimpan. Data rusak diabaikan (keranjang kosong).
  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(storageKey);
    _items.clear();
    if (raw != null) {
      try {
        final list = jsonDecode(raw) as List<dynamic>;
        _items.addAll(
          list.map((e) => CartItem.fromJson(e as Map<String, dynamic>)),
        );
      } catch (_) {
        _items.clear();
      }
    }
    notifyListeners();
  }

  static DateTime _dateOnly(DateTime d) => DateTime(d.year, d.month, d.day);

  String? _checkQuantity(CartItem item) {
    if (item.quantity < 1) return 'Jumlah minimal 1.';
    final cap = item.capacity;
    if (cap != null && item.quantity > cap) {
      return 'Jumlah melebihi kapasitas ($cap).';
    }
    return null;
  }

  /// Validasi tanggal dan durasi sesuai satuan harga.
  String? _checkItem(CartItem item) {
    final start = item.startDate;
    if (start != null && _dateOnly(start).isBefore(_dateOnly(_now()))) {
      return 'Tanggal tidak boleh sudah lewat.';
    }
    switch (item.priceUnit) {
      case PriceUnit.perNight:
        final nights = nightsOf(item);
        if (item.startDate == null || item.endDate == null) {
          return 'Pilih tanggal masuk dan tanggal keluar.';
        }
        if (nights! < 1) {
          return 'Tanggal keluar harus setelah tanggal masuk (minimal 1 malam).';
        }
      case PriceUnit.perDay:
      case PriceUnit.perHour:
        final d = item.duration;
        if (d == null || d < 1) {
          final label = item.priceUnit == PriceUnit.perDay ? 'hari' : 'jam';
          return 'Durasi minimal 1 $label.';
        }
      case PriceUnit.perTicket:
      case PriceUnit.perTrip:
        break;
    }
    return null;
  }

  /// Item yang sama hanya digabung jika tanggal dan durasinya cocok.
  String? _checkSameDates(CartItem? existing, CartItem added) {
    if (existing == null) return null;
    bool same(DateTime? a, DateTime? b) =>
        (a == null && b == null) ||
        (a != null && b != null && _dateOnly(a) == _dateOnly(b));

    if (same(existing.startDate, added.startDate) &&
        same(existing.endDate, added.endDate) &&
        existing.duration == added.duration) {
      return null;
    }
    return '${added.name} sudah ada di keranjang dengan tanggal atau durasi berbeda. '
        'Ubah tanggal atau durasinya di keranjang.';
  }

  Future<void> _commit() async {
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      storageKey,
      jsonEncode(_items.map((i) => i.toJson()).toList()),
    );
  }
}
