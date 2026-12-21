# Sprint 6 · Squad 3 — Mesin Rekomendasi Paket Kustom Berdasarkan Destinasi Pilihan Wisatawan

**Issue #28** · NusantaraGo (Explore Indonesia Travel Platform)
**Squad 3** · Dikerjakan oleh: Jessica

## Tujuan

Setelah paket bisa dibuat (Sprint 4) dan dibundel dengan penginapan (Sprint 5), wisatawan perlu cara cepat untuk mendapat paket yang pas. Di sprint ini wisatawan cukup memilih destinasi yang ingin dikunjungi, lalu mesin menyusun paket kustom dan membandingkannya dengan paket siap yang ada, lengkap dengan skor dan alasan kenapa paket itu cocok.

## Yang dikerjakan

- Katalog destinasi dengan area, kategori, durasi, dan biaya
- Penyusun paket kustom: destinasi dikelompokkan per area, area diurutkan dari yang terdekat dengan bandara, lalu dibagi ke beberapa hari dengan batas 8 jam per hari
- Pemilihan penginapan otomatis tiap malam: utamakan area yang sama, kalau tidak ada pakai area terdekat, dengan pilihan level hemat/standar/nyaman dan filter penginapan lokal
- Perhitungan harga: kegiatan + transport + penginapan, lalu margin, diskon tier pax, dan promo paket siap
- Skor kecocokan 0 sampai 100 (cakupan destinasi, ketepatan, budget, durasi, minat) beserta alasan dalam kalimat
- Validasi permintaan dan 39 unit test

## Isi folder

| Berkas | Fungsi |
|---|---|
| `sql/01_schema.sql` | Tabel `attractions`, `ready_packages`, `recommendation_requests`, `recommendation_results`, view `v_destinasi_diminati` |
| `sql/02_seed.sql` | Data contoh destinasi, paket siap, dan satu permintaan |
| `src/recommend.js` | Mesin utama: validasi permintaan, bandingkan paket kustom dan paket siap, urutkan hasil |
| `src/builder.js` | Menyusun hari dan itinerary berjam dari destinasi pilihan |
| `src/pricing.js` | Harga perjalanan dan pemilihan penginapan |
| `src/scoring.js` | Skor kecocokan dan label |
| `src/geo.js`, `src/catalog.js`, `src/load.js` | Jarak antar area, validasi data destinasi, pemuat data |
| `src/index.js`, `src/simulasi.js` | Demo di terminal dan pembuat CSV simulasi |
| `tests/` | Unit test |
| `data/` | Destinasi, area, penginapan, paket siap, tier pax, konfigurasi, hasil simulasi |
| `docs/` | ERD, aturan rekomendasi, contoh request/response, komentar Issue #28 |

## Cara kerja singkat

1. Wisatawan mengirim destinasi pilihan, jumlah orang, dan (opsional) budget per orang, jumlah hari, minat, level penginapan, serta filter penginapan lokal.
2. Mesin menyusun satu paket kustom dari destinasi itu.
3. Mesin juga menghitung semua paket siap yang punya tujuan sama dan menyertakan minimal satu destinasi pilihan.
4. Semuanya diberi skor lalu diurutkan. Hasilnya berisi paket, skor, label (Sangat cocok, Cocok, Alternatif), destinasi pilihan yang belum termasuk, rincian harga, dan itinerary.

Rumus skor dan aturan penyusunan hari ada di `docs/aturan_rekomendasi.md`.

## Contoh hasil

| Skenario | Rekomendasi teratas | Skor | Harga per pax |
|---|---|---|---|
| 4 orang, 4 destinasi Ubud, budget Rp2.500.000 | Paket Kustom 2 hari 1 malam | 95 | Rp891.000 |
| 2 orang, 3 destinasi pantai | Paket Kustom 2 hari 1 malam | 100 | Rp1.743.000 |
| 2 orang, 5 destinasi campuran, penginapan lokal | Paket Kustom 3 hari 2 malam | 98 | Rp2.484.000 |
| 10 orang, 3 destinasi, budget Rp1.000.000 | Paket Kustom 2 hari 1 malam | 95,5 | Rp1.227.000 |
| 6 orang, persis isi paket Bali Klasik | Bali Klasik 4 hari 3 malam (paket siap) | 100 | Rp1.370.000 |

Pada skenario terakhir paket siap menang karena isinya sama persis dengan pilihan wisatawan dan sudah ada promo. Pada skenario 10 orang, harga melebihi budget sehingga skornya turun dan alasannya ditulis di hasil. Semua skenario lengkap ada di `data/hasil_simulasi_rekomendasi.csv`.

## Cara menjalankan

Butuh Node.js 18 ke atas, tanpa dependency tambahan.

```bash
npm run demo
npm run simulasi
npm test
```

Database (PostgreSQL 13+):

```bash
psql -d <nama_db> -f sql/01_schema.sql
psql -d <nama_db> -f sql/02_seed.sql
```

## Hasil pengujian

`npm test` menghasilkan 39 test, semuanya lulus. Yang dicek antara lain:

- hitungan harga manual (1 hari, 2 orang, hasil Rp748.000 per orang)
- transport bertambah satu unit saat pax melewati kapasitas kendaraan
- pemilihan penginapan: area sama diutamakan, area terdekat sebagai cadangan, filter lokal, level hemat/standar/nyaman
- tiap hari tidak melebihi 8 jam dan satu area tidak terpecah di beberapa titik
- permintaan terlalu banyak destinasi (lebih dari 7 hari) ditolak
- skor: cakupan, budget, durasi, dan minat
- permintaan tidak valid (destinasi kosong/tidak ada/ganda, beda tujuan, pax salah, budget minus)
- paket siap yang tidak memuat satu pun destinasi pilihan tidak direkomendasikan
- hasil konsisten untuk permintaan yang sama

## Catatan

- Nama destinasi, penginapan, harga, dan koordinat area hanya data contoh, bukan data resmi.
- Script SQL belum dijalankan di database tim, jadi sebaiknya dicoba sekali setelah di-pull.
- Mesin saat ini baru mencakup Bali. Destinasi lain tinggal ditambah ke `data/destinasi.json` dan `data/area.json`.
- Skor memakai bobot tetap. Kalau nanti ada data pemesanan nyata, bobotnya bisa disetel ulang.
