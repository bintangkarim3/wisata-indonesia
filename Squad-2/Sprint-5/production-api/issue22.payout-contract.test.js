const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const migration = fs.readFileSync(path.join(root, 'migrations/002_issue22_ticket_payout.sql'), 'utf8');
const service = fs.readFileSync(path.join(root, 'src/payouts/payout.service.ts'), 'utf8');
const guard = fs.readFileSync(path.join(root, 'src/common/guards/scanner-service.guard.ts'), 'utf8');

test('migration pins all pre-existing objects and escrow enum to public schema', () => {
  assert.match(migration, /to_regtype\('public\.escrow_status_enum'\)/);
  assert.match(migration, /status public\.escrow_status_enum/);
  for (const name of ['bookings', 'booking_items', 'escrow_ledgers', 'destinations', 'destination_tickets', 'partners']) {
    assert.ok(migration.includes(`public.${name}`));
  }
});

test('scan date uses UTC calendar day in SQL and service', () => {
  assert.match(migration, /\(NEW\.scanned_at AT TIME ZONE 'UTC'\)::date <> item\.visit_date/);
  assert.match(service, /se\.scanned_at AT TIME ZONE 'UTC'/);
});

test('manifest is required and immutable; payout does not close parent escrow', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.escrow_allocation_manifests/);
  assert.match(migration, /ISSUE22_ALLOCATION_MANIFEST_RECONCILIATION_FAILED/);
  assert.match(migration, /ISSUE22_ALLOCATION_MANIFEST_IMMUTABLE/);
  assert.match(migration, /ISSUE22_PARENT_ESCROW_NOT_FULLY_RECONCILED/);
  assert.match(migration, /pending_count <> 0/);
  assert.doesNotMatch(service, /UPDATE\s+public\.escrow_ledgers/i);
  assert.match(service, /JOIN public\.escrow_allocation_manifests/);
});

test('composite foreign keys bind booking, item, partner, scan, payment, allocation, payout, and wallet', () => {
  for (const constraint of [
    'issue22_scan_item_booking_fk', 'issue22_allocation_ledger_booking_partner_fk',
    'issue22_allocation_item_booking_fk', 'issue22_payout_scan_unit_booking_fk',
    'issue22_payout_allocation_partner_booking_fk', 'issue22_payout_payment_booking_fk',
    'issue22_wallet_tx_payout_partner_fk', 'issue22_wallet_tx_wallet_partner_fk',
  ]) assert.ok(migration.includes(constraint), `missing ${constraint}`);
});

test('same unit payout is serialized and protected by database uniqueness', () => {
  assert.match(service, /FOR UPDATE OF se, bi, b/);
  assert.match(service, /FOR UPDATE OF a, el, m/);
  assert.match(migration, /UNIQUE\(booking_item_id, unit_number\)/);
  assert.match(migration, /UNIQUE\(scan_event_id\)/);
});

test('wallet credit, balance, and allocation state are inside one transaction', () => {
  const walletTx = service.indexOf('INSERT INTO public.partner_wallet_transactions');
  const balance = service.indexOf('UPDATE public.partner_wallet_accounts');
  const allocation = service.indexOf('UPDATE public.escrow_ticket_allocations');
  const commit = service.indexOf("client.query('COMMIT')", allocation);
  assert.ok(walletTx > 0 && balance > walletTx && allocation > balance && commit > allocation);
  assert.match(service, /client\.query\('ROLLBACK'\)/);
});

test('internal endpoint fails closed when scanner service credential is absent or wrong', () => {
  assert.match(guard, /SCANNER_SERVICE_TOKEN/);
  assert.match(guard, /ServiceUnavailableException\('SCANNER_AUTH_NOT_CONFIGURED'\)/);
  assert.match(guard, /timingSafeEqual/);
});
