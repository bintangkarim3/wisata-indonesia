# Implementation Notes — Issue #22 + DSS Squad 2

## Scope

Hanya Issue #22: payout escrow per unit tiket ke saldo internal mitra setelah scan valid. DSS memantau KYC, payout, tren, rekomendasi, dan alert yang relevan dengan payout pasca-scan. Tidak ada Issue #27 atau checkout multi-mitra atomik.

## Implementasi

- Mempertahankan backend payout Issue #22: bukti pembayaran tepercaya, scan event persisten, allocation per unit, finalized manifest, transaksi wallet, idempotency, dan tidak mengubah status parent escrow otomatis.
- Migration 003 menambahkan `public.payout_attempt_events` untuk alert FAILED/REVIEW.
- PayoutService mencatat kode error yang dinormalisasi setelah rollback jika scan event persisten tersedia. Audit insert best-effort; kegagalan audit tidak mengubah transaksi payout menjadi sukses.
- Dashboard read-only mandiri berada di `Squad-2/Sprint-4/dss-payout-dashboard`, menggunakan Express + pg.
- KPI payout, tren, alert, dan rekomendasi dihitung dari query database aktual.
- KYC pending ditampilkan N/A. Dashboard memisahkan jumlah `partners.is_verified=false` sebagai mitra belum terverifikasi, bukan menyamakannya dengan antrean pending.
- Dashboard menggunakan token akses dan koneksi PostgreSQL read-only.

## Acuan Denny JCS DSS

URL `https://dennyjcs.com/dss/` tidak dapat dibuka melalui sumber web yang tersedia saat pemeriksaan. Karena itu, tidak ada klaim bahwa tampilan telah diverifikasi terhadap implementasi spesifik situs tersebut. Dashboard menerapkan kebutuhan DSS yang diberikan: basis data, model metrik/aturan, rekomendasi, alert, dan user interface.

## Status

Sebagian selesai; belum production-ready. Scanner persistence, payment verification writer, allocation producer, wallet provisioning, KYC status produksi, dan pengujian PostgreSQL masih dibutuhkan. Tidak ada perubahan remote, push, merge, atau PR.
