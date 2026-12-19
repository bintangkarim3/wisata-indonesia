# Issue #22 DSS — KPI, Sumber Data, dan Definisi

Dashboard hanya menampilkan angka yang dibaca dari database. Jika tabel/migration/API tidak tersedia, dashboard menampilkan status data tidak tersedia. Tidak ada angka seed/demo.

| KPI | Definisi dan rumus | Sumber | Status |
|---|---|---|---|
| Antrean KYC pending | COUNT mitra dengan status KYC `pending` | Belum ada kolom status pending pada schema produksi | N/A |
| Mitra belum terverifikasi | COUNT `partners` dengan `is_verified=false`; bukan sinonim pending | `public.partners` | Aktual bila DB tersambung |
| Payout berhasil | COUNT(*) payout tercatat | `public.ticket_payouts` | Aktual |
| Payout gagal | COUNT event `FAILED` dalam 30 hari | `public.payout_attempt_events` | Aktual setelah migration 003 |
| Payout tertunda | COUNT scan SUCCESS tanpa payout setelah ambang menit | `ticket_scan_events`, `ticket_payouts` | Aktual |
| Total nominal payout | SUM(`ticket_payouts.amount`) dalam IDR | `public.ticket_payouts` | Aktual |
| Perlu ditinjau | COUNT event `REVIEW` dalam 30 hari | `public.payout_attempt_events` | Aktual setelah migration 003 |
| Alokasi tidak valid | Scan SUCCESS belum dibayar dengan allocation/manifest/ledger tidak cocok | Scan + escrow tables | Aktual |

## Tren

Grafik menunjukkan jumlah payout per tanggal UTC selama 30 hari terakhir dari `ticket_payouts.created_at`. Nominal harian tersedia pada tooltip sebagai SUM(amount). Tidak ada prediksi atau interpolasi.

## Rekomendasi

- Pending > 0: periksa scan, payment verification, allocation manifest, wallet, dan log service.
- Invalid allocation > 0: tahan payout dan minta pemilik escrow membetulkan allocation/manifest.
- Failed > 0: periksa error code sebelum mencoba ulang.
- Review > 0: rekonsiliasi manual sebelum proses ulang.
- KYC pending tidak tersedia: integrasikan status KYC produksi sebelum menampilkan KPI antrean.

Aplikasi KYC Squad 2 Sprint 3 memakai `.mock-data/kyc.json` lokal dan menonaktifkan demo pada production. Dashboard tidak membaca file mock sebagai data produksi. Schema Sprint 1 hanya memiliki `partners.is_verified`; jumlah pending KYC tidak dapat disimpulkan.
