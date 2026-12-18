# Issue #22 DSS — Alert

| Alert | Pemicu | Status | Sumber | Tindak lanjut |
|---|---|---|---|---|
| FAILED | `payout_attempt_events.event_type='FAILED'` dalam 30 hari | OPEN jika count > 0, selain itu CLEAR | Audit attempt payout | Periksa `error_code`, payment proof, wallet, dan service log sebelum retry |
| PENDING | Scan SUCCESS tanpa payout setelah `PAYOUT_PENDING_THRESHOLD_MINUTES` (default 30) | OPEN jika count > 0 | `ticket_scan_events` + `ticket_payouts` | Periksa payment verification, allocation, manifest, dan wallet |
| INVALID_ALLOCATION | Scan SUCCESS belum payout dengan allocation/manifest/ledger hilang atau tidak cocok | OPEN jika count > 0 | Escrow allocation/manifest/ledger + scan | Tahan payout; eskalasi ke pemilik escrow |
| REVIEW | Attempt dicatat `REVIEW` karena error allocation | OPEN jika count > 0 | `payout_attempt_events` | Rekonsiliasi allocation sebelum retry |

Audit attempt ditulis setelah transaksi payout di-rollback. Jika penulisan audit gagal, transaksi payout tetap gagal; dashboard tidak mengarang event. Request dengan scan ID yang tidak merujuk scan persisten tidak dapat ditautkan karena foreign key. Alert pending dan invalid allocation dapat overlap: pending mengukur SLA/umur scan, invalid allocation mengukur anomali data. Dashboard hanya read-only.
