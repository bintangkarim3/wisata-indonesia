import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nusantarago_mobile/main.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:nusantarago_mobile/domain/models/cart_item.dart';
import 'package:nusantarago_mobile/ui/features/cart/view_models/cart_controller.dart';

Future<void> _openApp(WidgetTester tester) async {
  await tester.pumpWidget(const NusantaraGoApp());
  await tester.pumpAndSettle();
}

Future<void> _openCartTab(WidgetTester tester) async {
  await tester.tap(
    find.descendant(
      of: find.byType(NavigationBar),
      matching: find.text('Keranjang'),
    ),
  );
  await tester.pumpAndSettle();
}

/// Tekan OK di dialog pilih tanggal (tanggal awal = hari ini).
Future<void> _confirmDate(WidgetTester tester) async {
  await tester.tap(find.text('OK'));
  await tester.pumpAndSettle();
}

/// Pilih rentang tanggal penginapan: hari ini sampai besok (1 malam), lalu simpan.
Future<void> _confirmRange(WidgetTester tester) async {
  final now = DateTime.now();
  final tomorrow = DateTime(now.year, now.month, now.day + 1);
  await tester.tap(find.text('${now.day}').first);
  await tester.pump();
  await tester.tap(find.text('${tomorrow.day}').first);
  await tester.pump();
  await tester.tap(
    find.byWidgetPredicate(
      (w) => w is Text && (w.data ?? '').toLowerCase() == 'save',
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('telusur menampilkan nama, rating, dan paket', (tester) async {
    await _openApp(tester);
    expect(find.text('Jalan Malioboro'), findsOneWidget);
    expect(find.text('4.6'), findsOneWidget);
    expect(find.textContaining('Paket Jogja 2H1M'), findsOneWidget);
  });

  testWidgets('kolom cari menyaring hasil', (tester) async {
    await _openApp(tester);
    await tester.enterText(find.byType(TextField), 'prambanan');
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
    expect(find.text('Candi Prambanan'), findsOneWidget);
    expect(find.text('Jalan Malioboro'), findsNothing);
  });

  testWidgets('hasil kosong menampilkan pesan', (tester) async {
    await _openApp(tester);
    await tester.enterText(find.byType(TextField), 'zzzz');
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
    expect(find.text('Tidak ada hasil'), findsOneWidget);
  });

  testWidgets('error menampilkan pesan dan tombol coba lagi', (tester) async {
    await _openApp(tester);
    await tester.enterText(find.byType(TextField), 'error');
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
    expect(find.text('Pencarian gagal (contoh error)'), findsOneWidget);
    expect(find.text('Coba lagi'), findsOneWidget);
  });

  testWidgets('tiket destinasi masuk keranjang', (tester) async {
    await _openApp(tester);
    await tester.tap(find.byIcon(Icons.add_shopping_cart).first);
    await tester.pumpAndSettle();
    await _confirmDate(tester);

    await _openCartTab(tester);
    expect(find.text('Destinasi'), findsOneWidget); // judul kelompok
    expect(find.text('Jalan Malioboro'), findsOneWidget);
  });

  testWidgets('penginapan dari destinasi terpilih masuk keranjang', (
    tester,
  ) async {
    await _openApp(tester);
    await tester.tap(find.text('Jalan Malioboro'));
    await tester.pumpAndSettle();

    expect(find.text('[DEMO] Homestay Malioboro'), findsOneWidget);
    await tester.tap(find.byIcon(Icons.add_shopping_cart).first);
    await tester.pumpAndSettle();
    await _confirmRange(tester);

    await tester.pageBack();
    await tester.pumpAndSettle();
    await _openCartTab(tester);
    expect(find.text('Penginapan'), findsOneWidget); // judul kelompok
    expect(find.text('[DEMO] Homestay Malioboro'), findsOneWidget);
  });

  testWidgets('jumlah melebihi kapasitas ditolak dengan pesan', (tester) async {
    await _openApp(tester);
    await tester.tap(find.text('Jalan Malioboro'));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.add_shopping_cart).first);
    await tester.pumpAndSettle();
    await _confirmRange(tester);
    await tester.pageBack();
    await tester.pumpAndSettle();
    await _openCartTab(tester);

    // Kamar tersedia di homestay tiruan = 4. Mulai dari 1: tambah 3 kali
    // sampai 4, lalu tambah sekali lagi -> ditolak.
    for (var i = 0; i < 4; i++) {
      await tester.tap(find.byTooltip('Tambah'));
      await tester.pumpAndSettle();
    }
    expect(find.textContaining('melebihi kapasitas'), findsOneWidget);
  });

  testWidgets('keranjang kosong menampilkan pesan', (tester) async {
    await _openApp(tester);
    await _openCartTab(tester);
    expect(find.text('Keranjang masih kosong'), findsOneWidget);
  });

  testWidgets('checkout menolak item bertanggal lewat', (tester) async {
    // Controller dengan jam "di masa lalu" supaya item bertanggal lampau bisa masuk.
    final cart = CartController(now: () => DateTime(2020, 1, 1));
    await cart.add(
      CartItem(
        id: 'd1',
        type: CartItemType.destination,
        name: 'Tiket lama',
        unitPrice: 25000,
        date: DateTime(2020, 6, 1),
      ),
    );

    await tester.pumpWidget(NusantaraGoApp(cart: cart));
    await tester.pumpAndSettle();
    await _openCartTab(tester);
    await tester.tap(find.text('Checkout'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Pesan sekarang'));
    await tester.pumpAndSettle();

    expect(find.textContaining('Tanggal sudah lewat'), findsOneWidget);
  });
}
