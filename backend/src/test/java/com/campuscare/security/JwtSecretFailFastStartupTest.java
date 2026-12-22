package com.campuscare.security;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.campuscare.CampusCareBackendApplication;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;

/**
 * Starts the real application context (test profile, H2) with a deliberately weak JWT secret and
 * verifies that startup is aborted before the server accepts traffic.
 */
class JwtSecretFailFastStartupTest {

  @Test
  void applicationRefusesToStartWithWeakJwtSecret() {
    RuntimeException failure =
        assertThrows(
            RuntimeException.class,
            () ->
                SpringApplication.run(
                    CampusCareBackendApplication.class,
                    "--spring.profiles.active=test",
                    "--server.port=0",
                    "--campuscare.security.jwt-secret=short"));

    String messages = allMessages(failure);
    assertTrue(
        messages.contains("must be at least 32 bytes"),
        "startup failure should explain the JWT secret strength requirement; actual messages: "
            + messages);
  }

  @Test
  void applicationRefusesToStartWithBlankJwtSecret() {
    RuntimeException failure =
        assertThrows(
            RuntimeException.class,
            () ->
                SpringApplication.run(
                    CampusCareBackendApplication.class,
                    "--spring.profiles.active=test",
                    "--server.port=0",
                    "--campuscare.security.jwt-secret="));

    String messages = allMessages(failure);
    assertTrue(
        messages.contains("is required"),
        "startup failure should explain that the JWT secret is required; actual messages: "
            + messages);
  }

  private static String allMessages(Throwable throwable) {
    StringBuilder messages = new StringBuilder();
    Throwable current = throwable;
    while (current != null) {
      if (current.getMessage() != null) {
        messages.append(current.getMessage()).append('\n');
      }
      current = current.getCause();
    }
    return messages.toString();
  }
}
