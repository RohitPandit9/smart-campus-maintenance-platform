-- Supports bounded event-time aggregation for monthly resolved complaint trends.
CREATE INDEX idx_complaint_resolved_at ON complaints(resolved_at);
