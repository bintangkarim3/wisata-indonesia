# Laporan Audit Performa Aplikasi Flutter (Sprint 8, #36)

Bagian server (data besar, audit API, EXPLAIN) ada di `server/README-dicho.md`.

## Tujuan

Memeriksa apakah konten layar utama aplikasi tampil dalam waktu kurang dari 2000 ms.

## Metode

- Perangkat: emulator Android "Small_Phone" (x86_64), bukan HP fisik
- Mode: flutter run --profile, USE_MOCK=false, PERF=true
- Server: tiga backend Squad 1 dan PostgreSQL lokal di laptop yang sama
- Alat ukur: lib/ui/core/perf_log.dart (stopwatch sampai frame berikutnya selesai)
- Telusur dan Keranjang: 5 kali buka ulang aplikasi (adb force-stop lalu start)
- Terdekat: 8 kali buka ulang aplikasi (adb force-stop lalu start), destinasi Tugu Yogyakarta, urutan buka Penginapan lalu Kendaraan

## Hasil (ms)

| Ukuran                                                        | Hasil tiap pengukuran                  | Median | Target < 2000 |
| ------------------------------------------------------------- | -------------------------------------- | ------ | ------------- |
| Telusur                                                       | 620, 677, 580, 589, 704                | 620    | Lolos         |
| API pencarian                                                 | 569, 627, 537, 539, 664                | 569    | -             |
| Keranjang (muat data)                                         | 335, 401, 338, 403, 864                | 401    | Lolos         |
| Terdekat: Penginapan                                          | 534, 529, 541, 586, 624, 547, 547, 589 | 547    | Lolos         |
| API penginapan                                                | 515, 519, 529, 539, 540, 525, 525, 557 | 527    | -             |
| Terdekat: Kendaraan (dibuka setelah Penginapan)               | 46, 72, 35, 38, 42, 37, 41, 51         | 41,5   | Lolos         |
| API kendaraan                                                 | 22, 53, 22, 27, 25, 22, 24, 26         | 24,5   | -             |
| Terdekat: Kendaraan (dibuka pertama, pengukuran awal, 2 kali) | 544, 554                               | 549    | Lolos         |

Peluncuran pertama setelah aplikasi dipasang tercatat Terdekat Penginapan 1893 ms (API 1874 ms), Telusur 1000 ms, dan Keranjang 1081 ms. Angka ini tidak dihitung dalam median, dan tetap di bawah 2000 ms.

## Temuan

- Semua pengukuran di bawah 2000 ms. Nilai tertinggi dalam tabel 864 ms (Keranjang, run ke-5).
- Waktu terbesar di Telusur dan Terdekat adalah menunggu API. Selisih waktu layar dan API hanya sekitar 10-84 ms.
- Request pertama ke tiap server selalu sekitar 515-640 ms, sedangkan request berikutnya ke server yang sama hanya 10-98 ms. Pola ini muncul untuk server pencarian (3100) dan server proximity (3200). Kendaraan cepat (41,5 ms) karena dibuka setelah Penginapan, sehingga koneksi ke server proximity sudah terbuka.
- Hasil audit server (server/README-dicho.md) menunjukkan server dingin hanya 35-60 ms. Karena request pertama ke server proximity tetap lambat walau aplikasi sudah berkomunikasi dengan server pencarian, waktu tambahan diduga berasal dari pembukaan koneksi baru dari emulator ke tiap server, bukan dari query atau data. Dugaan ini belum diuji lebih dalam.

## Perubahan

Hanya menambah alat ukur, yang mati kecuali aplikasi dijalankan dengan --dart-define=PERF=true. Tidak ada optimasi karena target sudah terpenuhi, sehingga tidak ada tabel "sesudah".

## Optimasi murah

Sudah terpenuhi di kode: indikator loading langsung muncul (FutureBuilder), daftar memakai ListView.builder, limit awal 20 untuk pencarian dan 10 untuk proximity. flutter analyze tanpa peringatan. Belum dikerjakan (rekomendasi): memuat halaman berikutnya bertahap memakai parameter page.

## Pengujian

flutter analyze: tanpa peringatan. flutter test: 53 tes lulus.

## Batasan

- Diukur di emulator, bukan HP fisik.
- Data demo kecil dan server lokal, tanpa latensi jaringan nyata. Pengukuran server dengan 5.017 destinasi ada di server/README-dicho.md.
- Waktu dihitung sejak data diminta, tidak termasuk waktu start aplikasi.
- Ini bukan metrik LCP versi browser. Sisi web di luar cakupan laporan ini.

## Rekomendasi

- Ukur ulang di HP fisik dengan jaringan nyata.
- Muat halaman berikutnya bertahap di layar Telusur.
- Coba membuka koneksi ke server saat aplikasi mulai, untuk mengurangi sekitar 500 ms pada request pertama.
