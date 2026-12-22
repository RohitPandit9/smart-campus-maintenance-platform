package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "refresh_tokens")
@Getter
@Setter
@NoArgsConstructor
public class RefreshTokenEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 36)
  private String userId;

  /** Tokens issued by rotating the same login share one family, enabling reuse detection. */
  @Column(nullable = false, length = 36)
  private String familyId;

  /** SHA-256 hex hash of the opaque token; the raw value is never persisted. */
  @Column(nullable = false, length = 64)
  private String tokenHash;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  @Column(nullable = false)
  private Instant expiresAt;

  @Column(nullable = false)
  private boolean revoked;

  @Column(length = 20)
  private String revokedReason;

  @Column(length = 36)
  private String replacedBy;
}
