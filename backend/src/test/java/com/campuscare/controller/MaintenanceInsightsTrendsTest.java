package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.campuscare.domain.ComplaintEntity;
import com.campuscare.repository.ComplaintRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MaintenanceInsightsTrendsTest {
  private static final Instant NOW = Instant.parse("2026-06-01T00:00:00Z");

  @Autowired MockMvc mvc;
  @MockitoBean Clock clock;
  @MockitoSpyBean ComplaintRepository complaints;
  private final ObjectMapper mapper = new ObjectMapper();

  @BeforeEach
  void setFixedClock() {
    doReturn(NOW).when(clock).instant();
  }

  @Test
  void monthlyTrendsUseLocalMonthBoundsAndIndependentCreatedAndResolvedEvents() throws Exception {
    String adminToken = login("admin@campus.edu", "admin12345678");
    JsonNode before = insights(adminToken, "2026-01-01", "2026-04-30");
    Instant localStart = Instant.parse("2025-12-31T18:30:00Z");
    Instant localEndExclusive = Instant.parse("2026-04-30T18:30:00Z");

    ComplaintEntity janCreatedFebResolved =
        complaint(
            "RESOLVED",
            "cat-electrical",
            "dept-electrical",
            "bld-academic",
            "loc-1",
            "u-stf-1",
            localStart,
            Instant.parse("2026-02-05T12:00:00Z"));
    ComplaintEntity febCreated =
        complaint(
            "SUBMITTED",
            "cat-electrical",
            "dept-electrical",
            "bld-academic",
            "loc-1",
            null,
            Instant.parse("2026-02-12T09:00:00Z"),
            null);
    ComplaintEntity createdBeforeWindowResolvedInWindow =
        complaint(
            "RESOLVED",
            "cat-plumbing",
            "dept-plumbing",
            "bld-academic",
            "loc-1",
            "u-stf-1",
            Instant.parse("2025-12-10T10:00:00Z"),
            Instant.parse("2026-03-02T08:00:00Z"));
    ComplaintEntity atEndBoundary =
        complaint(
            "RESOLVED",
            "cat-electrical",
            "dept-electrical",
            "bld-academic",
            "loc-1",
            "u-stf-1",
            localEndExclusive,
            localEndExclusive);
    ComplaintEntity justBeforeLocalStart =
        complaint(
            "SUBMITTED",
            "cat-electrical",
            "dept-electrical",
            "bld-academic",
            "loc-1",
            null,
            localStart.minusSeconds(1),
            null);
    complaints.saveAll(
        List.of(
            janCreatedFebResolved,
            febCreated,
            createdBeforeWindowResolvedInWindow,
            atEndBoundary,
            justBeforeLocalStart));

    JsonNode after = insights(adminToken, "2026-01-01", "2026-04-30");
    JsonNode beforeTrends = before.path("metrics").path("trends");
    JsonNode trends = after.path("metrics").path("trends");
    assertEquals(
        List.of("2026-01", "2026-02", "2026-03", "2026-04"), months(trends.path("monthlyCreated")));
    assertEquals(
        List.of("2026-01", "2026-02", "2026-03", "2026-04"),
        months(trends.path("monthlyResolved")));
    assertEquals(
        monthCount(beforeTrends.path("monthlyCreated"), "2026-01") + 1,
        monthCount(trends.path("monthlyCreated"), "2026-01"));
    assertEquals(
        monthCount(beforeTrends.path("monthlyCreated"), "2026-02") + 1,
        monthCount(trends.path("monthlyCreated"), "2026-02"));
    assertEquals(
        monthCount(beforeTrends.path("monthlyCreated"), "2026-03"),
        monthCount(trends.path("monthlyCreated"), "2026-03"));
    assertEquals(
        monthCount(beforeTrends.path("monthlyCreated"), "2026-04"),
        monthCount(trends.path("monthlyCreated"), "2026-04"));
    assertEquals(
        monthCount(beforeTrends.path("monthlyResolved"), "2026-02") + 1,
        monthCount(trends.path("monthlyResolved"), "2026-02"));
    assertEquals(
        monthCount(beforeTrends.path("monthlyResolved"), "2026-03") + 1,
        monthCount(trends.path("monthlyResolved"), "2026-03"));
    assertEquals("DISTINCT_COMPLAINTS", trends.path("metricUnit").asText());
    assertTrue(trends.path("resolvedEventTime").asText().contains("resolvedAt"));
    assertTrue(trends.path("dataQualityLimitations").asText().contains("cleared on reopen"));
  }

  @Test
  void recurrenceRequiresThreeDistinctComplaintsInExactActiveCategoryAndLocation()
      throws Exception {
    String adminToken = login("admin@campus.edu", "admin12345678");
    String windowFrom = "2025-08-01";
    String windowTo = "2025-08-31";
    List<ComplaintEntity> fixtures = new ArrayList<>();

    for (int i = 0; i < 3; i++)
      fixtures.add(
          complaint(
              "SUBMITTED",
              "cat-electrical",
              "dept-electrical",
              "bld-academic",
              "loc-1",
              null,
              Instant.parse("2025-08-0" + (i + 1) + "T10:00:00Z"),
              null,
              "Private title recurrence " + i + " student@example.edu 555-010" + i));
    // Same department does not make different categories related; two reports in either category
    // stay suppressed.
    fixtures.add(
        complaint(
            "SUBMITTED",
            "cat-furniture",
            "dept-civil",
            "bld-academic",
            "loc-1",
            null,
            Instant.parse("2025-08-04T10:00:00Z"),
            null));
    fixtures.add(
        complaint(
            "SUBMITTED",
            "cat-furniture",
            "dept-civil",
            "bld-academic",
            "loc-1",
            null,
            Instant.parse("2025-08-05T10:00:00Z"),
            null));
    fixtures.add(
        complaint(
            "SUBMITTED",
            "cat-housekeeping",
            "dept-civil",
            "bld-academic",
            "loc-1",
            null,
            Instant.parse("2025-08-06T10:00:00Z"),
            null));
    fixtures.add(
        complaint(
            "SUBMITTED",
            "cat-housekeeping",
            "dept-civil",
            "bld-academic",
            "loc-1",
            null,
            Instant.parse("2025-08-07T10:00:00Z"),
            null));
    // Similar category/location names or shared buildings do not merge exact location groups.
    fixtures.add(
        complaint(
            "SUBMITTED",
            "cat-electrical",
            "dept-electrical",
            "bld-academic",
            "loc-2",
            null,
            Instant.parse("2025-08-08T10:00:00Z"),
            null));
    fixtures.add(
        complaint(
            "SUBMITTED",
            "cat-electrical",
            "dept-electrical",
            "bld-science",
            "loc-6",
            null,
            Instant.parse("2025-08-09T10:00:00Z"),
            null));
    fixtures.add(
        complaint(
            "SUBMITTED",
            "cat-electrical",
            "dept-electrical",
            "bld-science",
            "loc-6",
            null,
            Instant.parse("2025-08-10T10:00:00Z"),
            null));
    // Unknown nonblank location references are excluded rather than combined into an
    // unknown-location group.
    for (int i = 0; i < 3; i++)
      fixtures.add(
          complaint(
              "SUBMITTED",
              "cat-electrical",
              "dept-electrical",
              "bld-library",
              "unknown-location",
              null,
              Instant.parse("2025-08-1" + i + "T10:00:00Z"),
              null));
    // Empty location values have a known active building, so the documented building-level fallback
    // applies.
    for (int i = 0; i < 3; i++)
      fixtures.add(
          complaint(
              "SUBMITTED",
              "cat-furniture",
              "dept-civil",
              "bld-science",
              "",
              null,
              Instant.parse("2025-08-2" + i + "T10:00:00Z"),
              null));

    complaints.saveAll(fixtures);
    JsonNode response = insights(adminToken, windowFrom, windowTo);
    JsonNode recurrence = response.path("metrics").path("recurringIssues");
    assertEquals("CAMPUS", response.path("scope").asText());
    assertEquals(3, recurrence.path("minimumDistinctComplaints").asInt());
    assertEquals("DISTINCT_COMPLAINTS", recurrence.path("metricUnit").asText());
    assertEquals(2, recurrence.path("groups").size());

    JsonNode locationGroup = findGroup(recurrence.path("groups"), "Electrical", "LOCATION", true);
    assertEquals("Electrical Maintenance", locationGroup.path("department").asText());
    assertEquals("Main Academic Block", locationGroup.path("building").asText());
    assertEquals(3, locationGroup.path("distinctComplaints").asInt());
    JsonNode buildingGroup = findGroup(recurrence.path("groups"), "Furniture", "BUILDING", false);
    assertEquals("Science & Labs Complex", buildingGroup.path("building").asText());
    assertEquals(3, buildingGroup.path("distinctComplaints").asInt());

    String body = response.toString();
    assertFalse(body.contains("Private title recurrence"));
    assertFalse(body.contains("student@example.edu"));
    assertFalse(body.contains(fixtures.getFirst().getComplaintNumber()));
    assertFalse(body.contains("description"));
    assertTrue(recurrence.path("interpretation").asText().contains("no root cause"));
  }

  @Test
  void staffRecurrenceUsesOnlyExistingAuthorizedComplaintSetAndStudentIsDeniedBeforeQueries()
      throws Exception {
    List<ComplaintEntity> fixtures =
        List.of(
            complaint(
                "SUBMITTED",
                "cat-electrical",
                "dept-electrical",
                "bld-academic",
                "loc-1",
                "u-stf-1",
                Instant.parse("2025-07-01T10:00:00Z"),
                null),
            complaint(
                "SUBMITTED",
                "cat-electrical",
                "dept-electrical",
                "bld-academic",
                "loc-1",
                null,
                Instant.parse("2025-07-02T10:00:00Z"),
                null),
            complaint(
                "IN_PROGRESS",
                "cat-electrical",
                "dept-electrical",
                "bld-academic",
                "loc-1",
                "u-stf-2",
                Instant.parse("2025-07-03T10:00:00Z"),
                null));
    complaints.saveAll(fixtures);

    String staffToken = login("staff@campus.edu", "staff123");
    JsonNode staffResponse = insights(staffToken, "2025-07-01", "2025-07-31");
    assertEquals("STAFF_ALLOWED_COMPLAINTS", staffResponse.path("scope").asText());
    assertEquals(
        2,
        staffResponse
            .path("metrics")
            .path("trends")
            .path("monthlyCreated")
            .get(0)
            .path("distinctComplaints")
            .asInt());
    assertEquals(0, staffResponse.path("metrics").path("recurringIssues").path("groups").size());

    String studentToken = login("student@campus.edu", "student123");
    clearInvocations(complaints);
    mvc.perform(
            post("/api/ai/maintenance-insights")
                .header("Authorization", "Bearer " + studentToken)
                .param("from", "2025-07-01")
                .param("to", "2025-07-31"))
        .andExpect(status().isForbidden());
    verifyNoInteractions(complaints);
  }

  private JsonNode findGroup(JsonNode groups, String category, String level, boolean hasLocation) {
    for (JsonNode group : groups) {
      if (category.equals(group.path("category").asText())
          && level.equals(group.path("groupingLevel").asText())
          && (hasLocation
              ? !group.path("location").isMissingNode() && !group.path("location").isNull()
              : group.path("location").isNull())) {
        return group;
      }
    }
    fail("Expected recurrence group was not returned: " + category + "/" + level);
    return null;
  }

  private List<String> months(JsonNode buckets) {
    List<String> months = new ArrayList<>();
    buckets.forEach(bucket -> months.add(bucket.path("month").asText()));
    return months;
  }

  private long monthCount(JsonNode buckets, String month) {
    for (JsonNode bucket : buckets)
      if (month.equals(bucket.path("month").asText())) {
        return bucket.path("distinctComplaints").asLong();
      }
    fail("Missing month bucket " + month);
    return -1;
  }

  private JsonNode insights(String token, String from, String to) throws Exception {
    MvcResult result =
        mvc.perform(
                post("/api/ai/maintenance-insights")
                    .header("Authorization", "Bearer " + token)
                    .param("from", from)
                    .param("to", to))
            .andExpect(status().isOk())
            .andReturn();
    return mapper.readTree(result.getResponse().getContentAsString()).path("data");
  }

  private String login(String email, String password) throws Exception {
    MvcResult result =
        mvc.perform(
                post("/api/auth/login")
                    .contentType(APPLICATION_JSON)
                    .content(
                        mapper.writeValueAsString(Map.of("email", email, "password", password))))
            .andExpect(status().isOk())
            .andReturn();
    return mapper
        .readTree(result.getResponse().getContentAsString())
        .path("data")
        .path("token")
        .asText();
  }

  private ComplaintEntity complaint(
      String status,
      String categoryId,
      String departmentId,
      String buildingId,
      String locationId,
      String assignedTo,
      Instant createdAt,
      Instant resolvedAt) {
    return complaint(
        status,
        categoryId,
        departmentId,
        buildingId,
        locationId,
        assignedTo,
        createdAt,
        resolvedAt,
        "Trend fixture " + UUID.randomUUID());
  }

  private ComplaintEntity complaint(
      String status,
      String categoryId,
      String departmentId,
      String buildingId,
      String locationId,
      String assignedTo,
      Instant createdAt,
      Instant resolvedAt,
      String title) {
    ComplaintEntity complaint = new ComplaintEntity();
    complaint.setComplaintNumber("MIT-" + UUID.randomUUID().toString().substring(0, 20));
    complaint.setTitle(title);
    complaint.setDescription(
        "Private complaint description must not appear in aggregate analytics.");
    complaint.setCategoryId(categoryId);
    complaint.setDepartmentId(departmentId);
    complaint.setPriority("MEDIUM");
    complaint.setStatus(status);
    complaint.setBuildingId(buildingId);
    complaint.setLocationId(locationId);
    complaint.setReportedBy("u-st-1");
    complaint.setAssignedTo(assignedTo);
    complaint.setCreatedAt(createdAt);
    complaint.setUpdatedAt(NOW);
    complaint.setResolvedAt(resolvedAt);
    return complaint;
  }
}
