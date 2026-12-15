# Issue #22 — DSS Dashboard Kurasi & Payout

Dashboard read-only untuk memantau payout escrow pasca-scan tiket. Scope hanya Issue #22; tidak mencakup checkout multi-mitra atau Issue #27.

## Menjalankan

1. Terapkan migration `002_issue22_ticket_payout.sql`, lalu `003_issue22_payout_attempt_events.sql` pada database test/target yang telah memiliki schema Sprint 1.
2. Jalankan dashboard dari folder ini:

```bash
npm install
cp .env.example .env
# isi DATABASE_URL dengan role SELECT-only dan DSS_DASHBOARD_TOKEN
npm start
```

Buka `http://localhost:3011`, masukkan token dashboard, lalu pilih Hubungkan data. Dashboard tidak menyimpan token permanen; token disimpan di session browser selama tab terbuka.

## Data dan batasan

- KPI payout berhasil dan total nominal berasal dari `public.ticket_payouts`.
- Tren berasal dari `ticket_payouts.created_at` selama 30 hari terakhir.
- Gagal/review berasal dari `public.payout_attempt_events` (migration 003). Hanya attempt dengan scan event yang persisten yang dapat dicatat; audit write bersifat best-effort setelah transaksi payout rollback.
- Tertunda: scan SUCCESS tanpa payout setelah `PAYOUT_PENDING_THRESHOLD_MINUTES`.
- Alokasi invalid: scan SUCCESS yang belum payout dan tidak memiliki allocation/manifest/ledger yang cocok atau rekonsiliasinya gagal.
- Antrean KYC `pending` belum tersedia. Schema produksi hanya menyimpan `partners.is_verified`; dashboard menampilkan jumlah belum terverifikasi secara terpisah dan tidak menyamakannya dengan antrean pending.
- Tidak ada data seed atau angka simulasi di tampilan. Database/API tidak tersedia menghasilkan status unavailable.

## Keamanan

Gunakan role database read-only. Lindungi dashboard dengan `DSS_DASHBOARD_TOKEN`, TLS/reverse proxy, secret manager, dan akses jaringan terbatas. Jangan menggunakan credential database write untuk dashboard.
