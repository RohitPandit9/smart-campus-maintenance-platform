package com.campuscare.security;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

/**
 * Verifies that the JWT signing secret is mandatory and that known/default or too-short values are
 * rejected before any token can be signed with them.
 */
class SecurityConfigSecretTest {

  @Test
  void missingSecretFailsFast() {
    assertThrows(IllegalStateException.class, () -> new SecurityConfig(null));
    assertThrows(IllegalStateException.class, () -> new SecurityConfig("   "));
  }

  @Test
  void shortSecretFailsFastForHs256Compatibility() {
    assertThrows(IllegalStateException.class, () -> new SecurityConfig("too-short-secret-value"));
  }

  @Test
  void knownSourceControlledFallbackSecretsAreRejected() {
    assertThrows(
        IllegalStateException.class,
        () ->
            new SecurityConfig(
                "MFXBASFoy3rlEMaOrtZowriaOe9d6r69HoAIkAqVXySqpFAgY+DdlPznyfqCiFj4eY9YJ7/6BQOOkvrfk/uN7w=="));
    assertThrows(
        IllegalStateException.class,
        () -> new SecurityConfig("local-development-secret-change-before-deploy-2026-very-long"));
  }

  @Test
  void surroundingWhitespaceIsRejected() {
    assertThrows(
        IllegalStateException.class, () -> new SecurityConfig("0123456789abcdef0123456789abcdef "));
  }

  @Test
  void lowEntropyRepeatedCharacterSecretIsRejected() {
    assertThrows(
        IllegalStateException.class, () -> new SecurityConfig("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"));
  }

  @Test
  void strongSecretIsAccepted() {
    assertDoesNotThrow(() -> new SecurityConfig("0123456789abcdef0123456789abcdef"));
  }
}
