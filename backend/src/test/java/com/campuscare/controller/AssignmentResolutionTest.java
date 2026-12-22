package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Phase 5 integration tests for assignment, claim, resolution, verification and feedback against
 * the real security filter chain and persistence layer.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AssignmentResolutionTest {

  @Autowired MockMvc mvc;
  @Autowired com.campuscare.repository.SlaCycleRepository cycles;

  private final ObjectMapper om = new ObjectMapper();

  private String newEmail() {
    return "p5-" + UUID.randomUUID().toString().substring(0, 8) + "@test.edu";
  }

  private JsonNode register(String name, String email) throws Exception {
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

  private JsonNode postJson(String uri, String token, Object body) throws Exception {
    MvcResult res =
        mvc.perform(
                post(uri)
                    .header("Authorization", "Bearer " + token)
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(body)))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private JsonNode postJsonExpect(String uri, String token, Object body, int status)
      throws Exception {
    MvcResult res =
        mvc.perform(
                post(uri)
                    .header("Authorization", "Bearer " + token)
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(body)))
            .andExpect(status().is(status))
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString());
  }

  private JsonNode patchJsonExpect(String uri, String token, Object body, int status)
      throws Exception {
    MvcResult res =
        mvc.perform(
                patch(uri)
                    .header("Authorization", "Bearer " + token)
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(body)))
            .andExpect(status().is(status))
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString());
  }

  private JsonNode getDetail(String uri, String token) throws Exception {
    MvcResult res =
        mvc.perform(get(uri).header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private JsonNode patchJson(String uri, String token) throws Exception {
    MvcResult res =
        mvc.perform(
                patch(uri).header("Authorization", "Bearer " + token).contentType(APPLICATION_JSON))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private String plumbingStaffToken() throws Exception {
    return login("mahesh.kumar@campus.edu", "staff123").get("token").asText();
  }

  private String adminLoginToken() throws Exception {
    return login("admin@campus.edu", "admin12345678").get("token").asText();
  }

  private JsonNode createComplaint(String token) throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("title", "Leaking tap in washroom");
    body.put("description", "The tap near the washroom keeps leaking water.");
    body.put("categoryId", "cat-plumbing");
    body.put("buildingId", "bld-academic");
    body.put("locationId", "loc-1");
    return postJson("/api/complaints", token, body);
  }

  private String createSubmittedComplaint() throws Exception {
    JsonNode student = register("Phase5 Student", newEmail());
    return createComplaint(student.get("token").asText()).get("id").asText();
  }

  @Test
  void withdrawalRequiresOwnerAndReasonAndIsTerminal() throws Exception {
    String owner = register("Student Owner", newEmail()).get("token").asText();
    String other = register("Another Student", newEmail()).get("token").asText();
    String path = "/api/complaints/" + createComplaint(owner).get("id").asText();
    String uri = path + "/withdraw";
    var reason = Map.of("reason", "MISTAKE");
    postJsonExpect(uri, other, reason, 403);
    postJsonExpect(uri, owner, Map.of(), 400);
    postJsonExpect(uri, owner, Map.of("reason", "UNKNOWN"), 400);
    postJsonExpect(uri, owner, Map.of("reason", "OTHER", "details", "     "), 400);
    postJsonExpect(uri, owner, Map.of("reason", "OTHER", "details", "a".repeat(491)), 400);
    JsonNode result = postJson(uri, owner, reason);
    assertEquals("WITHDRAWN", result.get("status").asText());
    assertTrue(result.get("statusHistory").toString().contains("Submitted by mistake"));
    postJsonExpect(uri, owner, reason, 400);
    assertEquals(2, getDetail(path, owner).get("statusHistory").size());
    String number = result.get("id").asText();
    var cycle = cycles.findFirstByComplaintIdOrderByCycleNumberDesc(number).orElseThrow();
    assertNull(cycle.getResolvedAt(), "Withdrawal must not count as resolution");
    var cutoff = cycle.getResolveDeadlineAt().plusSeconds(86400);
    assertTrue(
        cycles.findByResolvedAtIsNullAndResolveDeadlineAtBefore(cutoff).stream()
            .noneMatch(row -> number.equals(row.getComplaintId())));
    assertTrue(
        cycles.findByAcknowledgedAtIsNullAndAckDeadlineAtBefore(cutoff).stream()
            .noneMatch(row -> number.equals(row.getComplaintId())));
  }

  @Test
  void assignedWithdrawalNotifiesStaffAndAdminAndBlocksWork() throws Exception {
    String owner = register("Student Owner", newEmail()).get("token").asText();
    String staff = plumbingStaffToken();
    String admin = adminLoginToken();
    String number = createComplaint(owner).get("id").asText();
    String path = "/api/complaints/" + number;
    postJson(path + "/claim", staff, Map.of());
    var reason = Map.of("reason", "OTHER", "details", "Wrong location selected");
    postJsonExpect(path + "/withdraw", staff, reason, 403);
    postJsonExpect(path + "/withdraw", admin, reason, 403);
    var result = postJson(path + "/withdraw", owner, reason);
    assertEquals("WITHDRAWN", result.get("status").asText());
    assertEquals(1, result.get("assignmentHistory").size());
    assertTrue(result.get("statusHistory").toString().contains("Other: Wrong location selected"));
    assertFalse(
        getDetail("/api/dashboard/staff", staff).get("assigned").toString().contains(number));
    patchJsonExpect(path + "/status", staff, Map.of("status", "IN_PROGRESS"), 400);
    for (String token : new String[] {staff, admin}) {
      assertTrue(
          getDetail("/api/notifications", token).toString().contains(number + " was withdrawn"));
    }
    String active = "/api/complaints/" + createComplaint(owner).get("id").asText();
    postJson(active + "/claim", staff, Map.of());
    patchJsonExpect(active + "/status", staff, Map.of("status", "IN_PROGRESS"), 200);
    postJsonExpect(active + "/withdraw", owner, reason, 400);
    assertEquals("IN_PROGRESS", getDetail(active, owner).get("status").asText());
  }

  @Test
  void adminCanAssignToStaffInSameDepartment() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode admin = login("admin@campus.edu", "admin12345678");

    JsonNode assigned =
        postJson(
            "/api/complaints/" + id + "/assignments",
            admin.get("token").asText(),
            Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));
    assertEquals("ASSIGNED", assigned.get("status").asText());
    assertEquals("u-stf-2", assigned.get("assignedTo").asText());

    JsonNode detail = getDetail("/api/complaints/" + id, admin.get("token").asText());
    // assignment history must be append-only: one entry per assignment
    assertEquals(1, detail.get("assignmentHistory").size());
    assertEquals(
        "u-stf-2", detail.get("assignmentHistory").get(0).get("newStaff").get("id").asText());
  }

  @Test
  void adminReassignmentPreservesAssignmentHistory() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));
    // reassignment appends a second entry; earlier entries are never overwritten
    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of(
            "staffId",
            "u-stf-2",
            "departmentId",
            "dept-plumbing",
            "note",
            "Reassigned for coverage."));

    JsonNode detail = getDetail("/api/complaints/" + id, admin.get("token").asText());
    assertEquals(2, detail.get("assignmentHistory").size());
  }

  @Test
  void assignRejectsInvalidStaffId() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    postJsonExpect(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "does-not-exist", "departmentId", "dept-plumbing"),
        404);
  }

  @Test
  void assignRejectsInactiveStaff() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    // deactivate staff u-stf-2, attempt assignment, reactivate
    patchJson("/api/admin/users/u-stf-2/toggle-active", admin.get("token").asText());
    try {
      postJsonExpect(
          "/api/complaints/" + id + "/assignments",
          admin.get("token").asText(),
          Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"),
          400);
    } finally {
      patchJson("/api/admin/users/u-stf-2/toggle-active", admin.get("token").asText());
    }
  }

  @Test
  void assignRejectsWrongDepartment() throws Exception {
    String id = createSubmittedComplaint(); // plumbing complaint
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    postJsonExpect(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-1", "departmentId", "dept-electrical"),
        400);
  }

  @Test
  void studentCannotAssign() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode student = login("student@campus.edu", "student123");
    postJsonExpect(
        "/api/complaints/" + id + "/assignments",
        student.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"),
        403);
  }

  @Test
  void staffCannotAssignThroughAdminEndpoint() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode staff = login("staff@campus.edu", "staff123");
    postJsonExpect(
        "/api/complaints/" + id + "/assignments",
        staff.get("token").asText(),
        Map.of("staffId", "u-stf-1", "departmentId", "dept-electrical"),
        403);
  }

  @Test
  void staffCanClaimEligibleUnassignedComplaint() throws Exception {
    String id = createSubmittedComplaint(); // plumbing, unassigned
    JsonNode staff = login("mahesh.kumar@campus.edu", "staff123"); // dept-plumbing

    JsonNode claimed =
        postJson("/api/complaints/" + id + "/claim", staff.get("token").asText(), Map.of());
    assertEquals("ASSIGNED", claimed.get("status").asText());
    assertEquals("u-stf-2", claimed.get("assignedTo").asText());
  }

  @Test
  void staffCannotClaimAnotherDepartmentsComplaint() throws Exception {
    String id = createSubmittedComplaint(); // plumbing
    JsonNode staff = login("staff@campus.edu", "staff123"); // dept-electrical
    postJsonExpect("/api/complaints/" + id + "/claim", staff.get("token").asText(), Map.of(), 403);
  }

  @Test
  void concurrentClaimsResultInExactlyOneWinner() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode staff = login("mahesh.kumar@campus.edu", "staff123");
    String token = staff.get("token").asText();

    int threads = 6;
    ExecutorService pool = Executors.newFixedThreadPool(threads);
    CountDownLatch start = new CountDownLatch(1);
    CountDownLatch done = new CountDownLatch(threads);
    AtomicInteger successes = new AtomicInteger();
    AtomicInteger conflicts = new AtomicInteger();
    List<Throwable> unexpected = new ArrayList<>();

    for (int i = 0; i < threads; i++) {
      pool.submit(
          () -> {
            try {
              start.await();
              MvcResult res =
                  mvc.perform(
                          post("/api/complaints/" + id + "/claim")
                              .header("Authorization", "Bearer " + token)
                              .contentType(APPLICATION_JSON)
                              .content("{}"))
                      .andReturn();
              int status = res.getResponse().getStatus();
              if (status == 200) successes.incrementAndGet();
              else if (status == 400 || status == 403 || status == 409) conflicts.incrementAndGet();
            } catch (Throwable t) {
              unexpected.add(t);
            } finally {
              done.countDown();
            }
          });
    }
    start.countDown();
    assertTrue(done.await(30, TimeUnit.SECONDS), "concurrent claims timed out");
    pool.shutdownNow();

    assertTrue(
        unexpected.isEmpty(), "unexpected exception during concurrent claims: " + unexpected);
    assertEquals(1, successes.get(), "exactly one claim must succeed");
    assertEquals(threads - 1, conflicts.get(), "all other claims must be rejected");
  }

  @Test
  void staffCannotClaimAlreadyAssignedComplaint() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));

    JsonNode other = login("mahesh.kumar@campus.edu", "staff123");
    postJsonExpect("/api/complaints/" + id + "/claim", other.get("token").asText(), Map.of(), 400);
  }

  @Test
  void fullLifecycleAssignmentResolutionVerificationFeedback() throws Exception {
    // verify/feedback must use the reporting student, not an unrelated account
    JsonNode student = register("Phase5 Reporter", newEmail());
    String id = createComplaint(student.get("token").asText()).get("id").asText();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    JsonNode staff = login("mahesh.kumar@campus.edu", "staff123");

    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));

    // start work
    JsonNode inProgress =
        patchJsonExpect(
                "/api/complaints/" + id + "/status",
                staff.get("token").asText(),
                Map.of("status", "IN_PROGRESS", "note", "Investigating the leak."),
                200)
            .get("data");
    assertEquals("IN_PROGRESS", inProgress.get("status").asText());

    // resolve with the array evidence shape the frontend sends
    JsonNode resolved =
        postJson(
            "/api/complaints/" + id + "/resolution",
            staff.get("token").asText(),
            Map.of("note", "Replaced the washer and tested the tap.", "evidenceImages", List.of()));
    assertEquals("RESOLVED", resolved.get("status").asText());
    assertNotNull(resolved.get("resolution"));

    // duplicate resolution must be rejected
    postJsonExpect(
        "/api/complaints/" + id + "/resolution",
        staff.get("token").asText(),
        Map.of("note", "A second resolution attempt.", "evidenceImages", List.of()),
        400);

    // student verifies
    JsonNode verified =
        postJson("/api/complaints/" + id + "/verify", student.get("token").asText(), Map.of());
    assertEquals("VERIFIED", verified.get("status").asText());

    // feedback with invalid rating rejected, valid rating accepted
    postJsonExpect(
        "/api/complaints/" + id + "/feedback",
        student.get("token").asText(),
        Map.of("rating", 9, "comment", "too high"),
        400);
    JsonNode feedback =
        postJson(
            "/api/complaints/" + id + "/feedback",
            student.get("token").asText(),
            Map.of("rating", 4, "comment", "Fixed quickly, thanks."));
    assertEquals(4, feedback.get("feedback").get("rating").asInt());
  }

  @Test
  void emptyResolutionNoteIsRejected() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    JsonNode staff = login("mahesh.kumar@campus.edu", "staff123");
    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));
    patchJsonExpect(
        "/api/complaints/" + id + "/status",
        staff.get("token").asText(),
        Map.of("status", "IN_PROGRESS"),
        200);
    postJsonExpect(
        "/api/complaints/" + id + "/resolution",
        staff.get("token").asText(),
        Map.of("note", ""),
        400);
  }

  @Test
  void staffCannotResolveAnotherStaffsComplaint() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));

    JsonNode other = login("staff@campus.edu", "staff123"); // electrical staff, not assigned
    postJsonExpect(
        "/api/complaints/" + id + "/resolution",
        other.get("token").asText(),
        Map.of("note", "Trying to resolve someone else's complaint."),
        403);
  }

  @Test
  void staffCannotStartWorkOnUnassignedComplaint() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode staff = login("mahesh.kumar@campus.edu", "staff123");
    patchJsonExpect(
        "/api/complaints/" + id + "/status",
        staff.get("token").asText(),
        Map.of("status", "IN_PROGRESS"),
        403);
  }

  @Test
  void reopeningPreservesPreviousResolutionHistory() throws Exception {
    JsonNode student = register("Phase5 Reopener", newEmail());
    String id = createComplaint(student.get("token").asText()).get("id").asText();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    JsonNode staff = login("mahesh.kumar@campus.edu", "staff123");

    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));
    patchJsonExpect(
        "/api/complaints/" + id + "/status",
        staff.get("token").asText(),
        Map.of("status", "IN_PROGRESS"),
        200);
    postJson(
        "/api/complaints/" + id + "/resolution",
        staff.get("token").asText(),
        Map.of("note", "First resolution attempt.", "evidenceImages", List.of()));

    JsonNode reopened =
        postJson(
            "/api/complaints/" + id + "/reopen",
            student.get("token").asText(),
            Map.of("reason", "The leak started again after an hour."));
    assertEquals("REOPENED", reopened.get("status").asText());
    // old resolution rows must survive the reopen
    assertTrue(
        reopened.get("resolutionHistory").size() >= 1, "resolution history must be preserved");
    assertTrue(reopened.get("statusHistory").size() >= 4, "status history must be append-only");
  }

  @Test
  void studentCannotVerifyOrReopenAnotherStudentsComplaint() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode other = register("Other Student", newEmail());

    postJsonExpect("/api/complaints/" + id + "/verify", other.get("token").asText(), Map.of(), 403);
    postJsonExpect(
        "/api/complaints/" + id + "/reopen",
        other.get("token").asText(),
        Map.of("reason", "Not my complaint but trying anyway."),
        403);
  }

  @Test
  void statusHistoryRecordsPreviousAndNewStatus() throws Exception {
    String id = createSubmittedComplaint();
    JsonNode admin = login("admin@campus.edu", "admin12345678");
    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));

    MvcResult res =
        mvc.perform(
                get("/api/complaints/" + id)
                    .header("Authorization", "Bearer " + admin.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode history =
        om.readTree(res.getResponse().getContentAsString()).get("data").get("statusHistory");
    assertEquals("SUBMITTED", history.get(0).get("status").asText());
    assertTrue(
        history.get(0).get("previousStatus").isNull(), "initial entry has no previous status");
    assertEquals("ASSIGNED", history.get(1).get("status").asText());
    assertEquals("SUBMITTED", history.get(1).get("previousStatus").asText());
  }
}
