-- Issue #22 — per-ticket escrow payout into the partner's internal wallet.
-- Apply after Squad-3 Sprint-1 schema. This migration defines storage contracts;
-- it does NOT implement payment webhooks, scanner persistence, allocation production,
-- or partner wallet provisioning. Those upstream writers remain required.
-- Execute with: psql -v ON_ERROR_STOP=1 -f migrations/002_issue22_ticket_payout.sql

BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.uuid_generate_v4()') IS NULL THEN
    RAISE EXCEPTION 'ISSUE22_PREREQUISITE: public.uuid_generate_v4() is unavailable';
  END IF;
  IF to_regtype('public.escrow_status_enum') IS NULL THEN
    RAISE EXCEPTION 'ISSUE22_PREREQUISITE: public.escrow_status_enum is unavailable';
  END IF;
  IF to_regclass('public.bookings') IS NULL
     OR to_regclass('public.booking_items') IS NULL
     OR to_regclass('public.escrow_ledgers') IS NULL
     OR to_regclass('public.partners') IS NULL
     OR to_regclass('public.destinations') IS NULL
     OR to_regclass('public.destination_tickets') IS NULL THEN
    RAISE EXCEPTION 'ISSUE22_PREREQUISITE: Sprint-1 booking/escrow/ticket tables are missing';
  END IF;
END $$;

-- Do not silently accept the older draft Issue #22 migration (001_ticket_payout.sql).
-- Its tables lack booking/payment/payout identity columns and cannot be upgraded
-- safely if they already contain financial history. Require explicit reconciliation.
DO $$
BEGIN
  IF to_regclass('public.ticket_scan_events') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='ticket_scan_events' AND column_name='booking_id') THEN
    RAISE EXCEPTION 'ISSUE22_LEGACY_SCHEMA: ticket_scan_events from draft migration 001 exists; reconcile before applying final migration';
  END IF;
  IF to_regclass('public.escrow_ticket_allocations') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='escrow_ticket_allocations' AND column_name='booking_id') THEN
    RAISE EXCEPTION 'ISSUE22_LEGACY_SCHEMA: escrow_ticket_allocations from draft migration 001 exists; reconcile before applying final migration';
  END IF;
  IF to_regclass('public.partner_wallet_transactions') IS NOT NULL
     AND (NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='partner_wallet_transactions' AND column_name='payout_id')
       OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='partner_wallet_transactions' AND column_name='wallet_id')) THEN
    RAISE EXCEPTION 'ISSUE22_LEGACY_SCHEMA: wallet transaction history from draft migration 001 exists; reconcile before applying final migration';
  END IF;
END $$;

-- Composite candidate keys allow the database to enforce that the referenced
-- booking and partner are the same on both sides of each relationship.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='issue22_escrow_id_booking_partner_unique' AND conrelid='public.escrow_ledgers'::regclass) THEN
    ALTER TABLE public.escrow_ledgers ADD CONSTRAINT issue22_escrow_id_booking_partner_unique UNIQUE(id, booking_id, partner_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='issue22_booking_item_id_booking_unique' AND conrelid='public.booking_items'::regclass) THEN
    ALTER TABLE public.booking_items ADD CONSTRAINT issue22_booking_item_id_booking_unique UNIQUE(id, booking_id);
  END IF;
END $$;

-- Trusted payment adapter contract. Only a verified provider integration may INSERT.
-- No webhook or provider-signature implementation is included in this issue patch.
CREATE TABLE IF NOT EXISTS public.payment_verification_records (
  id UUID PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
  provider VARCHAR(40) NOT NULL CHECK (length(btrim(provider)) > 0),
  provider_transaction_id VARCHAR(150) NOT NULL CHECK (length(btrim(provider_transaction_id)) > 0),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL CHECK (currency = 'IDR'),
  payment_status VARCHAR(20) NOT NULL CHECK (payment_status = 'succeeded'),
  verified_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT issue22_payment_provider_tx_unique UNIQUE(provider, provider_transaction_id),
  CONSTRAINT issue22_payment_id_booking_unique UNIQUE(id, booking_id)
);
CREATE INDEX IF NOT EXISTS issue22_payment_booking_verified_idx
  ON public.payment_verification_records(booking_id, verified_at DESC);

-- Scanner persistence contract. Squad 5 must write a row only after authoritative
-- QR validation and a successful atomic consume; the current mock scanner does not.
CREATE TABLE IF NOT EXISTS public.ticket_scan_events (
  id UUID PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  booking_id UUID NOT NULL,
  booking_item_id UUID NOT NULL,
  unit_number INTEGER NOT NULL CHECK (unit_number > 0),
  destination_id UUID NOT NULL REFERENCES public.destinations(id) ON DELETE RESTRICT,
  scanner_id VARCHAR(100) NOT NULL CHECK (length(btrim(scanner_id)) > 0),
  scan_status VARCHAR(10) NOT NULL CHECK (scan_status = 'SUCCESS'),
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  scanner_request_id VARCHAR(150),
  CONSTRAINT issue22_scan_one_use_unique UNIQUE(booking_item_id, unit_number),
  CONSTRAINT issue22_scan_id_item_unit_booking_unique UNIQUE(id, booking_item_id, unit_number, booking_id),
  CONSTRAINT issue22_scan_item_booking_fk FOREIGN KEY(booking_item_id, booking_id)
    REFERENCES public.booking_items(id, booking_id) ON DELETE RESTRICT,
  CONSTRAINT issue22_scan_request_unique UNIQUE(scanner_request_id)
);
CREATE INDEX IF NOT EXISTS issue22_scan_destination_time_idx
  ON public.ticket_scan_events(destination_id, scanned_at DESC);

-- Allocation rows are per ticket unit. Their amounts are authored by the
-- authoritative escrow allocation producer; this migration never derives them.
CREATE TABLE IF NOT EXISTS public.escrow_ticket_allocations (
  id UUID PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  escrow_ledger_id UUID NOT NULL,
  booking_id UUID NOT NULL,
  booking_item_id UUID NOT NULL,
  unit_number INTEGER NOT NULL CHECK (unit_number > 0),
  partner_id UUID NOT NULL,
  gross_amount NUMERIC(14,2) NOT NULL CHECK (gross_amount > 0),
  platform_fee NUMERIC(14,2) NOT NULL CHECK (platform_fee >= 0),
  net_payout NUMERIC(14,2) NOT NULL CHECK (net_payout > 0 AND net_payout = gross_amount - platform_fee),
  status public.escrow_status_enum NOT NULL DEFAULT 'held',
  disbursed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT issue22_allocation_unit_unique UNIQUE(booking_item_id, unit_number),
  CONSTRAINT issue22_allocation_id_item_unit_partner_booking_unique UNIQUE(id, booking_item_id, unit_number, partner_id, booking_id),
  CONSTRAINT issue22_allocation_ledger_booking_partner_fk FOREIGN KEY(escrow_ledger_id, booking_id, partner_id)
    REFERENCES public.escrow_ledgers(id, booking_id, partner_id) ON DELETE RESTRICT,
  CONSTRAINT issue22_allocation_item_booking_fk FOREIGN KEY(booking_item_id, booking_id)
    REFERENCES public.booking_items(id, booking_id) ON DELETE RESTRICT,
  CONSTRAINT issue22_allocation_disbursed_timestamp CHECK ((status = 'disbursed') = (disbursed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS issue22_allocation_ledger_status_idx
  ON public.escrow_ticket_allocations(escrow_ledger_id, status);

-- Authoritative completeness acknowledgement. Payout is disabled until the
-- producer inserts a finalized manifest AFTER all unit allocations exist.
-- expected_count and expected_net_payout must reconcile exactly to the ledger.
CREATE TABLE IF NOT EXISTS public.escrow_allocation_manifests (
  escrow_ledger_id UUID PRIMARY KEY,
  booking_id UUID NOT NULL,
  partner_id UUID NOT NULL,
  expected_allocation_count INTEGER NOT NULL CHECK (expected_allocation_count > 0),
  expected_gross_amount NUMERIC(14,2) NOT NULL CHECK (expected_gross_amount > 0),
  expected_platform_fee NUMERIC(14,2) NOT NULL CHECK (expected_platform_fee >= 0),
  expected_net_payout NUMERIC(14,2) NOT NULL CHECK (expected_net_payout > 0 AND expected_net_payout = expected_gross_amount - expected_platform_fee),
  source_reference VARCHAR(150) NOT NULL CHECK (length(btrim(source_reference)) > 0),
  finalized_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT issue22_manifest_ledger_booking_partner_fk FOREIGN KEY(escrow_ledger_id, booking_id, partner_id)
    REFERENCES public.escrow_ledgers(id, booking_id, partner_id) ON DELETE RESTRICT
);

-- Wallet account provisioning is an external prerequisite. No account is created
-- by this migration or payout endpoint.
CREATE TABLE IF NOT EXISTS public.partner_wallet_accounts (
  id UUID PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  partner_id UUID NOT NULL UNIQUE REFERENCES public.partners(id) ON DELETE RESTRICT,
  balance NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT issue22_wallet_id_partner_unique UNIQUE(id, partner_id)
);

CREATE TABLE IF NOT EXISTS public.ticket_payouts (
  id UUID PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  scan_event_id UUID NOT NULL,
  booking_id UUID NOT NULL,
  booking_item_id UUID NOT NULL,
  unit_number INTEGER NOT NULL CHECK (unit_number > 0),
  payment_verification_id UUID NOT NULL,
  allocation_id UUID NOT NULL UNIQUE,
  partner_id UUID NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT issue22_payout_scan_unique UNIQUE(scan_event_id),
  CONSTRAINT issue22_payout_unit_unique UNIQUE(booking_item_id, unit_number),
  CONSTRAINT issue22_payout_id_partner_unique UNIQUE(id, partner_id),
  CONSTRAINT issue22_payout_scan_unit_booking_fk FOREIGN KEY(scan_event_id, booking_item_id, unit_number, booking_id)
    REFERENCES public.ticket_scan_events(id, booking_item_id, unit_number, booking_id) ON DELETE RESTRICT,
  CONSTRAINT issue22_payout_allocation_partner_booking_fk FOREIGN KEY(allocation_id, booking_item_id, unit_number, partner_id, booking_id)
    REFERENCES public.escrow_ticket_allocations(id, booking_item_id, unit_number, partner_id, booking_id) ON DELETE RESTRICT,
  CONSTRAINT issue22_payout_payment_booking_fk FOREIGN KEY(payment_verification_id, booking_id)
    REFERENCES public.payment_verification_records(id, booking_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS issue22_payout_partner_created_idx
  ON public.ticket_payouts(partner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.partner_wallet_transactions (
  id UUID PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  wallet_id UUID NOT NULL,
  partner_id UUID NOT NULL,
  payout_id UUID NOT NULL UNIQUE,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type = 'credit'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT issue22_wallet_tx_payout_partner_fk FOREIGN KEY(payout_id, partner_id)
    REFERENCES public.ticket_payouts(id, partner_id) ON DELETE RESTRICT,
  CONSTRAINT issue22_wallet_tx_wallet_partner_fk FOREIGN KEY(wallet_id, partner_id)
    REFERENCES public.partner_wallet_accounts(id, partner_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS issue22_wallet_tx_partner_created_idx
  ON public.partner_wallet_transactions(partner_id, created_at DESC);

-- Allocation writer serializes on its parent ledger and cannot change allocations
-- after a finalized completeness manifest exists.
CREATE OR REPLACE FUNCTION public.issue22_guard_allocation_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE has_manifest BOOLEAN;
BEGIN
  -- Global lock order: booking_item first, then escrow_ledger. PayoutService
  -- already holds the booking_item lock before it locks the parent ledger.
  IF TG_OP = 'UPDATE' THEN
    PERFORM 1 FROM public.booking_items
      WHERE id IN (OLD.booking_item_id, NEW.booking_item_id) ORDER BY id FOR SHARE;
    PERFORM 1 FROM public.escrow_ledgers
      WHERE id IN (OLD.escrow_ledger_id, NEW.escrow_ledger_id) ORDER BY id FOR UPDATE;
    SELECT EXISTS (SELECT 1 FROM public.escrow_allocation_manifests
                   WHERE escrow_ledger_id IN (OLD.escrow_ledger_id, NEW.escrow_ledger_id))
      INTO has_manifest;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM 1 FROM public.booking_items WHERE id = OLD.booking_item_id FOR SHARE;
    PERFORM 1 FROM public.escrow_ledgers WHERE id = OLD.escrow_ledger_id FOR UPDATE;
    SELECT EXISTS (SELECT 1 FROM public.escrow_allocation_manifests
                   WHERE escrow_ledger_id = OLD.escrow_ledger_id) INTO has_manifest;
  ELSE
    PERFORM 1 FROM public.booking_items WHERE id = NEW.booking_item_id FOR SHARE;
    PERFORM 1 FROM public.escrow_ledgers WHERE id = NEW.escrow_ledger_id FOR UPDATE;
    SELECT EXISTS (SELECT 1 FROM public.escrow_allocation_manifests
                   WHERE escrow_ledger_id = NEW.escrow_ledger_id) INTO has_manifest;
  END IF;

  IF has_manifest THEN
    -- The sole permitted post-finalization mutation is the payout service's
    -- held -> disbursed state transition after the payout row has been inserted.
    IF TG_OP = 'UPDATE'
       AND OLD.status = 'held' AND NEW.status = 'disbursed'
       AND NEW.disbursed_at IS NOT NULL
       AND NEW.escrow_ledger_id = OLD.escrow_ledger_id
       AND NEW.booking_id = OLD.booking_id
       AND NEW.booking_item_id = OLD.booking_item_id
       AND NEW.unit_number = OLD.unit_number
       AND NEW.partner_id = OLD.partner_id
       AND NEW.gross_amount = OLD.gross_amount
       AND NEW.platform_fee = OLD.platform_fee
       AND NEW.net_payout = OLD.net_payout
       AND EXISTS (SELECT 1 FROM public.ticket_payouts p WHERE p.allocation_id = OLD.id) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'ISSUE22_ALLOCATION_MANIFEST_FINALIZED';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
DROP TRIGGER IF EXISTS issue22_allocation_mutation_guard ON public.escrow_ticket_allocations;
CREATE TRIGGER issue22_allocation_mutation_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.escrow_ticket_allocations
  FOR EACH ROW EXECUTE FUNCTION public.issue22_guard_allocation_mutation();

CREATE OR REPLACE FUNCTION public.issue22_validate_allocation() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE item RECORD; ledger RECORD;
BEGIN
  -- Match the same booking_item -> escrow_ledger lock order as the payout path.
  SELECT bi.item_type, bi.quantity, dt.destination_id, d.managed_by_partner_id
    INTO item
  FROM public.booking_items bi
  JOIN public.destination_tickets dt ON dt.id = bi.item_reference_id
  JOIN public.destinations d ON d.id = dt.destination_id
  WHERE bi.id = NEW.booking_item_id AND bi.booking_id = NEW.booking_id
  FOR SHARE OF bi, dt, d;
  IF NOT FOUND OR item.item_type <> 'ticket' OR NEW.unit_number > item.quantity
     OR item.managed_by_partner_id IS NULL OR item.managed_by_partner_id <> NEW.partner_id THEN
    RAISE EXCEPTION 'ISSUE22_ALLOCATION_TICKET_PARTNER_MISMATCH';
  END IF;
  SELECT el.booking_id, el.partner_id, el.net_payout, el.status
    INTO ledger FROM public.escrow_ledgers el WHERE el.id = NEW.escrow_ledger_id FOR UPDATE;
  IF NOT FOUND OR ledger.booking_id <> NEW.booking_id OR ledger.partner_id <> NEW.partner_id
     OR ledger.status IS DISTINCT FROM 'held' OR NEW.net_payout > ledger.net_payout THEN
    RAISE EXCEPTION 'ISSUE22_ALLOCATION_LEDGER_MISMATCH';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_allocation_validate ON public.escrow_ticket_allocations;
CREATE TRIGGER issue22_allocation_validate BEFORE INSERT OR UPDATE ON public.escrow_ticket_allocations
  FOR EACH ROW EXECUTE FUNCTION public.issue22_validate_allocation();

-- Finalization validates complete count and exact total against the parent escrow.
CREATE OR REPLACE FUNCTION public.issue22_validate_allocation_manifest() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE ledger RECORD; actual_count BIGINT; actual_gross NUMERIC(14,2); actual_fee NUMERIC(14,2); actual_total NUMERIC(14,2);
BEGIN
  SELECT booking_id, partner_id, gross_amount, platform_fee, net_payout, status INTO ledger
    FROM public.escrow_ledgers WHERE id = NEW.escrow_ledger_id FOR UPDATE;
  IF NOT FOUND OR ledger.booking_id <> NEW.booking_id OR ledger.partner_id <> NEW.partner_id OR ledger.status IS DISTINCT FROM 'held' THEN
    RAISE EXCEPTION 'ISSUE22_MANIFEST_LEDGER_MISMATCH';
  END IF;
  SELECT COUNT(*), COALESCE(SUM(gross_amount), 0), COALESCE(SUM(platform_fee), 0), COALESCE(SUM(net_payout), 0)
    INTO actual_count, actual_gross, actual_fee, actual_total
    FROM public.escrow_ticket_allocations WHERE escrow_ledger_id = NEW.escrow_ledger_id;
  IF actual_count <> NEW.expected_allocation_count
     OR actual_gross <> NEW.expected_gross_amount OR actual_gross <> ledger.gross_amount
     OR actual_fee <> NEW.expected_platform_fee OR actual_fee <> ledger.platform_fee
     OR actual_total <> NEW.expected_net_payout OR actual_total <> ledger.net_payout THEN
    RAISE EXCEPTION 'ISSUE22_ALLOCATION_MANIFEST_RECONCILIATION_FAILED';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_manifest_validate ON public.escrow_allocation_manifests;
CREATE TRIGGER issue22_manifest_validate BEFORE INSERT OR UPDATE ON public.escrow_allocation_manifests
  FOR EACH ROW EXECUTE FUNCTION public.issue22_validate_allocation_manifest();

CREATE OR REPLACE FUNCTION public.issue22_manifest_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'ISSUE22_ALLOCATION_MANIFEST_IMMUTABLE'; END $$;
DROP TRIGGER IF EXISTS issue22_manifest_no_mutation ON public.escrow_allocation_manifests;
CREATE TRIGGER issue22_manifest_no_mutation BEFORE UPDATE OR DELETE ON public.escrow_allocation_manifests
  FOR EACH ROW EXECUTE FUNCTION public.issue22_manifest_immutable();

CREATE OR REPLACE FUNCTION public.issue22_guard_parent_ledger_after_manifest() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE manifest_count INTEGER; manifest_total NUMERIC(14,2); allocation_count BIGINT;
        allocation_total NUMERIC(14,2); pending_count BIGINT;
BEGIN
  IF EXISTS (SELECT 1 FROM public.escrow_allocation_manifests WHERE escrow_ledger_id = OLD.id)
     AND (NEW.booking_id IS DISTINCT FROM OLD.booking_id
       OR NEW.partner_id IS DISTINCT FROM OLD.partner_id
       OR NEW.gross_amount IS DISTINCT FROM OLD.gross_amount
       OR NEW.platform_fee IS DISTINCT FROM OLD.platform_fee
       OR NEW.net_payout IS DISTINCT FROM OLD.net_payout) THEN
    RAISE EXCEPTION 'ISSUE22_ESCROW_LEDGER_FINALIZED';
  END IF;
  IF NEW.status = 'disbursed' AND OLD.status IS DISTINCT FROM 'disbursed' THEN
    SELECT expected_allocation_count, expected_net_payout INTO manifest_count, manifest_total
      FROM public.escrow_allocation_manifests WHERE escrow_ledger_id = OLD.id;
    SELECT COUNT(*), COALESCE(SUM(net_payout), 0), COUNT(*) FILTER (WHERE status <> 'disbursed')
      INTO allocation_count, allocation_total, pending_count
      FROM public.escrow_ticket_allocations WHERE escrow_ledger_id = OLD.id;
    IF manifest_count IS NULL OR manifest_count <> allocation_count OR pending_count <> 0
       OR manifest_total <> OLD.net_payout OR allocation_total <> OLD.net_payout
       OR NEW.disbursed_at IS NULL THEN
      RAISE EXCEPTION 'ISSUE22_PARENT_ESCROW_NOT_FULLY_RECONCILED';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_parent_ledger_immutable_after_manifest ON public.escrow_ledgers;
CREATE TRIGGER issue22_parent_ledger_immutable_after_manifest BEFORE UPDATE ON public.escrow_ledgers
  FOR EACH ROW EXECUTE FUNCTION public.issue22_guard_parent_ledger_after_manifest();

-- Prevent later edits to the ticket identity that existing scan/allocation rows rely on.
CREATE OR REPLACE FUNCTION public.issue22_protect_booking_item_identity() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.booking_id IS DISTINCT FROM OLD.booking_id
      OR NEW.item_type IS DISTINCT FROM OLD.item_type
      OR NEW.item_reference_id IS DISTINCT FROM OLD.item_reference_id
      OR NEW.visit_date IS DISTINCT FROM OLD.visit_date
      OR NEW.quantity IS DISTINCT FROM OLD.quantity)
     AND (EXISTS (SELECT 1 FROM public.ticket_scan_events WHERE booking_item_id = OLD.id)
       OR EXISTS (SELECT 1 FROM public.escrow_ticket_allocations WHERE booking_item_id = OLD.id)) THEN
    RAISE EXCEPTION 'ISSUE22_BOOKING_ITEM_HAS_FINANCIAL_OR_SCAN_RECORDS';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_booking_item_identity_guard ON public.booking_items;
CREATE TRIGGER issue22_booking_item_identity_guard BEFORE UPDATE ON public.booking_items
  FOR EACH ROW EXECUTE FUNCTION public.issue22_protect_booking_item_identity();

CREATE OR REPLACE FUNCTION public.issue22_protect_ticket_destination() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.destination_id IS DISTINCT FROM OLD.destination_id
     AND EXISTS (
       SELECT 1 FROM public.booking_items bi
       WHERE bi.item_type = 'ticket' AND bi.item_reference_id = OLD.id
         AND (EXISTS (SELECT 1 FROM public.ticket_scan_events se WHERE se.booking_item_id = bi.id)
           OR EXISTS (SELECT 1 FROM public.escrow_ticket_allocations a WHERE a.booking_item_id = bi.id))
     ) THEN
    RAISE EXCEPTION 'ISSUE22_TICKET_DESTINATION_HAS_SCAN_OR_ALLOCATION';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_ticket_destination_guard ON public.destination_tickets;
CREATE TRIGGER issue22_ticket_destination_guard BEFORE UPDATE ON public.destination_tickets
  FOR EACH ROW EXECUTE FUNCTION public.issue22_protect_ticket_destination();

CREATE OR REPLACE FUNCTION public.issue22_protect_destination_partner() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.managed_by_partner_id IS DISTINCT FROM OLD.managed_by_partner_id
     AND EXISTS (
       SELECT 1 FROM public.destination_tickets dt
       JOIN public.booking_items bi ON bi.item_type = 'ticket' AND bi.item_reference_id = dt.id
       WHERE dt.destination_id = OLD.id
         AND (EXISTS (SELECT 1 FROM public.ticket_scan_events se WHERE se.booking_item_id = bi.id)
           OR EXISTS (SELECT 1 FROM public.escrow_ticket_allocations a WHERE a.booking_item_id = bi.id))
     ) THEN
    RAISE EXCEPTION 'ISSUE22_DESTINATION_PARTNER_HAS_SCAN_OR_ALLOCATION';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_destination_partner_guard ON public.destinations;
CREATE TRIGGER issue22_destination_partner_guard BEFORE UPDATE ON public.destinations
  FOR EACH ROW EXECUTE FUNCTION public.issue22_protect_destination_partner();

CREATE OR REPLACE FUNCTION public.issue22_validate_scan_event() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE item RECORD;
BEGIN
  SELECT bi.item_type, bi.quantity, bi.visit_date, dt.destination_id
    INTO item
  FROM public.booking_items bi
  JOIN public.destination_tickets dt ON dt.id = bi.item_reference_id
  WHERE bi.id = NEW.booking_item_id AND bi.booking_id = NEW.booking_id
  FOR SHARE OF bi, dt;
  IF NOT FOUND OR item.item_type <> 'ticket' OR NEW.unit_number > item.quantity
     OR NEW.destination_id <> item.destination_id
     OR (NEW.scanned_at AT TIME ZONE 'UTC')::date <> item.visit_date THEN
    RAISE EXCEPTION 'ISSUE22_INVALID_TICKET_SCAN_EVENT';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_scan_validate ON public.ticket_scan_events;
CREATE TRIGGER issue22_scan_validate BEFORE INSERT OR UPDATE ON public.ticket_scan_events
  FOR EACH ROW EXECUTE FUNCTION public.issue22_validate_scan_event();

CREATE OR REPLACE FUNCTION public.issue22_prevent_scan_mutation_after_payout() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.ticket_payouts p WHERE p.scan_event_id = OLD.id) THEN
    RAISE EXCEPTION 'ISSUE22_SCAN_EVENT_ALREADY_PAID';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
DROP TRIGGER IF EXISTS issue22_scan_immutable_after_payout ON public.ticket_scan_events;
CREATE TRIGGER issue22_scan_immutable_after_payout BEFORE UPDATE OR DELETE ON public.ticket_scan_events
  FOR EACH ROW EXECUTE FUNCTION public.issue22_prevent_scan_mutation_after_payout();

CREATE OR REPLACE FUNCTION public.issue22_validate_payout() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE allocated NUMERIC(14,2); allocation_partner UUID; payment_amount NUMERIC(14,2); booking_amount NUMERIC(14,2);
BEGIN
  SELECT a.net_payout, a.partner_id INTO allocated, allocation_partner
    FROM public.escrow_ticket_allocations a WHERE a.id = NEW.allocation_id;
  SELECT p.amount, b.total_amount INTO payment_amount, booking_amount
    FROM public.payment_verification_records p JOIN public.bookings b ON b.id = p.booking_id
    WHERE p.id = NEW.payment_verification_id AND p.booking_id = NEW.booking_id
      AND p.payment_status = 'succeeded' AND p.currency = 'IDR' AND p.verified_at IS NOT NULL;
  IF allocated IS NULL OR NEW.amount <> allocated OR allocation_partner <> NEW.partner_id THEN
    RAISE EXCEPTION 'ISSUE22_PAYOUT_AMOUNT_OR_PARTNER_MISMATCH';
  END IF;
  IF payment_amount IS NULL OR payment_amount <> booking_amount THEN
    RAISE EXCEPTION 'ISSUE22_PAYMENT_VERIFICATION_MISMATCH';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_payout_validate ON public.ticket_payouts;
CREATE TRIGGER issue22_payout_validate BEFORE INSERT OR UPDATE ON public.ticket_payouts
  FOR EACH ROW EXECUTE FUNCTION public.issue22_validate_payout();

CREATE OR REPLACE FUNCTION public.issue22_validate_wallet_transaction() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE payout_amount NUMERIC(14,2); payout_partner UUID;
BEGIN
  SELECT amount, partner_id INTO payout_amount, payout_partner
    FROM public.ticket_payouts WHERE id = NEW.payout_id;
  IF payout_amount IS NULL OR payout_amount <> NEW.amount OR payout_partner <> NEW.partner_id THEN
    RAISE EXCEPTION 'ISSUE22_WALLET_TX_PAYOUT_MISMATCH';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS issue22_wallet_tx_validate ON public.partner_wallet_transactions;
CREATE TRIGGER issue22_wallet_tx_validate BEFORE INSERT OR UPDATE ON public.partner_wallet_transactions
  FOR EACH ROW EXECUTE FUNCTION public.issue22_validate_wallet_transaction();

CREATE OR REPLACE FUNCTION public.issue22_financial_record_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'ISSUE22_FINANCIAL_RECORD_IMMUTABLE'; END $$;
DROP TRIGGER IF EXISTS issue22_payout_immutable ON public.ticket_payouts;
CREATE TRIGGER issue22_payout_immutable BEFORE UPDATE OR DELETE ON public.ticket_payouts
  FOR EACH ROW EXECUTE FUNCTION public.issue22_financial_record_immutable();
DROP TRIGGER IF EXISTS issue22_wallet_tx_immutable ON public.partner_wallet_transactions;
CREATE TRIGGER issue22_wallet_tx_immutable BEFORE UPDATE OR DELETE ON public.partner_wallet_transactions
  FOR EACH ROW EXECUTE FUNCTION public.issue22_financial_record_immutable();

-- Financial evidence is append-only once referenced by a payout.
CREATE OR REPLACE FUNCTION public.issue22_prevent_payment_mutation_after_payout() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.ticket_payouts p WHERE p.payment_verification_id = OLD.id) THEN
    RAISE EXCEPTION 'ISSUE22_PAYMENT_EVIDENCE_ALREADY_PAID';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
DROP TRIGGER IF EXISTS issue22_payment_immutable_after_payout ON public.payment_verification_records;
CREATE TRIGGER issue22_payment_immutable_after_payout BEFORE UPDATE OR DELETE ON public.payment_verification_records
  FOR EACH ROW EXECUTE FUNCTION public.issue22_prevent_payment_mutation_after_payout();

COMMIT;
