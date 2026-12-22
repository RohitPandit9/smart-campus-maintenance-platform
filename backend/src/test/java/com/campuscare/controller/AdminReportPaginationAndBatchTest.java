package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.campuscare.api.Views;
import com.campuscare.domain.ComplaintEntity;
import com.campuscare.repository.ComplaintRepository;
import com.campuscare.service.ComplaintService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Phase 8 regression tests for P8-001 (batch-loaded views), P8-002 (admin report pagination and
 * filter consistency), and P8-003 (staff dashboard).
 */
@SpringBootTest(
    properties = {
      "spring.datasource.url=jdbc:h2:mem:campuscare-p8-report;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1;NON_KEYWORDS=YEAR"
    })
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminReportPaginationAndBatchTest {

  @Autowired MockMvc mvc;
  @Autowired ComplaintRepository complaintRepository;
  @Autowired ComplaintService complaintService;

  private final ObjectMapper om = new ObjectMapper();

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

  private JsonNode registerStudent(String name) throws Exception {
    String email = "p8-" + UUID.randomUUID().toString().substring(0, 8) + "@test.edu";
    MvcResult res =
        mvc.perform(
                post("/api/auth/register")
                    .contentType(APPLICATION_JSON)
                    .content(
                        om.writeValueAsString(
                            Map.of(
                                "name",
                                name,
                                "email",
                                email,
                                "password",
                                "password123",
                                "course",
                                "B.Tech CSE"))))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private String createComplaint(String token, String title, String categoryId, String priority)
      throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("title", title);
    body.put(
        "description",
        "Detailed maintenance issue created for Phase 8 batch and pagination verification.");
    body.put("categoryId", categoryId);
    body.put("buildingId", "bld-academic");
    body.put("locationId", "loc-1");
    body.put("priority", priority);
    MvcResult res =
        mvc.perform(
                post("/api/complaints")
                    .header("Authorization", "Bearer " + token)
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(body)))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data").get("id").asText();
  }

  @Test
  void batchViewsMatchSingleViewAndAdminReportPaginatesWithoutDriftingCounts() throws Exception {
    JsonNode student = registerStudent("P8 Batch Student");
    String studentToken = student.get("token").asText();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    String adminToken = admin.get("token").asText();

    String c1 = createComplaint(studentToken, "P8 Issue One", "cat-electrical", "HIGH");
    String c2 = createComplaint(studentToken, "P8 Issue Two", "cat-electrical", "MEDIUM");
    var found =
        mvc.perform(
                get("/api/complaints")
                    .param("search", "P8 Batch Student")
                    .param("buildingId", "bld-academic")
                    .param("includeAssignmentCounts", "true")
                    .param("sortBy", "priority")
                    .param("sortDir", "asc")
                    .param("page", "1")
                    .param("size", "1")
                    .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
    var matches = om.readTree(found.getResponse().getContentAsString()).get("data");
    assertEquals(2, matches.get("totalElements").asInt());
    assertEquals(c2, matches.at("/content/0/id").asText());
    assertTrue(matches.get("assignmentCounts").isObject());
    String c3 = createComplaint(studentToken, "P8 Issue Three", "cat-plumbing", "LOW");

    // Add comment to verify child collections in batch view
    mvc.perform(
            post("/api/complaints/" + c1 + "/comments")
                .header("Authorization", "Bearer " + studentToken)
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("text", "Checking batch comment loading"))))
        .andExpect(status().isOk());

    // 1. Verify batch views() matches single view()
    List<ComplaintEntity> entities = complaintRepository.findAllByOrderByCreatedAtDesc();
    assertTrue(entities.size() >= 3);
    List<Views.ComplaintView> batchViews = complaintService.views(entities);
    assertEquals(entities.size(), batchViews.size());
    for (int i = 0; i < entities.size(); i++) {
      assertEquals(complaintService.view(entities.get(i)), batchViews.get(i));
    }

    // 2. Verify admin report pagination across pages with consistent totals and no duplicates/gaps
    MvcResult page0Res =
        mvc.perform(
                get("/api/admin/analytics?page=0&size=2")
                    .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode page0 = om.readTree(page0Res.getResponse().getContentAsString()).get("data");

    MvcResult page1Res =
        mvc.perform(
                get("/api/admin/analytics?page=1&size=2")
                    .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode page1 = om.readTree(page1Res.getResponse().getContentAsString()).get("data");

    long total0 = page0.get("counts").get("total").asLong();
    long total1 = page1.get("counts").get("total").asLong();
    assertEquals(total0, total1);
    assertTrue(total0 >= 3);
    assertEquals(total0, page0.get("slaPagination").get("totalElements").asLong());
    assertEquals(0, page0.get("slaPagination").get("page").asInt());
    assertEquals(1, page1.get("slaPagination").get("page").asInt());
    assertEquals(2, page0.get("slaRecords").size());

    Set<String> seenIds = new HashSet<>();
    page0.get("slaRecords").forEach(r -> seenIds.add(r.get("complaint").get("id").asText()));
    page1
        .get("slaRecords")
        .forEach(
            r ->
                assertTrue(
                    seenIds.add(r.get("complaint").get("id").asText()),
                    "Duplicate complaint across pages"));

    // 3. Verify filters preserve accurate counts
    MvcResult filteredRes =
        mvc.perform(
                get("/api/dashboard/admin?categoryId=cat-plumbing")
                    .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode filtered = om.readTree(filteredRes.getResponse().getContentAsString()).get("data");
    assertTrue(filtered.get("counts").get("total").asLong() >= 1);
    assertTrue(filtered.get("counts").get("total").asLong() < total0);
    for (JsonNode rec : filtered.get("slaRecords")) {
      assertEquals("cat-plumbing", rec.get("complaint").get("categoryId").asText());
    }

    // 4. Verify student cannot access admin analytics
    mvc.perform(get("/api/admin/analytics").header("Authorization", "Bearer " + studentToken))
        .andExpect(status().isForbidden());
  }
}
