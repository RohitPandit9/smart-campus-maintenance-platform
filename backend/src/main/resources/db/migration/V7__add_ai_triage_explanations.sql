ALTER TABLE complaints
    ADD COLUMN ai_category_explanation VARCHAR(600) NULL,
    ADD COLUMN ai_priority_explanation VARCHAR(600) NULL,
    ADD COLUMN ai_review_required BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN ai_fallback_reason VARCHAR(300) NULL;
