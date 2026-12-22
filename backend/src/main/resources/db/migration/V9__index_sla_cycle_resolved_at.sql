-- Supports bounded historical resolution and average-resolution-time metrics.
CREATE INDEX idx_sla_cycles_resolved_at ON sla_cycles(resolved_at);
