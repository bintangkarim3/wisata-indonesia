const test = require('node:test');
const assert = require('node:assert/strict');
const { cents, validatePayoutSnapshot } = require('../src/payouts/payout-policy');

function snapshot(overrides = {}) {
  return {
    scan: {
      scan_status: 'SUCCESS', destination_id: 'dest-1', ticket_destination_id: 'dest-1',
      visit_date: '2026-12-20', scanned_date_utc: '2026-12-20', unit_number: 1,
      quantity: 2, booking_status: 'confirmed', partner_id: 'partner-1',
    },
    payment: {
      payment_status: 'succeeded', verified_at: '2026-12-19T10:00:00Z',
      amount: '1000.00', booking_total: '1000.00', currency: 'IDR',
    },
    allocation: {
      partner_id: 'partner-1', ledger_partner_id: 'partner-1',
      allocation_status: 'held', escrow_status: 'held', net_payout: '400.25',
      ledger_gross_amount: '1000.00', ledger_platform_fee: '199.50', ledger_net_payout: '800.50',
      expected_allocation_count: 2, expected_gross_amount: '1000.00', expected_platform_fee: '199.50',
      expected_net_payout: '800.50', actual_allocation_count: 2, allocated_gross_total: '1000.00',
      allocated_fee_total: '199.50', allocated_total: '800.50',
    },
    manifest: { finalized_at: '2026-12-19T11:00:00Z', expected_allocation_count: 2,
      expected_gross_amount: '1000.00', expected_platform_fee: '199.50', expected_net_payout: '800.50' },
    ...overrides,
  };
}

test('accepts a valid confirmed booking only with payment proof and finalized exact allocation', () => {
  assert.deepEqual(validatePayoutSnapshot(snapshot()), { amount: '400.25' });
});

test('compares monetary values in integer cents without floating point', () => {
  assert.equal(cents('0.10') + cents('0.20'), 30n);
  assert.equal(cents('0.001'), null);
});

test('rejects invalid or already-used scan status', () => {
  for (const status of ['INVALID', 'USED', 'ALREADY_USED']) {
    assert.throws(() => validatePayoutSnapshot(snapshot({ scan: { ...snapshot().scan, scan_status: status } })), /SCAN_EVENT_NOT_VALID/);
  }
});

test('rejects scan destination mismatch and UTC visit-date mismatch', () => {
  assert.throws(() => validatePayoutSnapshot(snapshot({ scan: { ...snapshot().scan, destination_id: 'other' } })), /SCAN_DESTINATION_MISMATCH/);
  assert.throws(() => validatePayoutSnapshot(snapshot({ scan: { ...snapshot().scan, scanned_date_utc: '2026-12-21' } })), /SCAN_DATE_MISMATCH/);
});

test('rejects out-of-range ticket unit', () => {
  assert.throws(() => validatePayoutSnapshot(snapshot({ scan: { ...snapshot().scan, unit_number: 3 } })), /TICKET_UNIT_MISMATCH/);
});

test('rejects unpaid, cancelled, and refunded bookings even if a caller supplies a scan', () => {
  for (const status of ['unpaid', 'cancelled', 'refunded']) {
    assert.throws(() => validatePayoutSnapshot(snapshot({ scan: { ...snapshot().scan, booking_status: status } })), /BOOKING_NOT_ELIGIBLE/);
  }
});

test('rejects missing or mismatched payment evidence', () => {
  assert.throws(() => validatePayoutSnapshot(snapshot({ payment: null })), /PAYMENT_NOT_VERIFIED/);
  assert.throws(() => validatePayoutSnapshot(snapshot({ payment: { ...snapshot().payment, amount: '999.99' } })), /PAYMENT_AMOUNT_MISMATCH/);
  assert.throws(() => validatePayoutSnapshot(snapshot({ payment: { ...snapshot().payment, currency: 'USD' } })), /PAYMENT_AMOUNT_MISMATCH/);
});

test('rejects missing allocation and partner mismatch', () => {
  assert.throws(() => validatePayoutSnapshot(snapshot({ allocation: null })), /TICKET_ESCROW_ALLOCATION_NOT_FOUND/);
  assert.throws(() => validatePayoutSnapshot(snapshot({ allocation: { ...snapshot().allocation, partner_id: 'other' } })), /TICKET_ESCROW_ALLOCATION_MISMATCH/);
});

test('rejects allocation without held escrow status or finalized manifest', () => {
  assert.throws(() => validatePayoutSnapshot(snapshot({ allocation: { ...snapshot().allocation, escrow_status: 'refunded' } })), /ESCROW_NOT_ELIGIBLE/);
  assert.throws(() => validatePayoutSnapshot(snapshot({ manifest: null })), /ALLOCATION_MANIFEST_NOT_FINALIZED/);
});

test('rejects incomplete allocation manifest', () => {
  assert.throws(() => validatePayoutSnapshot(snapshot({ allocation: { ...snapshot().allocation, actual_allocation_count: 1 } })), /ALLOCATION_RECONCILIATION_FAILED/);
});

test('rejects allocation total above or below the parent escrow amount', () => {
  assert.throws(() => validatePayoutSnapshot(snapshot({ allocation: { ...snapshot().allocation, allocated_total: '900.00' } })), /ALLOCATION_RECONCILIATION_FAILED/);
  assert.throws(() => validatePayoutSnapshot(snapshot({ allocation: { ...snapshot().allocation, ledger_net_payout: '700.00' } })), /ALLOCATION_RECONCILIATION_FAILED/);
});

test('rejects gross or platform-fee totals that do not reconcile with escrow', () => {
  assert.throws(() => validatePayoutSnapshot(snapshot({ allocation: { ...snapshot().allocation, allocated_gross_total: '999.99' } })), /ALLOCATION_RECONCILIATION_FAILED/);
  assert.throws(() => validatePayoutSnapshot(snapshot({ allocation: { ...snapshot().allocation, allocated_fee_total: '199.49' } })), /ALLOCATION_RECONCILIATION_FAILED/);
});
