import 'package:flutter_test/flutter_test.dart';
import 'package:nusantarago_mobile/domain/models/cart_item.dart';
import 'package:nusantarago_mobile/ui/features/cart/view_models/cart_controller.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Jam tetap supaya tanggal di tes tidak kedaluwarsa.
CartController newController() =>
    CartController(now: () => DateTime(2026, 12, 10));

CartItem homestay({
  int qty = 1,
  DateTime? start,
  DateTime? end,
  int? price = 250000,
}) => CartItem(
  id: 'stay-1',
  type: CartItemType.accommodation,
  name: 'Homestay contoh',
  unitPrice: price,
  priceUnit: PriceUnit.perNight,
  quantity: qty,
  startDate: start,
  endDate: end,
  capacity: 4,
);

CartItem vehicle({
  PriceUnit unit = PriceUnit.perDay,
  int price = 600000,
  int qty = 1,
  int? duration,
}) => CartItem(
  id: 'car-1',
  type: CartItemType.transport,
  name: 'Rental mobil',
  unitPrice: price,
  priceUnit: unit,
  quantity: qty,
  startDate: DateTime(2026, 12, 20),
  duration: duration,
);

CartItem ticket({int? price = 25000, int qty = 1}) => CartItem(
  id: 'dest-1',
  type: CartItemType.destination,
  name: 'Tiket Prambanan',
  unitPrice: price,
  quantity: qty,
  startDate: DateTime(2026, 12, 20),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('subtotal penginapan (per malam)', () {
    test('harga × kamar × malam: 250.000 × 2 × 3 = 1.500.000', () async {
      final c = newController();
      final err = await c.add(
        homestay(
          qty: 2,
          start: DateTime(2026, 12, 20),
          end: DateTime(2026, 12, 23),
        ),
      );
      expect(err, isNull);
      expect(CartController.nightsOf(c.items.first), 3);
      expect(c.subtotalOf(c.items.first), 1500000);
      expect(c.totalPrice, 1500000);
    });

    test('satu malam: 250.000 × 1 × 1', () async {
      final c = newController();
      await c.add(
        homestay(start: DateTime(2026, 12, 20), end: DateTime(2026, 12, 21)),
      );
      expect(c.subtotalOf(c.items.first), 250000);
    });

    test('tanpa tanggal masuk dan keluar ditolak', () async {
      final c = newController();
      expect(await c.add(homestay()), isNotNull);
      expect(c.isEmpty, isTrue);
    });

    test('tanggal keluar sama dengan atau sebelum masuk ditolak', () async {
      final c = newController();
      final sameDay = await c.add(
        homestay(start: DateTime(2026, 12, 20), end: DateTime(2026, 12, 20)),
      );
      final before = await c.add(
        homestay(start: DateTime(2026, 12, 20), end: DateTime(2026, 12, 19)),
      );
      expect(sameDay, isNotNull);
      expect(before, isNotNull);
      expect(c.isEmpty, isTrue);
    });

    test('tanggal masuk yang sudah lewat ditolak', () async {
      final c = newController();
      final err = await c.add(
        homestay(start: DateTime(2026, 12, 1), end: DateTime(2026, 12, 3)),
      );
      expect(err, isNotNull);
    });

    test(
      'updateDates mengubah jumlah malam dan menolak yang tidak valid',
      () async {
        final c = newController();
        await c.add(
          homestay(start: DateTime(2026, 12, 20), end: DateTime(2026, 12, 23)),
        );
        const key = 'accommodation:stay-1';
        expect(
          await c.updateDates(key, endDate: DateTime(2026, 12, 25)),
          isNull,
        );
        expect(c.subtotalOf(c.items.first), 250000 * 5);
        expect(
          await c.updateDates(key, endDate: DateTime(2026, 12, 20)),
          isNotNull,
        );
        expect(c.subtotalOf(c.items.first), 250000 * 5);
      },
    );

    test('updateDate memajukan tanggal keluar, jumlah malam tetap', () async {
      final c = newController();
      await c.add(
        homestay(start: DateTime(2026, 12, 20), end: DateTime(2026, 12, 23)),
      );
      expect(
        await c.updateDate('accommodation:stay-1', DateTime(2026, 12, 25)),
        isNull,
      );
      expect(c.items.first.endDate, DateTime(2026, 12, 28));
      expect(CartController.nightsOf(c.items.first), 3);
    });

    test('item sama dengan tanggal berbeda tidak digabung', () async {
      final c = newController();
      await c.add(
        homestay(start: DateTime(2026, 12, 20), end: DateTime(2026, 12, 22)),
      );
      final err = await c.add(
        homestay(start: DateTime(2026, 12, 24), end: DateTime(2026, 12, 26)),
      );
      expect(err, isNotNull);
      expect(c.items.length, 1);
      expect(c.items.first.quantity, 1);
    });

    test('item sama dengan tanggal sama menambah jumlah kamar', () async {
      final c = newController();
      final stay = homestay(
        start: DateTime(2026, 12, 20),
        end: DateTime(2026, 12, 22),
      );
      await c.add(stay);
      await c.add(stay);
      expect(c.items.single.quantity, 2);
      expect(c.subtotalOf(c.items.single), 250000 * 2 * 2);
    });
  });

  group('subtotal kendaraan', () {
    test('mobil yang sama dengan durasi berbeda tidak digabung', () async {
      final cart = newController();

      expect(await cart.add(vehicle(duration: 2)), isNull);

      final error = await cart.add(vehicle(duration: 5));

      expect(error, contains('tanggal atau durasi berbeda'));
      expect(cart.items.single.quantity, 1);
      expect(cart.items.single.duration, 2);
      expect(cart.totalPrice, 1200000);
    });
    test('per hari: 600.000 × 1 × 2 hari = 1.200.000', () async {
      final c = newController();
      expect(await c.add(vehicle(duration: 2)), isNull);
      expect(c.subtotalOf(c.items.first), 1200000);
    });

    test('per jam: 75.000 × 2 unit × 3 jam = 450.000', () async {
      final c = newController();
      await c.add(
        vehicle(unit: PriceUnit.perHour, price: 75000, qty: 2, duration: 3),
      );
      expect(c.subtotalOf(c.items.first), 450000);
    });

    test('per hari atau per jam tanpa durasi ditolak', () async {
      final c = newController();
      expect(await c.add(vehicle()), isNotNull);
      expect(
        await c.add(vehicle(unit: PriceUnit.perHour, duration: 0)),
        isNotNull,
      );
      expect(c.isEmpty, isTrue);
    });

    test('per perjalanan tidak dikali durasi: 350.000 × 2 = 700.000', () async {
      final c = newController();
      await c.add(
        vehicle(unit: PriceUnit.perTrip, price: 350000, qty: 2, duration: 5),
      );
      expect(c.subtotalOf(c.items.first), 700000);
    });

    test('per perjalanan boleh tanpa durasi', () async {
      final c = newController();
      expect(
        await c.add(vehicle(unit: PriceUnit.perTrip, price: 350000)),
        isNull,
      );
    });
  });

  group('tiket dan harga kosong', () {
    test('tiket: harga × jumlah', () async {
      final c = newController();
      await c.add(ticket(qty: 3));
      expect(c.subtotalOf(c.items.first), 75000);
    });

    test(
      'harga null: masuk keranjang, subtotal null, total diberi catatan',
      () async {
        final c = newController();
        await c.add(ticket(price: null));
        await c.add(vehicle(duration: 1));
        expect(c.items.length, 2);
        expect(c.subtotalOf(c.items.first), isNull);
        expect(c.hasUnpricedItems, isTrue);
        expect(c.totalPrice, 600000);
      },
    );

    test('groupTotal menjumlah per jenis', () async {
      final c = newController();
      await c.add(ticket(qty: 2));
      await c.add(vehicle(duration: 2));
      expect(c.groupTotal(CartItemType.destination), 50000);
      expect(c.groupTotal(CartItemType.transport), 1200000);
      expect(c.groupTotal(CartItemType.accommodation), 0);
    });
  });

  group('penyimpanan dan satuan harga', () {
    test('priceUnit, tanggal, dan durasi ikut tersimpan', () async {
      final a = newController();
      await a.add(
        homestay(
          qty: 2,
          start: DateTime(2026, 12, 20),
          end: DateTime(2026, 12, 23),
        ),
      );
      await a.add(vehicle(duration: 2));
      final b = newController();
      await b.load();
      expect(b.items.length, 2);
      expect(b.totalPrice, a.totalPrice);
      expect(b.items.first.priceUnit, PriceUnit.perNight);
      expect(b.items.first.endDate, DateTime(2026, 12, 23));
      expect(b.items.last.duration, 2);
    });

    test('data lama (kunci date, tanpa priceUnit) tetap terbaca', () {
      final back = CartItem.fromJson({
        'id': 'stay-1',
        'type': 'accommodation',
        'name': 'Homestay contoh',
        'unitPrice': 250000,
        'quantity': 2,
        'date': DateTime(2026, 12, 20).toIso8601String(),
        'capacity': 4,
      });
      expect(back.startDate, DateTime(2026, 12, 20));
      expect(back.priceUnit, PriceUnit.perTicket);
      expect(back.endDate, isNull);
    });

    test('unitPrice null bisa disimpan dan dimuat', () {
      final back = CartItem.fromJson(ticket(price: null).toJson());
      expect(back.unitPrice, isNull);
    });

    test('PriceUnit.fromServer memakai nilai persis dari server', () {
      expect(PriceUnit.fromServer('per_hour'), PriceUnit.perHour);
      expect(PriceUnit.fromServer('per_day'), PriceUnit.perDay);
      expect(PriceUnit.fromServer('per_trip'), PriceUnit.perTrip);
      expect(PriceUnit.fromServer(null), PriceUnit.perTicket);
    });
  });
}
