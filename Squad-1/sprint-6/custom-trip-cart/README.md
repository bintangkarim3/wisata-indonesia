# Sprint 6 · Squad 1: Custom Trip Builder (Issue #26)

Kode aplikasinya ada di `apps/mobile/` (proyek Flutter `nusantarago_mobile`), bukan di folder ini.
Folder ini berisi dokumentasi sprint. Panduan pemakaian kode ada di `apps/mobile/README.md`.

## Pembagian

| Bagian          | Pemegang | Isi                                                                                                                                                                                                                                                   |
| --------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Logika dan data | Linda    | Proyek Flutter, model `CartItem`, `CartController` (tambah, ubah jumlah dan tanggal, hapus, total harga, validasi kapasitas, simpan lokal), klien API `TripApi` (nearby, pencarian, dan proximity bertipe; pemesanan tiruan), unit test, README setup |
| Tampilan        | Oda      | Layar telusur destinasi (cari, rating, paket), penginapan dan kendaraan terdekat dari destinasi terpilih, keranjang (dikelompokkan per jenis), ringkasan checkout, navigasi, tema, widget test                                                        |

## Status

| Hal                                                           | Status                                                                                                                                                                        |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CartController` dan `CartItem`                               | Selesai, sudah di `main`                                                                                                                                                      |
| `nearbyDestinations` (`/api/v1/destinations/nearby`)          | Klien nyata, belum dipakai layar                                                                                                                                              |
| `searchDestinations` (`/api/v1/destinations/search`)          | Klien sesuai kontrak Sprint 4; layar telusur masih memakai `MockDestinationSearch`                                                                                            |
| `proximity` (`/api/v1/destinations/{id atau slug}/proximity`) | Klien sesuai kontrak #21 dan cocok dengan respons server asli. Server #21 sudah ada di `Squad-1/sprint-5/proximity`, tetapi aplikasi belum disambungkan (masih `MockTripApi`) |
| `createBooking`                                               | Tiruan, belum ada endpoint                                                                                                                                                    |
| Layar telusur, penginapan dan kendaraan, keranjang, checkout  | Selesai, memakai data tiruan                                                                                                                                                  |

## Dokumen

- [`docs/komentar_issue_26.md`](docs/komentar_issue_26.md): ringkasan untuk issue #26
- [`docs/skrip_demo.md`](docs/skrip_demo.md): skrip demo untuk PO

## Batasan yang diketahui

- Hasil `nearbyDestinations` tidak membawa harga, jadi `unitPrice` harus diambil dari sumber lain.
- Harga tiket mengikuti data destinasi. Jika harga belum tersedia, aplikasi menampilkan keterangan dan item tersebut tidak ikut dihitung dalam total keranjang.
- Subtotal penginapan dihitung dari harga per malam × jumlah kamar × jumlah malam. Subtotal kendaraan per hari atau per jam dihitung dari harga satuan × jumlah kendaraan × durasi sewa. Untuk kendaraan per perjalanan, subtotal dihitung dari harga per perjalanan × jumlah kendaraan.
- Pemesanan belum tersimpan di server.
