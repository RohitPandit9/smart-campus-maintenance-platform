package com.campuscare.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * End-to-end authentication and authorization tests against the real filter chain, JWT
 * encoder/decoder, JPA repositories and the seeded development data.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthFlowIntegrationTest {

  @Autowired MockMvc mvc;
  @Autowired JwtEncoder jwtEncoder;

  /**
   * The test context does not expose an ObjectMapper bean; a local instance is sufficient for
   * request/response JSON.
   */
  private final ObjectMapper om = new ObjectMapper();

  private JsonNode register(String name, String email, String password) throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("name", name);
    body.put("email", email);
    body.put("password", password);
    body.put("course", "B.Tech CSE");
    MvcResult res =
        mvc.perform(
                post("/api/auth/register")
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(body)))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private JsonNode login(String email, String password) throws Exception {
    MvcResult res =
        mvc.perform(
                post("/api/auth/login")
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(Map.of("email", email, "password", password))))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private JsonNode loginExpectingFailure(String email, String password) throws Exception {
    MvcResult res =
        mvc.perform(
                post("/api/auth/login")
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(Map.of("email", email, "password", password))))
            .andExpect(status().isBadRequest())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString());
  }

  private String newEmail() {
    return "user-" + UUID.randomUUID().toString().substring(0, 8) + "@campus.edu";
  }

  @Test
  void successfulStudentRegistrationReturnsTokenAndStudentRole() throws Exception {
    JsonNode data = register("Test Student", newEmail(), "password123");
    assertFalse(data.get("token").asText().isBlank());
    assertFalse(data.get("refreshToken").asText().isBlank());
    assertEquals("STUDENT", data.get("user").get("role").asText());
  }

  @Test
  void duplicateEmailRegistrationIsRejected() throws Exception {
    String email = newEmail();
    register("First User", email, "password123");
    mvc.perform(
            post("/api/auth/register")
                .contentType(APPLICATION_JSON)
                .content(
                    om.writeValueAsString(
                        Map.of("name", "Second User", "email", email, "password", "password123"))))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.message").value("An account with this email already exists."));
  }

  @Test
  void successfulLoginReturnsAccessAndRefreshTokens() throws Exception {
    JsonNode data = login("student@campus.edu", "student123");
    assertFalse(data.get("token").asText().isBlank());
    assertFalse(data.get("refreshToken").asText().isBlank());
    assertFalse(data.get("refreshTokenExpiresAt").asText().isBlank());
    assertEquals("STUDENT", data.get("user").get("role").asText());
  }

  @Test
  void incorrectPasswordIsRejected() throws Exception {
    JsonNode body = loginExpectingFailure("student@campus.edu", "wrong-password");
    assertEquals(false, body.get("success").asBoolean());
    assertEquals("Invalid email or password.", body.get("message").asText());
  }

  @Test
  void unknownEmailIsRejectedWithSameMessage() throws Exception {
    JsonNode body = loginExpectingFailure("nobody@campus.edu", "whatever123");
    assertEquals("Invalid email or password.", body.get("message").asText());
  }

  @Test
  void missingTokenOnProtectedEndpointReturns401Json() throws Exception {
    mvc.perform(get("/api/users/me"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
  }

  @Test
  void malformedTokenReturns401() throws Exception {
    mvc.perform(get("/api/users/me").header("Authorization", "Bearer not-a-jwt"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
  }

  @Test
  void expiredTokenReturns401() throws Exception {
    Instant now = Instant.now();
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .issuer("campuscare-api")
            .issuedAt(now.minusSeconds(7200))
            .expiresAt(now.minusSeconds(3600))
            .subject("u-st-1")
            .claim("role", "STUDENT")
            .claim("email", "student@campus.edu")
            .build();
    String expired =
        jwtEncoder
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
            .getTokenValue();
    mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + expired))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
  }

  @Test
  void openApiDocsRequireAuthentication() throws Exception {
    mvc.perform(get("/v3/api-docs"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isUnauthorized());
  }

  @Test
  void authenticatedUserCanAccessOpenApiDocs() throws Exception {
    JsonNode session = login("student@campus.edu", "student123");
    mvc.perform(
            get("/v3/api-docs").header("Authorization", "Bearer " + session.get("token").asText()))
        .andExpect(status().isOk());
  }

  @Test
  void refreshRotatesTokensAndOldRefreshTokenCannotBeReused() throws Exception {
    JsonNode first = login("student@campus.edu", "student123");
    String refreshToken1 = first.get("refreshToken").asText();

    MvcResult refreshResult =
        mvc.perform(
                post("/api/auth/refresh")
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(Map.of("refreshToken", refreshToken1))))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode second = om.readTree(refreshResult.getResponse().getContentAsString()).get("data");
    String refreshToken2 = second.get("refreshToken").asText();
    assertNotEquals(refreshToken1, refreshToken2, "Rotation must issue a new refresh token");
    assertFalse(second.get("token").asText().isBlank(), "Rotation must issue a new access token");

    // Reuse of the rotated (revoked) token must fail and revoke the whole family.
    mvc.perform(
            post("/api/auth/refresh")
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("refreshToken", refreshToken1))))
        .andExpect(status().isUnauthorized())
        .andExpect(
            jsonPath("$.message")
                .value(
                    "Refresh token reuse detected. All sessions in this token family were"
                        + " revoked."));

    // The successor issued by the rotation is now invalid too (family revocation).
    mvc.perform(
            post("/api/auth/refresh")
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("refreshToken", refreshToken2))))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void unknownRefreshTokenIsRejected() throws Exception {
    mvc.perform(
            post("/api/auth/refresh")
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("refreshToken", "never-issued"))))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void logoutRevokesRefreshToken() throws Exception {
    JsonNode data = login("student@campus.edu", "student123");
    String refreshToken = data.get("refreshToken").asText();

    mvc.perform(
            post("/api/auth/logout")
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("refreshToken", refreshToken))))
        .andExpect(status().isOk());

    mvc.perform(
            post("/api/auth/refresh")
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("refreshToken", refreshToken))))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void studentCannotAccessAdminEndpoints() throws Exception {
    JsonNode data = login("student@campus.edu", "student123");
    mvc.perform(
            get("/api/admin/users").header("Authorization", "Bearer " + data.get("token").asText()))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("FORBIDDEN"));
  }

  @Test
  void staffCannotAccessAdminUserManagement() throws Exception {
    JsonNode data = login("staff@campus.edu", "staff123");
    assertEquals("STAFF", data.get("user").get("role").asText());
    mvc.perform(
            get("/api/admin/users").header("Authorization", "Bearer " + data.get("token").asText()))
        .andExpect(status().isForbidden());
  }

  @Test
  void adminCanAccessAdminEndpoints() throws Exception {
    JsonNode data = login("admin@campus.edu", "admin12345678");
    assertEquals("ADMIN", data.get("user").get("role").asText());
    mvc.perform(
            get("/api/admin/users").header("Authorization", "Bearer " + data.get("token").asText()))
        .andExpect(status().isOk());
  }

  @Test
  void studentCannotListStaffQueue() throws Exception {
    JsonNode data = login("student@campus.edu", "student123");
    mvc.perform(
            get("/api/complaints").header("Authorization", "Bearer " + data.get("token").asText()))
        .andExpect(status().isForbidden());
  }

  @Test
  void studentCannotReadAnotherStudentsComplaint() throws Exception {
    JsonNode studentA = register("Student A", newEmail(), "password123");
    JsonNode studentB = register("Student B", newEmail(), "password123");

    Map<String, Object> complaint = new LinkedHashMap<>();
    complaint.put("title", "Projector not working");
    complaint.put("description", "The projector in the seminar hall does not power on.");
    complaint.put("categoryId", "cat-network-and-it");
    complaint.put("buildingId", "bld-academic");
    complaint.put("locationId", "loc-2");

    MvcResult created =
        mvc.perform(
                post("/api/complaints")
                    .header("Authorization", "Bearer " + studentA.get("token").asText())
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(complaint)))
            .andExpect(status().isOk())
            .andReturn();
    String complaintId =
        om.readTree(created.getResponse().getContentAsString()).get("data").get("id").asText();

    // Owner can read it.
    mvc.perform(
            get("/api/complaints/" + complaintId)
                .header("Authorization", "Bearer " + studentA.get("token").asText()))
        .andExpect(status().isOk());

    // Another student is rejected.
    mvc.perform(
            get("/api/complaints/" + complaintId)
                .header("Authorization", "Bearer " + studentB.get("token").asText()))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("FORBIDDEN"));
  }

  @Test
  void inactiveSeededAccountCannotLogin() throws Exception {
    // u-st-8 / ananya.iyer@campus.edu is seeded as inactive.
    loginExpectingFailure("ananya.iyer@campus.edu", "student123");
  }
}
