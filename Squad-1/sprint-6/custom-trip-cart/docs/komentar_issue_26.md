**Sprint 6 · Squad 1 · Issue #26: Antarmuka Custom Trip Builder (Multi-Item Cart di Flutter)**

Kode ada di `apps/mobile/` (Linda: logika dan data, Oda: tampilan). Dokumentasi: `Squad-1/sprint-6/custom-trip-cart/`.

**Logika dan data** (Linda)

- Proyek Flutter `nusantarago_mobile` dengan struktur yang sama dengan proyek Squad 3 (`domain`, `data`, `ui/features/.../view_models`).
 sprint-6/oda-keranjang-edit
- `CartItem`: destinasi, transportasi, atau penginapan, dengan `quantity`, `unitPrice` (kosong berarti harga belum tersedia), `priceUnit` (per tiket, per malam, per jam, per hari, atau per perjalanan), `startDate`, `endDate` (penginapan), `duration` (kendaraan per jam atau per hari), dan `capacity` (opsional).
- `CartController`: tambah item, ubah jumlah, ubah tanggal dan lama sewa, hapus, kosongkan, subtotal per item, total per jenis, total harga dan total unit. Keranjang tersimpan di perangkat, dan data lama tetap terbaca.
- Rumus subtotal: tiket = harga × jumlah; penginapan = harga × jumlah kamar × jumlah malam; kendaraan per hari atau per jam = harga × jumlah unit × durasi; kendaraan per perjalanan = harga × jumlah unit. Item tanpa harga tidak ikut dihitung dalam total dan diberi catatan.
- Ditolak dengan pesan error: jumlah melebihi kapasitas, tanggal sudah lewat, tanggal keluar tidak setelah tanggal masuk, durasi kurang dari 1.
- `TripApi`: `nearbyDestinations` memanggil `/api/v1/destinations/nearby` (Sprint 2), `searchDestinations` memanggil `/api/v1/destinations/search` (Sprint 4), dan `proximity` memanggil `/api/v1/destinations/{id|slug}/proximity` (#21). `ApiConfig` memilih klien: bawaannya data tiruan, dan dengan `--dart-define=USE_MOCK=false` aplikasi memakai klien HTTP. Klien mengikuti kontrak server, tetapi belum diuji terhadap server asli. `createBooking` masih tiruan karena belum ada endpoint.
- Tes: `apps/mobile/test/`, `flutter test` menunjukkan +31 tes lulus (unit test keranjang dan API, serta widget test layar), dan `flutter analyze` tanpa isu.

- `CartItem`: destinasi, transportasi, atau penginapan, dengan `quantity`, `date`, dan `capacity` (dua yang terakhir opsional).
- `CartController`: tambah item, ubah jumlah, ubah tanggal, hapus, kosongkan, total harga dan total unit, tersimpan di perangkat. Jumlah melebihi kapasitas dan tanggal yang sudah lewat ditolak dengan pesan error.
- `TripApi`: `nearbyDestinations` memanggil `/api/v1/destinations/nearby` (Sprint 2), `searchDestinations` memanggil `/api/v1/destinations/search` (Sprint 4), dan `proximity` memanggil `/api/v1/destinations/{id|slug}/proximity` (#21). Klien `proximity` mengikuti kontrak dan contoh respons server #21 (`Squad-1/sprint-5/proximity`, sudah di `main`), tetapi aplikasi belum disambungkan ke server dan masih memakai `MockTripApi`. `createBooking` masih tiruan karena belum ada endpoint.
- Tes: `apps/mobile/test/` (22 unit test, bersama 9 widget test dari Oda, `flutter test` menunjukkan 31 tes lulus), dan `flutter analyze` tanpa isu.
main

**Tampilan** (Oda)

- Layar telusur destinasi: kolom pencarian, hasil (nama, rating, harga tiket atau "Harga tiket belum tersedia", paket), tombol tambah tiket ke keranjang, keadaan loading, kosong, dan error.
- Penginapan dan kendaraan terdekat dari destinasi yang dipilih: jarak, harga dan satuannya, kapasitas. Penginapan memakai pemilih rentang tanggal masuk dan keluar. Kendaraan meminta tanggal dan lama sewa (jam atau hari), kecuali per perjalanan. Penginapan yang kamarnya habis berada di bawah dan tidak bisa ditambah.
- Keranjang: item dikelompokkan per jenis, rincian "harga × jumlah × malam/hari/jam = subtotal", ubah jumlah, tanggal, rentang tanggal, dan lama sewa, hapus, ringkasan total, catatan kalau ada item tanpa harga, dan pesan peringatan dari validasi controller.
- Ringkasan checkout menampilkan periode tiap item dan total, dengan tombol pesan yang memanggil `createBooking`, lalu keranjang dikosongkan.
- Navigasi bawah (Telusur, Keranjang), tema Material 3, widget test di `apps/mobile/test/trip_screens_test.dart`.
- Bendera `demoAllowPastDates` di `cart_screen.dart` bernilai `true` hanya untuk demo (membuka kalender ke tanggal lampau supaya penolakan bisa ditunjukkan). Ubah ke `false` untuk rilis.

**Belum selesai**

- Aplikasi belum diuji terhadap server asli (#16 dan #21). Bawaannya memakai data tiruan.
- Hasil pencarian dari server (#16) belum mengirim harga tiket. Field `ticket_price` masih usulan dan perlu dikonfirmasi dengan Squad 2. Dengan server asli, tiket tampil "Harga tiket belum tersedia" dan tidak ikut total.
- Hasil destinasi terdekat tidak membawa harga.
- Pemesanan belum punya endpoint, jadi `createBooking` tiruan.
- Server nearby, pencarian, dan proximity masih tiga proses terpisah (port 3000, 3100, 3200).

Cara menjalankan dan memakai: `apps/mobile/README.md`.
