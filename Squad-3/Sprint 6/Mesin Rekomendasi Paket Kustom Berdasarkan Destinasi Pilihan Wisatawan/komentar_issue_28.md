## Sprint 6 · Issue #28 — Mesin Rekomendasi Paket Kustom Berdasarkan Destinasi Pilihan Wisatawan

Sudah selesai dan siap direview.

**Yang dikerjakan**
- Penyusun paket kustom dari destinasi pilihan (dikelompokkan per area, dibagi ke hari, itinerary berjam)
- Pemilihan penginapan otomatis tiap malam, dengan level hemat/standar/nyaman dan filter penginapan lokal
- Hitung harga: kegiatan, transport, penginapan, margin, diskon tier pax, dan promo paket siap
- Skor kecocokan 0-100 beserta alasan, lalu rekomendasi diurutkan (paket kustom vs paket siap)
- Schema PostgreSQL untuk destinasi, paket siap, permintaan, dan hasil rekomendasi
- 39 unit test, semuanya lulus

**Contoh hasil**
| Skenario | Teratas | Skor | Harga per pax |
|---|---|---|---|
| 4 orang, 4 destinasi Ubud, budget Rp2,5 jt | Paket Kustom 2H1M | 95 | Rp891.000 |
| 6 orang, persis isi paket Bali Klasik | Bali Klasik 4H3M (paket siap) | 100 | Rp1.370.000 |

**Catatan**: script SQL belum dicoba di database tim. Data destinasi, penginapan, harga, dan koordinat hanya contoh.

Dokumentasi lengkap ada di `Squad-3/Sprint 6/README.md`.
