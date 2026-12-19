# Sprint 5 · Squad 3 — Modul Bundling Paket Wisata dengan Opsi Pilihan Penginapan Lokal

**Issue #23** · NusantaraGo (Explore Indonesia Travel Platform)
**Squad 3** · Dikerjakan oleh: Jessica

## Tujuan

Di Sprint 4 paket wisata sudah bisa dibuat dan dihitung harganya. Di Sprint 5 paket itu dibundel dengan penginapan: wisatawan bisa memilih penginapan untuk tiap malam, termasuk penginapan milik warga lokal (homestay, guesthouse, villa), dan harga bundle langsung menyesuaikan pilihan serta jumlah peserta.

## Yang dikerjakan

- Tabel penginapan (`accommodations`) dengan penanda `local_owned` untuk membedakan penginapan lokal dan non-lokal
- Tabel bundle dan opsi penginapan per malam, lengkap dengan aturan satu opsi default per malam
- Perhitungan jumlah kamar otomatis, misalnya 5 orang di kamar isi 2 berarti butuh 3 kamar
- Perhitungan harga bundle: kegiatan + penginapan, ditambah margin, dikurangi diskon tier pax
- Tiga paket siap pilih untuk halaman bundling: hemat, standar, dan nyaman
- Filter "hanya penginapan lokal"
- Validasi input dan 16 unit test

## Isi folder

| Berkas | Fungsi |
|---|---|
| `sql/01_schema.sql` | Tabel `accommodations`, `tour_bundles`, `bundle_lodging_options`, `bundle_pax_tiers`, dan view `v_opsi_penginapan_bundle` |
| `sql/02_seed.sql` | Data contoh penginapan Bali dan satu bundle |
| `src/accommodation.js` | Validasi penginapan, hitung kamar dan biaya per malam |
| `src/bundle.js` | Validasi bundle, pilihan penginapan, hitung harga, paket hemat/standar/nyaman |
| `src/pricing.js` | Aturan tier pax |
| `src/index.js`, `src/simulasi.js` | Demo di terminal dan pembuat CSV simulasi |
| `tests/` | Unit test |
| `data/` | Contoh penginapan, contoh bundle, tier pax, hasil simulasi |
| `docs/` | ERD, aturan bundling, contoh request/response, komentar Issue #23 |

## Cara kerja harga

```
kamar_per_malam   = ceil(pax / kapasitas_kamar)
biaya_penginapan  = Σ (kamar_per_malam × harga_kamar) untuk semua malam
biaya_kegiatan    = biaya per orang × pax + biaya per grup (mobil dihitung per unit kapasitas)
harga_per_pax     = ceil( (biaya_kegiatan + biaya_penginapan) / pax × (1 + margin) × (1 − diskon tier) / 1000 ) × 1000
```

Kalau wisatawan tidak memilih penginapan untuk suatu malam, sistem memakai opsi default malam itu.

## Contoh hasil (Bali 3 hari 2 malam, margin 15%)

| Pax | Paket | Biaya penginapan | Harga per pax | Total |
|---|---|---|---|---|
| 2 | Hemat | Rp470.000 | Rp1.288.000 | Rp2.576.000 |
| 2 | Standar | Rp670.000 | Rp1.403.000 | Rp2.806.000 |
| 2 | Nyaman | Rp1.550.000 | Rp1.909.000 | Rp3.818.000 |
| 4 | Hemat | Rp940.000 | Rp951.000 | Rp3.804.000 |
| 4 | Standar | Rp1.340.000 | Rp1.060.000 | Rp4.240.000 |
| 4 | Nyaman | Rp2.200.000 | Rp1.295.000 | Rp5.180.000 |
| 8 | Hemat | Rp1.880.000 | Rp901.000 | Rp7.208.000 |
| 8 | Standar | Rp2.680.000 | Rp1.004.000 | Rp8.032.000 |
| 8 | Nyaman | Rp4.400.000 | Rp1.227.000 | Rp9.816.000 |

Untuk 4 orang dengan filter penginapan lokal saja, paket nyaman turun dari Rp5.180.000 menjadi Rp4.460.000 karena hotel non-lokal tidak ikut dihitung. Data lengkap pax 1 sampai 40 ada di `data/hasil_simulasi_bundle.csv`.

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

`npm test` menghasilkan 16 test, semuanya lulus. Yang dicek antara lain:

- hitungan jumlah kamar dan biaya per malam
- hitungan harga manual (3 orang, 1 malam homestay, 2 kamar, hasil Rp328.000 per orang)
- pilihan penginapan mengubah harga, dan opsi default dipakai kalau tidak memilih
- penginapan di luar opsi malam tersebut ditolak
- malam tanpa opsi, tanpa default, atau dengan default ganda terdeteksi
- penginapan beda destinasi atau tidak terdaftar ditolak
- filter penginapan lokal tidak memunculkan hotel non-lokal
- paket hemat tidak lebih mahal dari standar, dan standar tidak lebih mahal dari nyaman

## Catatan

- Nama dan harga penginapan di data contoh hanya ilustrasi, bukan data vendor sebenarnya.
- Script SQL belum dijalankan di database tim, jadi sebaiknya dicoba sekali setelah di-pull.
- Aturan "nomor malam tidak boleh melebihi durasi" dicek di kode (validasi bundle), belum di level database.
- Belum ada pembayaran dan pemesanan kamar sungguhan, itu masuk sprint berikutnya.
