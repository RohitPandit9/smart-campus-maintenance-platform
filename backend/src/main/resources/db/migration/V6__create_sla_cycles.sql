-- SLA cycle snapshots. A cycle starts at complaint creation and again after every reopen.
-- Rule hours are snapshotted so later SLA rule edits do not recalculate historical deadlines.
CREATE TABLE sla_cycles (
 id VARCHAR(36) PRIMARY KEY,
 complaint_id VARCHAR(30) NOT NULL,
 cycle_number INT NOT NULL,
 started_at TIMESTAMP(6) NOT NULL,
 acknowledge_hours INT NOT NULL,
 resolve_hours INT NOT NULL,
 ack_deadline_at TIMESTAMP(6) NOT NULL,
 resolve_deadline_at TIMESTAMP(6) NOT NULL,
 acknowledged_at TIMESTAMP(6),
 resolved_at TIMESTAMP(6),
 ack_breached BOOLEAN NOT NULL DEFAULT FALSE,
 resolve_breached BOOLEAN NOT NULL DEFAULT FALSE,
 UNIQUE KEY uq_sla_cycles_complaint_cycle(complaint_id, cycle_number),
 INDEX idx_sla_cycles_complaint(complaint_id),
 INDEX idx_sla_cycles_resolve_deadline(resolve_deadline_at),
 INDEX idx_sla_cycles_ack_deadline(ack_deadline_at),
 CONSTRAINT fk_sla_cycles_complaint FOREIGN KEY(complaint_id) REFERENCES complaints(complaint_number)
) ENGINE=InnoDB;
