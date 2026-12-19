'use strict';

/** Convert a non-negative NUMERIC(14,2) string to integer cents without floats. */
function cents(value) {
  const text = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  return BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
}

function reject(code) {
  const error = new Error(code);
  error.code = code;
  throw error;
}

/**
 * Pure eligibility gate shared by the payout service and behavior tests.
 * Amounts are compared as integer cents; no amount is calculated or apportioned.
 */
function validatePayoutSnapshot(snapshot) {
  const { scan, payment, allocation, manifest } = snapshot;
  if (!scan || scan.scan_status !== 'SUCCESS') reject('SCAN_EVENT_NOT_VALID');
  if (scan.destination_id !== scan.ticket_destination_id) reject('SCAN_DESTINATION_MISMATCH');
  if (scan.visit_date !== scan.scanned_date_utc) reject('SCAN_DATE_MISMATCH');
  if (!Number.isInteger(Number(scan.unit_number)) || Number(scan.unit_number) < 1 || Number(scan.unit_number) > Number(scan.quantity)) {
    reject('TICKET_UNIT_MISMATCH');
  }
  if (!['paid', 'confirmed', 'completed'].includes(scan.booking_status)) reject('BOOKING_NOT_ELIGIBLE');

  if (!payment || payment.payment_status !== 'succeeded' || !payment.verified_at) reject('PAYMENT_NOT_VERIFIED');
  const paid = cents(payment.amount);
  const bookingTotal = cents(payment.booking_total);
  if (paid === null || bookingTotal === null || paid !== bookingTotal || payment.currency !== 'IDR') {
    reject('PAYMENT_AMOUNT_MISMATCH');
  }

  if (!allocation) reject('TICKET_ESCROW_ALLOCATION_NOT_FOUND');
  if (allocation.partner_id !== scan.partner_id || allocation.ledger_partner_id !== scan.partner_id) {
    reject('TICKET_ESCROW_ALLOCATION_MISMATCH');
  }
  if (allocation.allocation_status !== 'held' || allocation.escrow_status !== 'held') reject('ESCROW_NOT_ELIGIBLE');
  if (!manifest || !manifest.finalized_at) reject('ALLOCATION_MANIFEST_NOT_FINALIZED');

  const amount = cents(allocation.net_payout);
  const ledgerGross = cents(allocation.ledger_gross_amount);
  const ledgerFee = cents(allocation.ledger_platform_fee);
  const ledgerTotal = cents(allocation.ledger_net_payout);
  const manifestGross = cents(manifest.expected_gross_amount);
  const manifestFee = cents(manifest.expected_platform_fee);
  const manifestTotal = cents(manifest.expected_net_payout);
  const allocatedGross = cents(allocation.allocated_gross_total);
  const allocatedFee = cents(allocation.allocated_fee_total);
  const allocatedTotal = cents(allocation.allocated_total);
  const expectedCount = Number(manifest.expected_allocation_count);
  const actualCount = Number(allocation.actual_allocation_count);
  if (amount === null || amount <= 0n || ledgerGross === null || ledgerFee === null || ledgerTotal === null ||
      manifestGross === null || manifestFee === null || manifestTotal === null || allocatedGross === null ||
      allocatedFee === null || allocatedTotal === null || !Number.isInteger(expectedCount) || expectedCount <= 0 ||
      actualCount !== expectedCount || allocatedGross !== manifestGross || manifestGross !== ledgerGross ||
      allocatedFee !== manifestFee || manifestFee !== ledgerFee || allocatedTotal !== manifestTotal ||
      manifestTotal !== ledgerTotal || amount > ledgerTotal) {
    reject('ALLOCATION_RECONCILIATION_FAILED');
  }
  return { amount: String(allocation.net_payout) };
}

module.exports = { cents, validatePayoutSnapshot };
