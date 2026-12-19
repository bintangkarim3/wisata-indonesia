/// Jenis item yang bisa masuk ke keranjang Custom Trip.
enum CartItemType { destination, transport, accommodation }

/// Satuan harga. Menentukan pengali subtotal di `CartController.subtotalOf`.
///
/// - [perTicket]: harga per orang/tiket (destinasi).
/// - [perNight]: harga per kamar per malam (penginapan).
/// - [perHour] / [perDay]: sewa kendaraan, dikali `duration` (jam atau hari).
/// - [perTrip]: sewa kendaraan sekali jalan, tanpa durasi.
enum PriceUnit {
  perTicket('per_ticket'),
  perNight('per_night'),
  perHour('per_hour'),
  perDay('per_day'),
  perTrip('per_trip');

  const PriceUnit(this.serverValue);

  /// Nilai persis seperti yang dikirim server (`price_unit`).
  final String serverValue;

  /// Membaca `price_unit` dari server. Nilai yang tidak dikenal dianggap
  /// [perTicket]. Penginapan tidak punya field satuan di server, jadi layar
  /// harus mengisi [perNight] sendiri.
  static PriceUnit fromServer(String? value) {
    for (final u in values) {
      if (u.serverValue == value) return u;
    }
    return perTicket;
  }
}

/// Satu baris di keranjang Custom Trip (destinasi, transportasi, atau penginapan).
///
/// Kelas ini hanya menyimpan data. Subtotal dihitung oleh `CartController`
/// supaya angkanya sama di semua layar.
class CartItem {
  final String id;
  final CartItemType type;
  final String name;

  /// Harga satuan dalam Rupiah. `null` = harga belum tersedia.
  final int? unitPrice;
  final PriceUnit priceUnit;
  final int quantity;

  /// Tanggal kunjungan, tanggal masuk (penginapan), atau tanggal mulai
  /// (kendaraan). Boleh kosong.
  final DateTime? startDate;

  /// Tanggal keluar. Hanya dipakai penginapan; jumlah malam = selisih
  /// `endDate` dan `startDate`.
  final DateTime? endDate;

  /// Lama sewa dalam jam atau hari, sesuai [priceUnit]. Hanya dipakai kendaraan
  /// `perHour` dan `perDay`.
  final int? duration;

  /// Batas jumlah maksimal (untuk penginapan: jumlah kamar tersedia).
  /// Kosong = tanpa batas. Kendaraan tidak memakai ini.
  final int? capacity;

  /// [date] adalah nama lama dari [startDate], masih diterima supaya kode
  /// layar yang belum diperbarui tetap bisa dikompilasi.
  const CartItem({
    required this.id,
    required this.type,
    required this.name,
    required this.unitPrice,
    this.priceUnit = PriceUnit.perTicket,
    this.quantity = 1,
    DateTime? startDate,
    DateTime? date,
    this.endDate,
    this.duration,
    this.capacity,
  }) : startDate = startDate ?? date;

  /// Nama lama dari [startDate].
  DateTime? get date => startDate;

  /// Kunci unik: id yang sama boleh ada di tipe berbeda.
  String get key => '${type.name}:$id';

  CartItem copyWith({
    int? quantity,
    DateTime? startDate,
    DateTime? endDate,
    int? duration,
  }) =>
      CartItem(
        id: id,
        type: type,
        name: name,
        unitPrice: unitPrice,
        priceUnit: priceUnit,
        quantity: quantity ?? this.quantity,
        startDate: startDate ?? this.startDate,
        endDate: endDate ?? this.endDate,
        duration: duration ?? this.duration,
        capacity: capacity,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type.name,
        'name': name,
        'unitPrice': unitPrice,
        'priceUnit': priceUnit.name,
        'quantity': quantity,
        'startDate': startDate?.toIso8601String(),
        'endDate': endDate?.toIso8601String(),
        'duration': duration,
        'capacity': capacity,
      };

  /// Data lama (sebelum Sprint 6 langkah 0) memakai kunci `date` dan tidak
  /// punya `priceUnit`; keduanya tetap terbaca.
  factory CartItem.fromJson(Map<String, dynamic> json) {
    DateTime? parse(Object? v) => v == null ? null : DateTime.parse(v as String);
    return CartItem(
      id: json['id'] as String,
      type: CartItemType.values.byName(json['type'] as String),
      name: json['name'] as String,
      unitPrice: json['unitPrice'] as int?,
      priceUnit:
          PriceUnit.values.asNameMap()[json['priceUnit']] ?? PriceUnit.perTicket,
      quantity: json['quantity'] as int,
      startDate: parse(json['startDate'] ?? json['date']),
      endDate: parse(json['endDate']),
      duration: json['duration'] as int?,
      capacity: json['capacity'] as int?,
    );
  }
}
