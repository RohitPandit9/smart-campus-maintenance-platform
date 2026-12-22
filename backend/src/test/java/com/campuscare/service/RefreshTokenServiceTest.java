package com.campuscare.service;

import static org.junit.jupiter.api.Assertions.*;

import com.campuscare.domain.UserEntity;
import com.campuscare.repository.RefreshTokenRepository;
import com.campuscare.repository.UserRepository;
import com.campuscare.security.InvalidTokenException;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
class RefreshTokenServiceTest {

  @Autowired RefreshTokenService refreshTokens;
  @Autowired RefreshTokenRepository repository;
  @Autowired UserRepository users;
  @Autowired PasswordEncoder encoder;

  private UserEntity newUser() {
    UserEntity u = new UserEntity();
    u.setName("Refresh Test User");
    u.setEmail("refresh-" + UUID.randomUUID().toString().substring(0, 8) + "@campus.edu");
    u.setPasswordHash(encoder.encode("password123"));
    u.setRole("STUDENT");
    return users.save(u);
  }

  @Test
  void rawTokenIsNeverStored() {
    UserEntity u = newUser();
    var issued = refreshTokens.issue(u.getId());
    assertTrue(
        repository.findAll().stream().noneMatch(t -> t.getTokenHash().equals(issued.rawToken())),
        "Only the hash of the refresh token may be persisted");
  }

  @Test
  void rotationRevokesPreviousToken() {
    UserEntity u = newUser();
    var issued = refreshTokens.issue(u.getId());
    var rotated = refreshTokens.rotate(issued.rawToken());
    assertEquals(u.getId(), rotated.userId());
    assertNotEquals(issued.rawToken(), rotated.rawToken());

    InvalidTokenException reuse =
        assertThrows(InvalidTokenException.class, () -> refreshTokens.rotate(issued.rawToken()));
    assertTrue(reuse.getMessage().contains("reuse detected"));
  }

  @Test
  @Transactional
  void expiredTokenIsRejected() {
    UserEntity u = newUser();
    var issued = refreshTokens.issue(u.getId());
    repository
        .findByTokenHashForUpdate(hashOf(issued.rawToken()))
        .ifPresent(
            t -> {
              t.setExpiresAt(java.time.Instant.now().minusSeconds(10));
              repository.save(t);
            });
    assertThrows(InvalidTokenException.class, () -> refreshTokens.rotate(issued.rawToken()));
  }

  @Test
  void logoutRevocationPreventsReuse() {
    UserEntity u = newUser();
    var issued = refreshTokens.issue(u.getId());
    refreshTokens.revoke(issued.rawToken());
    assertThrows(InvalidTokenException.class, () -> refreshTokens.rotate(issued.rawToken()));
  }

  @Test
  void concurrentRefreshAttemptsAreSerializedAndOnlyOneWins() throws Exception {
    UserEntity u = newUser();
    var issued = refreshTokens.issue(u.getId());

    int threads = 8;
    ExecutorService pool = Executors.newFixedThreadPool(threads);
    CountDownLatch start = new CountDownLatch(1);
    CountDownLatch done = new CountDownLatch(threads);
    AtomicInteger successes = new AtomicInteger();
    AtomicInteger reuseRejections = new AtomicInteger();

    for (int i = 0; i < threads; i++) {
      pool.submit(
          () -> {
            try {
              start.await();
              refreshTokens.rotate(issued.rawToken());
              successes.incrementAndGet();
            } catch (InvalidTokenException e) {
              reuseRejections.incrementAndGet();
            } catch (InterruptedException e) {
              Thread.currentThread().interrupt();
            } finally {
              done.countDown();
            }
          });
    }
    start.countDown();
    assertTrue(done.await(30, TimeUnit.SECONDS), "Concurrent rotation should finish");
    pool.shutdown();

    assertEquals(1, successes.get(), "Exactly one concurrent refresh may succeed");
    assertEquals(
        threads - 1, reuseRejections.get(), "All other concurrent refreshes must be rejected");
  }

  private String hashOf(String raw) {
    try {
      byte[] digest =
          java.security.MessageDigest.getInstance("SHA-256")
              .digest(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8));
      return java.util.HexFormat.of().formatHex(digest);
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }
}
