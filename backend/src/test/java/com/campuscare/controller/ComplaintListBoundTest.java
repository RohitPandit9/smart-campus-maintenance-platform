package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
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
 * Phase 2 regression test for PERF-001. The legacy list contract still returns a plain array, but
 * it is bounded by campuscare.complaints.max-list-results. The paginated contract continues to
 * expose every complaint.
 */
@SpringBootTest(
    properties = {
      "campuscare.complaints.max-list-results=2",
      "spring.datasource.url=jdbc:h2:mem:campuscare-bound;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1;NON_KEYWORDS=YEAR"
    })
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ComplaintListBoundTest {

  @Autowired MockMvc mvc;

  private final ObjectMapper om = new ObjectMapper();

  private String newEmail() {
    return "list-bound-" + UUID.randomUUID().toString().substring(0, 8) + "@test.edu";
  }

  private JsonNode register() throws Exception {
    MvcResult res =
        mvc.perform(
                post("/api/auth/register")
                    .contentType(APPLICATION_JSON)
                    .content(
                        om.writeValueAsString(
                            Map.of(
                                "name",
                                "Bounded List Student",
                                "email",
                                newEmail(),
                                "password",
                                "password123",
                                "course",
                                "B.Tech CSE"))))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private void createComplaint(String token, String title) throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("title", title);
    body.put("description", "A maintenance issue reported to verify the bounded list contract.");
    body.put("categoryId", "cat-electrical");
    body.put("buildingId", "bld-academic");
    body.put("locationId", "loc-1");
    mvc.perform(
            post("/api/complaints")
                .header("Authorization", "Bearer " + token)
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(body)))
        .andExpect(status().isOk());
  }

  @Test
  void legacyListIsBoundedWhilePaginatedListIsComplete() throws Exception {
    JsonNode student = register();
    String token = student.get("token").asText();
    createComplaint(token, "Bounded list issue one");
    createComplaint(token, "Bounded list issue two");
    createComplaint(token, "Bounded list issue three");

    MvcResult first =
        mvc.perform(
                get("/api/complaints/my")
                    .param("search", "issue one")
                    .param("page", "0")
                    .param("size", "1")
                    .param("status", "SUBMITTED")
                    .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andReturn();
    assertEquals(
        "Bounded list issue one",
        om.readTree(first.getResponse().getContentAsString()).at("/data/content/0/title").asText());
    MvcResult legacy =
        mvc.perform(get("/api/complaints/my").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode legacyData = om.readTree(legacy.getResponse().getContentAsString()).get("data");
    assertEquals(2, legacyData.size(), "legacy plain list must respect max-list-results");

    MvcResult paginated =
        mvc.perform(
                get("/api/complaints/my?page=0&size=10").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode page = om.readTree(paginated.getResponse().getContentAsString()).get("data");
    assertEquals(3, page.get("content").size(), "paginated list must still expose all complaints");
    assertEquals(3, page.get("totalElements").asLong());
  }
}
