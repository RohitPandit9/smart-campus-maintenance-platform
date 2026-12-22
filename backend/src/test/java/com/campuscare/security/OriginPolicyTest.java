package com.campuscare.security;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

class OriginPolicyTest {
  @Test
  void exactOriginsAndBearerHeaders() {
    var security = new SecurityConfig(java.util.UUID.randomUUID().toString().repeat(2));
    var cors =
        security
            .corsConfigurationSource("https://frontend.invalid, http://localhost:5173")
            .getCorsConfiguration(new MockHttpServletRequest("OPTIONS", "/api/complaints"));
    assertNotNull(cors);
    assertEquals("https://frontend.invalid", cors.checkOrigin("https://frontend.invalid"));
    assertNull(cors.checkOrigin("https://different.invalid"));
    assertTrue(cors.getAllowedHeaders().contains("Authorization"));
    assertTrue(cors.getAllowedMethods().contains("PATCH"));
    assertThrows(IllegalArgumentException.class, () -> security.corsConfigurationSource("*"));
    assertThrows(
        IllegalArgumentException.class,
        () -> security.corsConfigurationSource("https://frontend.invalid/path"));
  }
}
