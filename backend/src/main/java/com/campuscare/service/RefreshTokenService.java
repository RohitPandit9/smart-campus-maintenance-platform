package com.campuscare.service;

import com.campuscare.domain.RefreshTokenEntity;
import com.campuscare.repository.RefreshTokenRepository;
import com.campuscare.security.InvalidTokenException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Opaque refresh tokens with rotation and reuse detection. Only SHA-256 hashes are stored, so a
 * database leak does not expose usable tokens. Each login starts a token family; every rotation
 * revokes the presented token and issues a successor in the same family. Presenting an
 * already-revoked token is treated as theft and revokes the whole family.
 */
@Service
public class RefreshTokenService {
  private final RefreshTokenRepository tokens;
  private final Duration ttl;
  private final SecureRandom random = new SecureRandom();

  public RefreshTokenService(
      RefreshTokenRepository tokens,
      @Value("${campuscare.security.refresh-token-ttl:14d}") Duration ttl) {
    this.tokens = tokens;
    this.ttl = ttl;
  }

  public record Issued(String rawToken, Instant expiresAt) {}

  public record Rotated(String userId, String rawToken, Instant expiresAt) {}

  @Transactional
  public Issued issue(String userId) {
    Saved saved = create(userId, UUID.randomUUID().toString());
    return new Issued(saved.raw(), saved.entity().getExpiresAt());
  }

  // noRollbackFor: the family revocation written on reuse detection must commit even though
  // the method signals failure by throwing InvalidTokenException.
  @Transactional(noRollbackFor = InvalidTokenException.class)
  public Rotated rotate(String rawToken) {
    if (rawToken == null || rawToken.isBlank()) {
      throw new InvalidTokenException("Refresh token is required.");
    }
    RefreshTokenEntity existing =
        tokens
            .findByTokenHashForUpdate(hash(rawToken))
            .orElseThrow(() -> new InvalidTokenException("Refresh token is not valid."));
    if (existing.isRevoked()) {
      // A revoked token being presented again indicates token theft: invalidate the entire family.
      tokens.revokeFamily(existing.getFamilyId());
      throw new InvalidTokenException(
          "Refresh token reuse detected. All sessions in this token family were revoked.");
    }
    if (existing.getExpiresAt().isBefore(Instant.now())) {
      throw new InvalidTokenException("Refresh token has expired. Please sign in again.");
    }
    Saved next = create(existing.getUserId(), existing.getFamilyId());
    existing.setRevoked(true);
    existing.setRevokedReason("ROTATED");
    existing.setReplacedBy(next.entity().getId());
    tokens.save(existing);
    return new Rotated(existing.getUserId(), next.raw(), next.entity().getExpiresAt());
  }

  @Transactional
  public void revoke(String rawToken) {
    if (rawToken == null || rawToken.isBlank()) {
      return;
    }
    tokens
        .findByTokenHashForUpdate(hash(rawToken))
        .ifPresent(
            token -> {
              if (!token.isRevoked()) {
                token.setRevoked(true);
                token.setRevokedReason("LOGOUT");
                tokens.save(token);
              }
            });
  }

  private record Saved(String raw, RefreshTokenEntity entity) {}

  private Saved create(String userId, String familyId) {
    byte[] bytes = new byte[64];
    random.nextBytes(bytes);
    String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    RefreshTokenEntity entity = new RefreshTokenEntity();
    entity.setUserId(userId);
    entity.setFamilyId(familyId);
    entity.setTokenHash(hash(raw));
    entity.setCreatedAt(Instant.now());
    entity.setExpiresAt(Instant.now().plus(ttl));
    return new Saved(raw, tokens.save(entity));
  }

  private String hash(String raw) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (Exception e) {
      throw new IllegalStateException("Unable to hash refresh token.", e);
    }
  }
}
