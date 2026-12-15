import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../infrastructure/infrastructure.module';
// Kept as a dependency-free CommonJS policy module so its financial rules can be
// exercised directly with Node's built-in test runner.
const { validatePayoutSnapshot } = require('./payout-policy');

export interface ScanPayoutRequest {
  scan_event_id: string;
}

@Injectable()
export class PayoutService {
  constructor(@Inject(PG_POOL) private readonly db: Pool) {}

  /**
   * Credit a partner's internal wallet for one scanned ticket unit.
   * All proof rows must already exist from trusted upstream writers. This method
   * never fabricates payment, scan, allocation, or wallet records.
   */
  async disburseScannedTicket(input: ScanPayoutRequest) {
    if (!this.isUuid(input.scan_event_id)) {
      throw new ConflictException('INVALID_SCAN_EVENT_ID');
    }

    const client = await this.db.connect();
    try {
      await client.query('BEGIN');

      const scanResult = await client.query(
        `SELECT se.id::text AS id,
                se.booking_id::text AS booking_id,
                se.booking_item_id::text AS booking_item_id,
                se.unit_number,
                se.destination_id::text AS destination_id,
                se.scan_status,
                se.scanned_at,
                TO_CHAR(se.scanned_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS scanned_date_utc,
                bi.quantity,
                TO_CHAR(bi.visit_date, 'YYYY-MM-DD') AS visit_date,
                b.status::text AS booking_status,
                dt.destination_id::text AS ticket_destination_id,
                d.managed_by_partner_id::text AS partner_id
         FROM public.ticket_scan_events se
         JOIN public.booking_items bi
           ON bi.id = se.booking_item_id AND bi.booking_id = se.booking_id AND bi.item_type = 'ticket'
         JOIN public.bookings b ON b.id = se.booking_id
         JOIN public.destination_tickets dt ON dt.id = bi.item_reference_id
         JOIN public.destinations d ON d.id = dt.destination_id
         WHERE se.id = $1
         FOR UPDATE OF se, bi, b`,
        [input.scan_event_id],
      );
      if (!scanResult.rowCount) throw new NotFoundException('SCAN_EVENT_NOT_FOUND');
      const scan = scanResult.rows[0] as Record<string, any>;
      if (!scan.partner_id) throw new ConflictException('DESTINATION_PARTNER_NOT_FOUND');

      // The item row lock serializes payouts for all units in the same booking item.
      // A second request waits, then sees the committed payout in the next query.
      const existing = await client.query(
        `SELECT p.id::text AS id, p.amount::text AS amount, p.partner_id::text AS partner_id,
                w.balance::text AS wallet_balance
         FROM public.ticket_payouts p
         JOIN public.partner_wallet_accounts w ON w.partner_id = p.partner_id
         WHERE p.scan_event_id = $1 OR (p.booking_item_id = $2 AND p.unit_number = $3)
         FOR UPDATE OF p, w`,
        [scan.id, scan.booking_item_id, scan.unit_number],
      );
      if (existing.rowCount) {
        const prior = existing.rows[0];
        await client.query('COMMIT');
        return {
          success: true,
          idempotent: true,
          payout_id: prior.id,
          partner_id: prior.partner_id,
          amount: prior.amount,
          wallet_balance: prior.wallet_balance,
          status: 'disbursed',
        };
      }

      const paymentResult = await client.query(
        `SELECT p.id::text AS id, p.payment_status, p.amount::text AS amount,
                p.currency, p.verified_at, b.total_amount::text AS booking_total
         FROM public.payment_verification_records p
         JOIN public.bookings b ON b.id = p.booking_id
         WHERE p.booking_id = $1
           AND p.payment_status = 'succeeded'
           AND p.verified_at IS NOT NULL
           AND p.currency = 'IDR'
         ORDER BY p.verified_at DESC
         LIMIT 1
         FOR SHARE OF p, b`,
        [scan.booking_id],
      );
      const payment = paymentResult.rowCount ? paymentResult.rows[0] : null;

      // Lock allocation, parent ledger and finalized manifest. The manifest is a
      // required upstream completeness acknowledgement; sums alone are insufficient.
      const allocationResult = await client.query(
        `SELECT a.id::text AS id,
                a.escrow_ledger_id::text AS escrow_ledger_id,
                a.partner_id::text AS partner_id,
                a.net_payout::text AS net_payout,
                a.status::text AS allocation_status,
                el.status::text AS escrow_status,
                el.partner_id::text AS ledger_partner_id,
                el.gross_amount::text AS ledger_gross_amount,
                el.platform_fee::text AS ledger_platform_fee,
                el.net_payout::text AS ledger_net_payout,
                m.expected_allocation_count,
                m.expected_gross_amount::text AS expected_gross_amount,
                m.expected_platform_fee::text AS expected_platform_fee,
                m.expected_net_payout::text AS expected_net_payout,
                m.finalized_at,
                (SELECT COUNT(*)::int FROM public.escrow_ticket_allocations ax
                  WHERE ax.escrow_ledger_id = el.id) AS actual_allocation_count,
                (SELECT COALESCE(SUM(ax.gross_amount), 0)::text FROM public.escrow_ticket_allocations ax
                  WHERE ax.escrow_ledger_id = el.id) AS allocated_gross_total,
                (SELECT COALESCE(SUM(ax.platform_fee), 0)::text FROM public.escrow_ticket_allocations ax
                  WHERE ax.escrow_ledger_id = el.id) AS allocated_fee_total,
                (SELECT COALESCE(SUM(ax.net_payout), 0)::text FROM public.escrow_ticket_allocations ax
                  WHERE ax.escrow_ledger_id = el.id) AS allocated_total
         FROM public.escrow_ticket_allocations a
         JOIN public.escrow_ledgers el
           ON el.id = a.escrow_ledger_id AND el.booking_id = a.booking_id AND el.partner_id = a.partner_id
         JOIN public.escrow_allocation_manifests m
           ON m.escrow_ledger_id = el.id AND m.booking_id = el.booking_id AND m.partner_id = el.partner_id
         WHERE a.booking_item_id = $1 AND a.unit_number = $2
           AND a.booking_id = $3 AND a.partner_id = $4
         FOR UPDATE OF a, el, m`,
        [scan.booking_item_id, scan.unit_number, scan.booking_id, scan.partner_id],
      );
      const allocation = allocationResult.rowCount ? allocationResult.rows[0] : null;
      if (!allocation) {
        // Distinguish no allocation from an allocation that exists but lacks the
        // producer's completeness manifest. Both fail closed, with clear codes.
        const unfinalized = await client.query(
          `SELECT 1 FROM public.escrow_ticket_allocations a
           WHERE a.booking_item_id = $1 AND a.unit_number = $2 AND a.booking_id = $3 AND a.partner_id = $4`,
          [scan.booking_item_id, scan.unit_number, scan.booking_id, scan.partner_id],
        );
        if (unfinalized.rowCount) throw new ConflictException('ALLOCATION_MANIFEST_NOT_FINALIZED');
        throw new ConflictException('TICKET_ESCROW_ALLOCATION_NOT_FOUND');
      }

      try {
        validatePayoutSnapshot({
          scan,
          payment,
          allocation,
          manifest: allocation,
        });
      } catch (error) {
        const code = error instanceof Error ? error.message : 'PAYOUT_VALIDATION_FAILED';
        throw new ConflictException(code);
      }

      const walletResult = await client.query(
        `SELECT id::text AS id
         FROM public.partner_wallet_accounts
         WHERE partner_id = $1
         FOR UPDATE`,
        [allocation.partner_id],
      );
      if (!walletResult.rowCount) throw new ConflictException('PARTNER_WALLET_NOT_PROVISIONED');

      const payoutResult = await client.query(
        `INSERT INTO public.ticket_payouts
           (scan_event_id, booking_id, booking_item_id, unit_number,
            payment_verification_id, allocation_id, partner_id, amount)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::numeric)
         RETURNING id::text AS id`,
        [scan.id, scan.booking_id, scan.booking_item_id, scan.unit_number,
         payment.id, allocation.id, allocation.partner_id, allocation.net_payout],
      );
      const payoutId = payoutResult.rows[0].id;

      await client.query(
        `INSERT INTO public.partner_wallet_transactions
           (wallet_id, partner_id, payout_id, amount, transaction_type)
         VALUES ($1, $2, $3, $4::numeric, 'credit')`,
        [walletResult.rows[0].id, allocation.partner_id, payoutId, allocation.net_payout],
      );
      await client.query(
        `UPDATE public.partner_wallet_accounts
         SET balance = balance + $2::numeric, updated_at = CURRENT_TIMESTAMP
         WHERE partner_id = $1`,
        [allocation.partner_id, allocation.net_payout],
      );
      await client.query(
        `UPDATE public.escrow_ticket_allocations
         SET status = 'disbursed', disbursed_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND status = 'held'`,
        [allocation.id],
      );

      // Parent escrow status is deliberately not changed. A future reconciliation
      // process must use a finalized allocation manifest and an explicit authority.
      const balanceResult = await client.query(
        `SELECT balance::text AS balance FROM public.partner_wallet_accounts WHERE partner_id = $1`,
        [allocation.partner_id],
      );
      await client.query('COMMIT');
      return {
        success: true,
        idempotent: false,
        payout_id: payoutId,
        scan_event_id: scan.id,
        booking_id: scan.booking_id,
        booking_item_id: scan.booking_item_id,
        unit_number: scan.unit_number,
        partner_id: allocation.partner_id,
        amount: allocation.net_payout,
        wallet_balance: balanceResult.rows[0].balance,
        status: 'disbursed',
      };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      // Persist only a normalized error code after the financial transaction has
      // rolled back. Audit failure must never turn a failed payout into success.
      const rawCode = error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : 'PAYOUT_PROCESSING_FAILED';
      const errorCode = /^[A-Z0-9_]{1,80}$/.test(rawCode) ? rawCode : 'PAYOUT_PROCESSING_FAILED';
      const eventType = errorCode.startsWith('ALLOCATION_') || errorCode.includes('ALLOCATION')
        ? 'REVIEW'
        : 'FAILED';
      if (this.isUuid(input.scan_event_id)) {
        await this.db.query(
          `INSERT INTO public.payout_attempt_events (scan_event_id, event_type, error_code)
           VALUES ($1, $2, $3)`,
          [input.scan_event_id, eventType, errorCode],
        ).catch(() => undefined);
      }
      if (error instanceof Error && /relation ".*" does not exist/.test(error.message)) {
        throw new ServiceUnavailableException('PAYOUT_SCHEMA_NOT_READY');
      }
      throw error;
    } finally {
      client.release();
    }
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }
}
