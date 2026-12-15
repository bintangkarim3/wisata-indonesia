# Issue #22 DSS — Diagram Alur Data

```mermaid
flowchart LR
  KYC[Partner KYC\npartners.is_verified] -->|SQL read| BATCH[Read-only query batch]
  BOOK[Bookings + booking_items] -->|join context| BATCH
  SCAN[Persisted ticket_scan_events\nSquad 5 integration pending] -->|SQL read| BATCH
  ESC[escrow_ledgers + allocations\n+ allocation manifests] -->|SQL read| BATCH
  PAY[payment_verification_records\ntrusted writer pending] -->|eligibility context| BATCH
  WALLET[partner_wallet_accounts\n+ wallet transactions] -->|reconciliation context| BATCH
  PAYOUT[ticket_payouts] -->|success + amount + trend| BATCH
  ATTEMPT[payout_attempt_events] -->|failed/review alerts| BATCH
  BATCH --> MODEL[Metric & alert model\ncounts, sums, SLA, reconciliation]
  MODEL --> UI[Squad 2 DSS Dashboard]
```

## Stream/batch

Tidak ada message broker, CDC, atau streaming consumer pada branch ini. Dashboard melakukan **batch query on-demand** ketika pengguna menekan Hubungkan data. Dashboard tidak menulis ke tabel bisnis.

## Status integrasi aktual

- KYC: `partners.is_verified` tersedia; status pending/rejected belum ada di schema produksi. Mock KYC lokal bukan data produksi.
- Booking dan item: schema Sprint 1 tersedia.
- Scan: migration Issue #22 menyediakan kontrak `ticket_scan_events`; scanner Squad 5 saat ini masih mock/in-memory sehingga feed produksi belum tersedia.
- Payment: migration menyediakan kontrak `payment_verification_records`; trusted payment writer/webhook belum tersedia.
- Escrow: parent ledger tersedia; allocation per unit dan finalized manifest menunggu producer berwenang.
- Payout/wallet: tabel Issue #22 menyimpan hasil payout dan kredit saldo internal, bukan transfer bank.
- Attempt alert: migration 003 mencatat kegagalan/review jika scan event persisten tersedia.

Dashboard memerlukan migration 002 dan 003. Jika tidak tersedia, API mengembalikan data unavailable.
