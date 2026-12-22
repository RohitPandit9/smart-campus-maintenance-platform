CREATE TABLE refresh_tokens (
 id VARCHAR(36) PRIMARY KEY,
 user_id VARCHAR(36) NOT NULL,
 family_id VARCHAR(36) NOT NULL,
 token_hash VARCHAR(64) NOT NULL,
 created_at TIMESTAMP(6) NOT NULL,
 expires_at TIMESTAMP(6) NOT NULL,
 revoked BOOLEAN NOT NULL DEFAULT FALSE,
 revoked_reason VARCHAR(20),
 replaced_by VARCHAR(36),
 UNIQUE KEY uq_refresh_tokens_hash(token_hash),
 INDEX idx_refresh_tokens_user(user_id),
 INDEX idx_refresh_tokens_family(family_id),
 INDEX idx_refresh_tokens_expires(expires_at),
 CONSTRAINT fk_refresh_tokens_user FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
