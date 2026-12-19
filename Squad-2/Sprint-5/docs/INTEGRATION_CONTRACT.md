# Issue #22 — Kontrak Integrasi DSS

## Dashboard API

- `GET /api/dashboard`
- Header: `Authorization: Bearer <DSS_DASHBOARD_TOKEN>`
- Read-only; tidak ada endpoint mutasi.
- Pool PostgreSQL diset `default_transaction_read_only=on`.
- Token wajib dikonfigurasi; tanpa token, API mengembalikan 401.

## Audit payout attempt

Migration 003 menambahkan `public.payout_attempt_events`:

| Field | Kontrak |
|---|---|
| `scan_event_id` | UUID dari scan persisten; FK restrict |
| `event_type` | `FAILED` atau `REVIEW` |
| `error_code` | Kode uppercase/digit/underscore, tanpa detail internal |
| `created_at` | Timestamp database |

Payout service mencatat attempt setelah rollback. Audit best-effort agar kegagalan audit tidak mengubah status payout. Attempt tanpa scan event persisten tidak dapat ditautkan.

## Dependency upstream

1. Squad 5: scanner menyimpan scan event hanya setelah validasi QR dan konsumsi tiket atomik; `scanner_request_id` idempotent.
2. Payment owner: provider webhook/adapter memverifikasi signature dan menulis `payment_verification_records`; client tidak boleh menulis payment proof.
3. Pemilik escrow: producer menulis allocation per unit dan manifest final setelah seluruh unit diverifikasi lengkap.
4. Wallet owner: provisioning wallet internal mitra dilakukan workflow berwenang; payout hanya mengkredit saldo internal.
5. KYC owner: status KYC pending/verified/rejected perlu tersedia pada sumber produksi.

Tidak ada perubahan source Squad 3 atau Squad 5. Dokumen ini kontrak koordinasi, bukan klaim integrasi aktif.
