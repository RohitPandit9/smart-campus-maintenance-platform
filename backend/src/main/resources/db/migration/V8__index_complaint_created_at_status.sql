-- Supports bounded maintenance-insights date filtering and the grouped current-status projection.
CREATE INDEX idx_complaint_created_status ON complaints(created_at, status);
