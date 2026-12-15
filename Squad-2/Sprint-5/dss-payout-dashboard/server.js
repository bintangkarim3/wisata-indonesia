"use strict";
const express = require("express");
const path = require("node:path");
const crypto = require("node:crypto");
const { Pool } = require("pg");
const { buildRecommendations } = require("./lib/recommendations");

const app = express();
const port = Number(process.env.PORT || 3011);
const threshold = Math.max(1, Number(process.env.PAYOUT_PENDING_THRESHOLD_MINUTES || 30));
let pool;
if (process.env.DATABASE_URL) {
  pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3,
    options: "-c default_transaction_read_only=on" });
}
app.use(express.static(path.join(__dirname, "public"), { index: "index.html" }));
function authorized(req, res, next) {
  const expected = process.env.DSS_DASHBOARD_TOKEN;
  const supplied = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const expectedBuffer = Buffer.from(expected || "");
  const suppliedBuffer = Buffer.from(supplied);
  if (!expected || expectedBuffer.length !== suppliedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    return res.status(401).json({ error: "DASHBOARD_AUTH_REQUIRED" });
  }
  return next();
}
app.get("/api/dashboard", authorized, async (_req, res) => {
  if (!pool) return res.status(503).json({ error: "DATABASE_NOT_CONFIGURED", data_status: "unavailable" });
  try {
    const [kyc, totals, trend, failures, pending, invalid] = await Promise.all([
      pool.query(`SELECT COUNT(*) FILTER (WHERE NOT is_verified)::int AS unverified_count,
                         COUNT(*)::int AS partner_count FROM public.partners`),
      pool.query(`SELECT COUNT(*)::int AS success_count,
                         COALESCE(SUM(amount),0)::numeric(14,2)::text AS payout_total
                  FROM public.ticket_payouts`),
      pool.query(`SELECT TO_CHAR(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
                         COUNT(*)::int AS payout_count,
                         COALESCE(SUM(amount),0)::numeric(14,2)::text AS amount
                  FROM public.ticket_payouts
                  WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '30 days'
                  GROUP BY 1 ORDER BY 1`),
      pool.query(`SELECT COUNT(*) FILTER (WHERE event_type='FAILED')::int AS failed_count,
                         COUNT(*) FILTER (WHERE event_type='REVIEW')::int AS review_count
                  FROM public.payout_attempt_events
                  WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '30 days'`),
      pool.query(`SELECT COUNT(*)::int AS pending_count
                  FROM public.ticket_scan_events se
                  LEFT JOIN public.ticket_payouts p ON p.scan_event_id=se.id
                  WHERE se.scan_status='SUCCESS' AND p.id IS NULL
                    AND se.scanned_at < CURRENT_TIMESTAMP - ($1::int * INTERVAL '1 minute')`, [threshold]),
      pool.query(`SELECT COUNT(*)::int AS invalid_count
                  FROM public.ticket_scan_events se
                  LEFT JOIN public.escrow_ticket_allocations a
                    ON a.booking_item_id=se.booking_item_id AND a.unit_number=se.unit_number
                       AND a.booking_id=se.booking_id
                  LEFT JOIN public.escrow_allocation_manifests m
                    ON m.escrow_ledger_id=a.escrow_ledger_id AND m.booking_id=a.booking_id AND m.partner_id=a.partner_id
                  LEFT JOIN public.escrow_ledgers el
                    ON el.id=a.escrow_ledger_id AND el.booking_id=a.booking_id AND el.partner_id=a.partner_id
                  LEFT JOIN public.ticket_payouts p ON p.scan_event_id=se.id
                  WHERE se.scan_status='SUCCESS' AND p.id IS NULL
                    AND (a.id IS NULL OR m.finalized_at IS NULL OR el.id IS NULL
                      OR a.status <> 'held'
                      OR m.expected_allocation_count <> (SELECT COUNT(*) FROM public.escrow_ticket_allocations ax WHERE ax.escrow_ledger_id=a.escrow_ledger_id)
                      OR m.expected_gross_amount <> (SELECT COALESCE(SUM(ax.gross_amount),0) FROM public.escrow_ticket_allocations ax WHERE ax.escrow_ledger_id=a.escrow_ledger_id)
                      OR m.expected_platform_fee <> (SELECT COALESCE(SUM(ax.platform_fee),0) FROM public.escrow_ticket_allocations ax WHERE ax.escrow_ledger_id=a.escrow_ledger_id)
                      OR m.expected_net_payout <> (SELECT COALESCE(SUM(ax.net_payout),0) FROM public.escrow_ticket_allocations ax WHERE ax.escrow_ledger_id=a.escrow_ledger_id))`),
    ]);
    const payload = {
      generated_at: new Date().toISOString(), data_status: "live",
      kyc: { unverified_count: kyc.rows[0].unverified_count, total_partners: kyc.rows[0].partner_count,
        pending_queue_count: null, note: "Schema produksi hanya menyediakan partners.is_verified; status KYC pending/rejected belum tersedia. Angka belum terverifikasi bukan jumlah antrean pending." },
      payout: { success_count: totals.rows[0].success_count, failed_count: failures.rows[0].failed_count,
        pending_count: pending.rows[0].pending_count, review_count: failures.rows[0].review_count,
        total_amount: totals.rows[0].payout_total, currency: "IDR", threshold_minutes: threshold },
      trend: trend.rows,
      alerts: [
        { type: "FAILED", count: failures.rows[0].failed_count, status: failures.rows[0].failed_count ? "OPEN" : "CLEAR",
          trigger: "Payout attempt dicatat FAILED dalam 30 hari terakhir.", source: "public.payout_attempt_events", action: "Periksa error_code dan retry hanya setelah penyebab diperbaiki." },
        { type: "PENDING", count: pending.rows[0].pending_count, status: pending.rows[0].pending_count ? "OPEN" : "CLEAR",
          trigger: `Scan SUCCESS tanpa payout setelah ${threshold} menit.`, source: "ticket_scan_events LEFT JOIN ticket_payouts", action: "Periksa payment verification, allocation manifest, wallet, dan log service." },
        { type: "INVALID_ALLOCATION", count: invalid.rows[0].invalid_count, status: invalid.rows[0].invalid_count ? "OPEN" : "CLEAR",
          trigger: "Scan SUCCESS dengan allocation/manifest/ledger hilang atau tidak cocok.", source: "ticket_scan_events + escrow_ticket_allocations + escrow_allocation_manifests + escrow_ledgers", action: "Tahan payout dan minta pemilik escrow memperbaiki manifest/alokasi." },
        { type: "REVIEW", count: failures.rows[0].review_count, status: failures.rows[0].review_count ? "OPEN" : "CLEAR",
          trigger: "Payout attempt dikategorikan perlu review karena kode error allocation.", source: "public.payout_attempt_events", action: "Review alokasi dan rekonsiliasi sebelum proses ulang." },
      ],
    };
    payload.recommendations = buildRecommendations(payload);
    return res.json(payload);
  } catch (error) {
    // Do not leak SQL, credentials, or internal schema details to the browser.
    return res.status(503).json({ error: "DASHBOARD_DATA_UNAVAILABLE", data_status: "unavailable" });
  }
});
app.get("/health", (_req, res) => res.json({ ok: true, dashboard: "issue22-payout" }));
const server = app.listen(port, () => process.stdout.write(`Issue #22 DSS listening on http://localhost:${port}\n`));
async function shutdown() { server.close(); if (pool) await pool.end(); }
process.on("SIGINT", shutdown); process.on("SIGTERM", shutdown);
