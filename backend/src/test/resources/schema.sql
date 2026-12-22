-- complaint_number_sequences has no JPA entity (it is managed via JdbcTemplate),
-- so Hibernate create-drop does not create it. Provide it for tests explicitly.
CREATE TABLE IF NOT EXISTS complaint_number_sequences (
 year INT PRIMARY KEY,
 next_value BIGINT NOT NULL
);
