package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Phase 2 integration coverage for the unified error contract: malformed JSON, invalid query
 * parameters and unsupported methods must not surface as 500s, and SLA rule validation must reject
 * invalid nested payloads.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BackendErrorContractTest {

  @Autowired MockMvc mvc;

  private final ObjectMapper om = new ObjectMapper();

  private String newEmail() {
    return "phase2-" + UUID.randomUUID().toString().substring(0, 8) + "@test.edu";
  }

  private String studentToken() throws Exception {
    MvcResult res =
        mvc.perform(
                post("/api/auth/register")
                    .contentType(APPLICATION_JSON)
                    .content(
                        om.writeValueAsString(
                            Map.of(
                                "name",
                                "Phase 2 Student",
                                "email",
                                newEmail(),
                                "password",
                                "password123",
                                "course",
                                "B.Tech CSE"))))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data").get("token").asText();
  }

  private String adminToken() throws Exception {
    MvcResult res =
        mvc.perform(
                post("/api/auth/login")
                    .contentType(APPLICATION_JSON)
                    .content(
                        om.writeValueAsString(
                            Map.of("email", "admin@campus.edu", "password", "admin12345678"))))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data").get("token").asText();
  }

  @Test
  void malformedJsonReturnsBadRequestEnvelope() throws Exception {
    mvc.perform(post("/api/auth/login").contentType(APPLICATION_JSON).content("{not-json"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
  }

  @Test
  void invalidPageParameterReturnsBadRequestEnvelope() throws Exception {
    mvc.perform(
            get("/api/complaints/my?page=not-a-number")
                .header("Authorization", "Bearer " + studentToken()))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
  }

  @Test
  void unsupportedHttpMethodReturnsMethodNotAllowed() throws Exception {
    mvc.perform(post("/api/dashboard/student").header("Authorization", "Bearer " + studentToken()))
        .andExpect(status().isMethodNotAllowed())
        .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
  }

  @Test
  void invalidDashboardDateReturnsBadRequestEnvelope() throws Exception {
    mvc.perform(
            get("/api/dashboard/admin?from=not-a-date")
                .header("Authorization", "Bearer " + adminToken()))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
  }

  @Test
  void invalidSlaPriorityIsRejected() throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put(
        "rules",
        java.util.List.of(Map.of("priority", "BOGUS", "acknowledgeHours", 8, "resolveHours", 72)));

    mvc.perform(
            put("/api/admin/sla")
                .header("Authorization", "Bearer " + adminToken())
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(body)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("BAD_REQUEST"))
        .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Priority")));
  }

  @Test
  void nullSlaHoursAreRejectedWithoutServerError() throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    Map<String, Object> rule = new LinkedHashMap<>();
    rule.put("priority", "LOW");
    rule.put("acknowledgeHours", null);
    rule.put("resolveHours", 72);
    body.put("rules", java.util.List.of(rule));

    MvcResult result =
        mvc.perform(
                put("/api/admin/sla")
                    .header("Authorization", "Bearer " + adminToken())
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(body)))
            .andExpect(status().isBadRequest())
            .andReturn();
    JsonNode response = om.readTree(result.getResponse().getContentAsString());
    assertEquals("BAD_REQUEST", response.get("code").asText());
  }
}
