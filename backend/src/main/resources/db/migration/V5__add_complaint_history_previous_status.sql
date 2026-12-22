-- Status history now records the state before each transition (null for the
-- initial SUBMITTED entry) so the audit trail is self-contained.
ALTER TABLE complaint_status_history ADD COLUMN previous_status VARCHAR(20) NULL AFTER complaint_id;
