package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.campuscare.domain.ComplaintEntity;
import com.campuscare.domain.SlaCycleEntity;
import com.campuscare.repository.ComplaintRepository;
import com.campuscare.repository.SlaCycleRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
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

@SpringBootTest(properties = "campuscare.ai.maintenance-insights.approaching-deadline-window=24h")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MaintenanceInsightsSlaTest {
  private static final Instant NOW = Instant.parse("2026-06-01T00:00:00Z");
  private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

  @Autowired MockMvc mvc;
  @MockitoBean Clock clock;
  @MockitoSpyBean ComplaintRepository complaints;
  @MockitoSpyBean SlaCycleRepository cycles;

  private final ObjectMapper mapper = new ObjectMapper();

  @BeforeEach
  void setFixedClock() {
    doReturn(NOW).when(clock).instant();
  }

  @Test
  void currentMetricsUseOnlyLatestOpenCycleAndNeverCallClosedComplaintsApproaching()
      throws Exception {
    String adminToken = login("admin@campus.edu", "admin12345678");
    JsonNode before = insights(adminToken, "2026-05-31", "2026-06-01");

    ComplaintEntity ackApproaching = complaint("SUBMITTED", null, "dept-electrical", null);
    save(
        ackApproaching,
        cycle(
            ackApproaching,
            1,
            NOW.minusSeconds(60),
            NOW.plusSeconds(12 * 3600L),
            NOW.plusSeconds(10 * 86400L),
            null,
            null));

    ComplaintEntity resolveApproaching =
        complaint("IN_PROGRESS", "u-stf-1", "dept-electrical", null);
    save(
        resolveApproaching,
        cycle(
            resolveApproaching,
            1,
            NOW.minusSeconds(3600),
            NOW.minusSeconds(60),
            NOW.plusSeconds(23 * 3600L),
            NOW.minusSeconds(60),
            null));

    ComplaintEntity ackOverdue = complaint("SUBMITTED", null, "dept-electrical", null);
    save(
        ackOverdue,
        cycle(
            ackOverdue,
            1,
            NOW.minusSeconds(10 * 3600L),
            NOW.minusSeconds(3600),
            NOW.plusSeconds(5 * 86400L),
            null,
            null));

    ComplaintEntity resolutionOverdue =
        complaint("IN_PROGRESS", "u-stf-1", "dept-electrical", null);
    save(
        resolutionOverdue,
        cycle(
            resolutionOverdue,
            1,
            NOW.minusSeconds(3 * 86400L),
            NOW.minusSeconds(2 * 86400L),
            NOW.minusSeconds(1),
            NOW.minusSeconds(2 * 86400L),
            null));

    ComplaintEntity reopened = complaint("REOPENED", null, "dept-electrical", null);
    SlaCycleEntity completedFirstCycle =
        cycle(
            reopened,
            1,
            NOW.minusSeconds(3 * 3600L),
            NOW.minusSeconds(2 * 3600L),
            NOW.minusSeconds(3600),
            NOW.minusSeconds(2 * 3600L),
            NOW.minusSeconds(1800));
    SlaCycleEntity activeReopenedCycle =
        cycle(
            reopened,
            2,
            NOW.minusSeconds(60),
            NOW.plusSeconds(6 * 3600L),
            NOW.plusSeconds(4 * 86400L),
            null,
            null);
    save(reopened, completedFirstCycle, activeReopenedCycle);

    ComplaintEntity closed =
        complaint("RESOLVED", "u-stf-1", "dept-electrical", NOW.minusSeconds(300));
    save(
        closed,
        cycle(
            closed,
            1,
            NOW.minusSeconds(86400),
            NOW.plusSeconds(6 * 3600L),
            NOW.plusSeconds(8 * 3600L),
            NOW.minusSeconds(3600),
            NOW.minusSeconds(300)));

    JsonNode after = insights(adminToken, "2026-05-31", "2026-06-01");
    JsonNode beforeSla = before.path("metrics").path("sla");
    JsonNode sla = after.path("metrics").path("sla");
    assertEquals(
        beforeSla.path("currentlyTracked").asInt() + 5, sla.path("currentlyTracked").asInt());
    assertEquals(
        beforeSla.path("approachingAcknowledgement").asInt() + 2,
        sla.path("approachingAcknowledgement").asInt());
    assertEquals(
        beforeSla.path("approachingResolution").asInt() + 1,
        sla.path("approachingResolution").asInt());
    assertEquals(
        beforeSla.path("breachedAcknowledgement").asInt() + 1,
        sla.path("breachedAcknowledgement").asInt());
    assertEquals(
        beforeSla.path("breachedResolution").asInt() + 1, sla.path("breachedResolution").asInt());
    assertEquals(
        beforeSla.path("currentlyOverdue").asInt() + 2, sla.path("currentlyOverdue").asInt());
    assertEquals(86_400, sla.path("approachingThresholdSeconds").asInt());
    assertEquals("SLA_CYCLES", sla.path("historicalMetricUnit").asText());
    assertEquals(
        "COMPLAINTS (currentlyTracked is SLA_CYCLES)", sla.path("currentMetricUnit").asText());
    assertEquals("CAMPUS", after.path("scope").asText());
  }

  @Test
  void historicalMetricsUseDeadlineDatesAndResolutionTimesWithinInclusiveLocalWindow()
      throws Exception {
    String adminToken = login("admin@campus.edu", "admin12345678");
    JsonNode before = insights(adminToken, "2026-06-01", "2026-06-01");
    Instant localStart = Instant.parse("2026-05-31T18:30:00Z");
    Instant localEndExclusive = Instant.parse("2026-06-01T18:30:00Z");

    ComplaintEntity ackBreach = complaint("REOPENED", null, "dept-electrical", null);
    save(
        ackBreach,
        cycle(ackBreach, 1, NOW.minusSeconds(7200), localStart, NOW.plusSeconds(7200), null, null));

    ComplaintEntity resolutionBreach = complaint("REOPENED", null, "dept-electrical", null);
    save(
        resolutionBreach,
        cycle(
            resolutionBreach,
            1,
            NOW.minusSeconds(7200),
            NOW.plusSeconds(7200),
            localStart,
            null,
            null));

    ComplaintEntity within = complaint("RESOLVED", "u-stf-1", "dept-electrical", localStart);
    save(
        within,
        cycle(
            within,
            1,
            localStart.minusSeconds(7200),
            localStart.plusSeconds(7200),
            localEndExclusive,
            localStart.minusSeconds(3600),
            localStart));

    ComplaintEntity outsideWindow =
        complaint("RESOLVED", "u-stf-1", "dept-electrical", localEndExclusive);
    save(
        outsideWindow,
        cycle(
            outsideWindow,
            1,
            localStart,
            localStart.plusSeconds(7200),
            localEndExclusive.plusSeconds(7200),
            localStart.plusSeconds(60),
            localEndExclusive));

    JsonNode after = insights(adminToken, "2026-06-01", "2026-06-01");
    JsonNode beforeSla = before.path("metrics").path("sla");
    JsonNode sla = after.path("metrics").path("sla");
    assertEquals(
        beforeSla.path("acknowledgementBreaches").asInt() + 1,
        sla.path("acknowledgementBreaches").asInt());
    assertEquals(
        beforeSla.path("resolutionBreaches").asInt() + 1, sla.path("resolutionBreaches").asInt());
    assertEquals(
        beforeSla.path("resolvedWithinSla").asInt() + 1, sla.path("resolvedWithinSla").asInt());
    assertEquals(
        beforeSla.path("resolvedOutsideSla").asInt(), sla.path("resolvedOutsideSla").asInt());
    assertTrue(sla.path("dataQuality").path("averageResolutionTimeAvailable").asBoolean());
    assertTrue(sla.path("averageResolutionTimeHours").asDouble() > 0);
    assertEquals(
        "SLA_DEADLINE_DATE; the schema does not store a breach-recorded timestamp.",
        sla.path("dataQuality").path("historicalBreachWindowBasis").asText());
    assertEquals("2026-06-01", sla.path("historicalWindowFrom").asText());
    assertTrue(sla.path("historicalWindowEndDateInclusive").asBoolean());
  }

  @Test
  void incompleteCycleDataIsReportedAndDoesNotBecomeCompliantResolution() throws Exception {
    String adminToken = login("admin@campus.edu", "admin12345678");
    JsonNode before = insights(adminToken, "2000-01-01", "2000-01-01");
    ComplaintEntity openWithoutCycle = complaint("SUBMITTED", null, "dept-electrical", null);
    complaints.save(openWithoutCycle);
    ComplaintEntity completedWithoutCycle =
        complaint("RESOLVED", "u-stf-1", "dept-electrical", Instant.parse("2000-01-01T12:00:00Z"));
    complaints.save(completedWithoutCycle);

    JsonNode after = insights(adminToken, "2000-01-01", "2000-01-01");
    JsonNode beforeSla = before.path("metrics").path("sla");
    JsonNode sla = after.path("metrics").path("sla");
    assertEquals(
        beforeSla.path("dataQuality").path("openComplaintsWithoutCurrentCycle").asInt() + 1,
        sla.path("dataQuality").path("openComplaintsWithoutCurrentCycle").asInt());
    assertEquals(
        beforeSla.path("dataQuality").path("completedComplaintsWithoutSlaCycleInWindow").asInt()
            + 1,
        sla.path("dataQuality").path("completedComplaintsWithoutSlaCycleInWindow").asInt());
    assertEquals(
        beforeSla.path("resolvedWithinSla").asInt(), sla.path("resolvedWithinSla").asInt());
    assertFalse(sla.path("dataQuality").path("averageResolutionTimeAvailable").asBoolean());
    assertTrue(sla.path("averageResolutionTimeHours").isNull());
  }

  @Test
  void staffSlaAggregatesFollowAssignedAndDepartmentOpenScope() throws Exception {
    String staffToken = login("staff@campus.edu", "staff123");
    JsonNode before = insights(staffToken, "2026-05-31", "2026-06-01");

    ComplaintEntity assignedClosed =
        complaint("RESOLVED", "u-stf-1", "dept-electrical", NOW.minusSeconds(60));
    save(
        assignedClosed,
        cycle(
            assignedClosed,
            1,
            NOW.minusSeconds(7200),
            NOW.plusSeconds(7200),
            NOW.plusSeconds(7200),
            NOW.minusSeconds(3600),
            NOW.minusSeconds(60)));
    ComplaintEntity unassignedOpen = complaint("SUBMITTED", null, "dept-electrical", null);
    save(
        unassignedOpen,
        cycle(
            unassignedOpen,
            1,
            NOW.minusSeconds(60),
            NOW.plusSeconds(6 * 3600L),
            NOW.plusSeconds(4 * 86400L),
            null,
            null));
    ComplaintEntity otherDepartmentOpen = complaint("SUBMITTED", null, "dept-it", null);
    save(
        otherDepartmentOpen,
        cycle(
            otherDepartmentOpen,
            1,
            NOW.minusSeconds(60),
            NOW.plusSeconds(6 * 3600L),
            NOW.plusSeconds(4 * 86400L),
            null,
            null));
    ComplaintEntity assignedToOtherStaff =
        complaint("IN_PROGRESS", "u-stf-2", "dept-electrical", null);
    save(
        assignedToOtherStaff,
        cycle(
            assignedToOtherStaff,
            1,
            NOW.minusSeconds(60),
            NOW.plusSeconds(6 * 3600L),
            NOW.plusSeconds(4 * 86400L),
            null,
            null));

    JsonNode after = insights(staffToken, "2026-05-31", "2026-06-01");
    JsonNode beforeSla = before.path("metrics").path("sla");
    JsonNode sla = after.path("metrics").path("sla");
    assertEquals("STAFF_ALLOWED_COMPLAINTS", after.path("scope").asText());
    assertEquals(
        beforeSla.path("currentlyTracked").asInt() + 1, sla.path("currentlyTracked").asInt());
    assertEquals(
        beforeSla.path("resolvedWithinSla").asInt() + 1, sla.path("resolvedWithinSla").asInt());
    assertEquals(
        beforeSla.path("approachingAcknowledgement").asInt() + 1,
        sla.path("approachingAcknowledgement").asInt());
  }

  @Test
  void studentsAreForbiddenBeforeComplaintOrSlaAggregateQueries() throws Exception {
    String studentToken = login("student@campus.edu", "student123");
    clearInvocations(complaints, cycles);
    mvc.perform(
            post("/api/ai/maintenance-insights")
                .header("Authorization", "Bearer " + studentToken)
                .param("from", "2026-06-01")
                .param("to", "2026-06-01"))
        .andExpect(status().isForbidden());
    verifyNoInteractions(complaints, cycles);
  }

  @Test
  void approachingWindowIncludesItsFutureBoundaryButExcludesPastAndBeyond() throws Exception {
    String adminToken = login("admin@campus.edu", "admin12345678");
    JsonNode before = insights(adminToken, "2026-06-01", "2026-06-01");
    ComplaintEntity atThreshold = complaint("SUBMITTED", null, "dept-electrical", null);
    save(
        atThreshold,
        cycle(
            atThreshold, 1, NOW, NOW.plusSeconds(86400), NOW.plusSeconds(5 * 86400L), null, null));
    ComplaintEntity beyondThreshold = complaint("SUBMITTED", null, "dept-electrical", null);
    save(
        beyondThreshold,
        cycle(
            beyondThreshold,
            1,
            NOW,
            NOW.plusSeconds(86401),
            NOW.plusSeconds(5 * 86400L),
            null,
            null));
    ComplaintEntity deadlineNow = complaint("SUBMITTED", null, "dept-electrical", null);
    save(deadlineNow, cycle(deadlineNow, 1, NOW, NOW, NOW.plusSeconds(5 * 86400L), null, null));

    JsonNode after = insights(adminToken, "2026-06-01", "2026-06-01");
    assertEquals(
        before.path("metrics").path("sla").path("approachingAcknowledgement").asInt() + 1,
        after.path("metrics").path("sla").path("approachingAcknowledgement").asInt());
    assertEquals(
        before.path("metrics").path("sla").path("currentlyOverdue").asInt(),
        after.path("metrics").path("sla").path("currentlyOverdue").asInt());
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
      String status, String assignedTo, String departmentId, Instant resolvedAt) {
    ComplaintEntity c = new ComplaintEntity();
    c.setComplaintNumber("SLAI-" + UUID.randomUUID().toString().substring(0, 18));
    c.setTitle("SLA insights fixture");
    c.setDescription("Private complaint details remain outside the insights response.");
    c.setCategoryId(
        switch (departmentId) {
          case "dept-plumbing" -> "cat-plumbing";
          case "dept-civil" -> "cat-furniture";
          case "dept-it" -> "cat-network-and-it";
          default -> "cat-electrical";
        });
    c.setDepartmentId(departmentId);
    c.setPriority("MEDIUM");
    c.setStatus(status);
    c.setBuildingId("bld-academic");
    c.setLocationId("loc-1");
    c.setReportedBy("u-st-1");
    c.setAssignedTo(assignedTo);
    c.setCreatedAt(NOW.minusSeconds(10 * 86400L));
    c.setUpdatedAt(NOW);
    c.setResolvedAt(resolvedAt);
    return c;
  }

  private SlaCycleEntity cycle(
      ComplaintEntity complaint,
      int cycleNumber,
      Instant startedAt,
      Instant ackDeadline,
      Instant resolveDeadline,
      Instant acknowledgedAt,
      Instant resolvedAt) {
    SlaCycleEntity cycle = new SlaCycleEntity();
    cycle.setComplaintId(complaint.getComplaintNumber());
    cycle.setCycleNumber(cycleNumber);
    cycle.setStartedAt(startedAt);
    cycle.setAcknowledgeHours(8);
    cycle.setResolveHours(72);
    cycle.setAckDeadlineAt(ackDeadline);
    cycle.setResolveDeadlineAt(resolveDeadline);
    cycle.setAcknowledgedAt(acknowledgedAt);
    cycle.setResolvedAt(resolvedAt);
    return cycle;
  }

  private void save(ComplaintEntity complaint, SlaCycleEntity... cycleRows) {
    complaints.save(complaint);
    for (SlaCycleEntity cycle : cycleRows) cycles.save(cycle);
  }
}
