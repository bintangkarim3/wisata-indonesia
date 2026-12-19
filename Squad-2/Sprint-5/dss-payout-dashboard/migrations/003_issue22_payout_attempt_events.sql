-- Issue #22 DSS: durable audit events for payout failures/review.
-- Run after 002_issue22_ticket_payout.sql. No synthetic success events are inserted.
BEGIN;
CREATE TABLE IF NOT EXISTS public.payout_attempt_events (
  id UUID PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  scan_event_id UUID,
  event_type VARCHAR(10) NOT NULL CHECK (event_type IN ('FAILED', 'REVIEW')),
  error_code VARCHAR(80) NOT NULL CHECK (error_code ~ '^[A-Z0-9_]+$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT issue22_attempt_scan_fk FOREIGN KEY (scan_event_id)
    REFERENCES public.ticket_scan_events(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS issue22_attempt_type_time_idx
  ON public.payout_attempt_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS issue22_attempt_scan_idx
  ON public.payout_attempt_events(scan_event_id, created_at DESC);
COMMIT;
