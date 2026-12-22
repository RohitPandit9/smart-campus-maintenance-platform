package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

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

/** Phase 6 notification management integration tests. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NotificationManagementTest {

  @Autowired MockMvc mvc;
  @Autowired com.campuscare.service.NotificationService notificationService;

  private final ObjectMapper om = new ObjectMapper();

  private String newEmail() {
    return "ntf-" + UUID.randomUUID().toString().substring(0, 8) + "@test.edu";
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

  private JsonNode patchJson(String uri, String token) throws Exception {
    MvcResult res =
        mvc.perform(
                patch(uri).header("Authorization", "Bearer " + token).contentType(APPLICATION_JSON))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private JsonNode createComplaint(String token) throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("title", "Notification test complaint");
    body.put("description", "Testing notification generation.");
    body.put("categoryId", "cat-electrical");
    body.put("buildingId", "bld-academic");
    body.put("locationId", "loc-1");
    return postJson("/api/complaints", token, body);
  }

  private JsonNode createPlumbingComplaint(String token) throws Exception {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("title", "Plumbing notification test");
    body.put("description", "Testing plumbing notification flow.");
    body.put("categoryId", "cat-plumbing");
    body.put("buildingId", "bld-academic");
    body.put("locationId", "loc-1");
    return postJson("/api/complaints", token, body);
  }

  // ── Notification creation on complaint submission ────────────────────────

  @Test
  void complaintSubmissionCreatesNotification() throws Exception {
    JsonNode student = register("Notif Creator", newEmail());
    createComplaint(student.get("token").asText());

    MvcResult res =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(res.getResponse().getContentAsString()).get("data");
    assertTrue(list.size() >= 1, "student should have at least one notification after submitting");
    boolean found = false;
    for (JsonNode n : list) {
      if (n.get("title").asText().contains("submitted")) {
        found = true;
        break;
      }
    }
    assertTrue(found, "should contain a submission notification");
  }

  // ── Unread count ─────────────────────────────────────────────────────────

  @Test
  void unreadCountReflectsUnreadNotifications() throws Exception {
    JsonNode student = register("Notif Count", newEmail());
    createComplaint(student.get("token").asText());

    MvcResult res =
        mvc.perform(
                get("/api/notifications/unread-count")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode data = om.readTree(res.getResponse().getContentAsString()).get("data");
    assertTrue(data.get("count").asLong() >= 1);
  }

  // ── Mark as read ─────────────────────────────────────────────────────────

  @Test
  void markNotificationAsRead() throws Exception {
    JsonNode student = register("Notif Read", newEmail());
    createComplaint(student.get("token").asText());

    MvcResult listRes =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(listRes.getResponse().getContentAsString()).get("data");
    assertTrue(list.size() >= 1);
    String notifId = list.get(0).get("id").asText();

    JsonNode updated =
        patchJson("/api/notifications/" + notifId + "/read", student.get("token").asText());
    assertTrue(updated.get("isRead").asBoolean());
  }

  // ── Mark all as read ─────────────────────────────────────────────────────

  @Test
  void markAllNotificationsAsRead() throws Exception {
    JsonNode student = register("Notif ReadAll", newEmail());
    createComplaint(student.get("token").asText());

    postJson("/api/notifications/read-all", student.get("token").asText(), Map.of());

    MvcResult res =
        mvc.perform(
                get("/api/notifications/unread-count")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode data = om.readTree(res.getResponse().getContentAsString()).get("data");
    assertEquals(0, data.get("count").asLong());
  }

  // ── Notification ownership ───────────────────────────────────────────────

  @Test
  void userCannotAccessAnotherUsersNotification() throws Exception {
    JsonNode studentA = register("Notif Owner A", newEmail());
    JsonNode studentB = register("Notif Owner B", newEmail());
    createComplaint(studentA.get("token").asText());

    MvcResult listRes =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + studentA.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(listRes.getResponse().getContentAsString()).get("data");
    assertTrue(list.size() >= 1);
    String notifId = list.get(0).get("id").asText();

    // Student B tries to read Student A's notification
    mvc.perform(
            patch("/api/notifications/" + notifId + "/read")
                .header("Authorization", "Bearer " + studentB.get("token").asText()))
        .andExpect(status().isForbidden());
  }

  // ── Delete notification ──────────────────────────────────────────────────

  @Test
  void deleteOwnNotification() throws Exception {
    JsonNode student = register("Notif Delete", newEmail());
    createComplaint(student.get("token").asText());

    MvcResult listRes =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(listRes.getResponse().getContentAsString()).get("data");
    assertTrue(list.size() >= 1);
    String notifId = list.get(0).get("id").asText();

    mvc.perform(
            delete("/api/notifications/" + notifId)
                .header("Authorization", "Bearer " + student.get("token").asText()))
        .andExpect(status().isOk());

    // Verify it's gone
    MvcResult afterRes =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode afterList = om.readTree(afterRes.getResponse().getContentAsString()).get("data");
    for (JsonNode n : afterList) {
      assertNotEquals(notifId, n.get("id").asText());
    }
  }

  // ── Pagination ───────────────────────────────────────────────────────────

  @Test
  void notificationPaginationWorks() throws Exception {
    JsonNode student = register("Notif Pager", newEmail());
    // Create multiple complaints to generate multiple notifications
    createComplaint(student.get("token").asText());
    createComplaint(student.get("token").asText());
    createComplaint(student.get("token").asText());

    MvcResult res =
        mvc.perform(
                get("/api/notifications?page=0&size=2")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode page = om.readTree(res.getResponse().getContentAsString()).get("data");
    assertTrue(page.has("content"));
    assertTrue(page.has("totalElements"));
    assertTrue(page.has("totalPages"));
    assertTrue(page.get("totalElements").asLong() >= 3);
  }

  // ── Plain list without page param (frontend contract) ────────────────────

  @Test
  void notificationListWithoutPageParamReturnsArray() throws Exception {
    JsonNode student = register("Notif Array", newEmail());
    createComplaint(student.get("token").asText());

    MvcResult res =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode data = om.readTree(res.getResponse().getContentAsString()).get("data");
    assertTrue(data.isArray(), "without page param, response must be a plain array");
  }

  // ── Preferences ──────────────────────────────────────────────────────────

  @Test
  void getAndUpdateNotificationPreferences() throws Exception {
    JsonNode student = register("Notif Prefs", newEmail());

    MvcResult getRes =
        mvc.perform(
                get("/api/users/me/notification-preferences")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode prefs = om.readTree(getRes.getResponse().getContentAsString()).get("data");
    assertTrue(prefs.get("complaintUpdates").asBoolean());

    // Disable complaint updates
    mvc.perform(
            put("/api/users/me/notification-preferences")
                .header("Authorization", "Bearer " + student.get("token").asText())
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("complaintUpdates", false))))
        .andExpect(status().isOk());

    MvcResult afterRes =
        mvc.perform(
                get("/api/users/me/notification-preferences")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode afterPrefs = om.readTree(afterRes.getResponse().getContentAsString()).get("data");
    assertFalse(afterPrefs.get("complaintUpdates").asBoolean());
  }

  // ── Unauthenticated access rejected ──────────────────────────────────────

  @Test
  void unauthenticatedNotificationAccessRejected() throws Exception {
    mvc.perform(get("/api/notifications")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/notifications/unread-count")).andExpect(status().isUnauthorized());
  }

  // ── Verification generates staff notification ──────────────────────────────

  @Test
  void verificationGeneratesStaffNotification() throws Exception {
    JsonNode student = register("Verify Notif", newEmail());
    JsonNode complaint = createPlumbingComplaint(student.get("token").asText());
    String id = complaint.get("id").asText();

    JsonNode admin = login("admin@campus.edu", "admin12345678");
    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));

    JsonNode staff = login("mahesh.kumar@campus.edu", "staff123");
    mvc.perform(
            patch("/api/complaints/" + id + "/status")
                .header("Authorization", "Bearer " + staff.get("token").asText())
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("status", "IN_PROGRESS"))))
        .andExpect(status().isOk());

    postJson(
        "/api/complaints/" + id + "/resolution",
        staff.get("token").asText(),
        Map.of("note", "Fixed the plumbing issue completely."));

    postJson("/api/complaints/" + id + "/verify", student.get("token").asText(), Map.of());

    MvcResult res =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + staff.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(res.getResponse().getContentAsString()).get("data");
    boolean found = false;
    for (JsonNode n : list) {
      if (n.get("title").asText().toLowerCase().contains("verified")) {
        found = true;
        break;
      }
    }
    assertTrue(found, "staff should receive a verification notification");
  }

  // ── Reopening notifies previously assigned staff ──────────────────────────

  @Test
  void reopeningNotifiesPreviouslyAssignedStaff() throws Exception {
    JsonNode student = register("Reopen Notif", newEmail());
    JsonNode complaint = createPlumbingComplaint(student.get("token").asText());
    String id = complaint.get("id").asText();

    JsonNode admin = login("admin@campus.edu", "admin12345678");
    postJson(
        "/api/complaints/" + id + "/assignments",
        admin.get("token").asText(),
        Map.of("staffId", "u-stf-2", "departmentId", "dept-plumbing"));

    JsonNode staff = login("mahesh.kumar@campus.edu", "staff123");
    mvc.perform(
            patch("/api/complaints/" + id + "/status")
                .header("Authorization", "Bearer " + staff.get("token").asText())
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("status", "IN_PROGRESS"))))
        .andExpect(status().isOk());

    postJson(
        "/api/complaints/" + id + "/resolution",
        staff.get("token").asText(),
        Map.of("note", "Attempted fix for reopen test."));

    postJson(
        "/api/complaints/" + id + "/reopen",
        student.get("token").asText(),
        Map.of("reason", "The issue is not actually fixed yet."));

    MvcResult res =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + staff.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(res.getResponse().getContentAsString()).get("data");
    boolean found = false;
    for (JsonNode n : list) {
      if (n.get("title").asText().contains("reopened")) {
        found = true;
        break;
      }
    }
    assertTrue(found, "previously assigned staff should receive a reopen notification");
  }

  // ── Rolled-back complaint produces no notification ────────────────────────

  @Test
  void rolledBackComplaintProducesNoNotification() throws Exception {
    JsonNode student = register("Rollback Test", newEmail());

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("title", "Should fail");
    body.put("description", "This should not create a notification.");
    body.put("categoryId", "nonexistent-category");
    body.put("buildingId", "bld-academic");
    body.put("locationId", "loc-1");

    mvc.perform(
            post("/api/complaints")
                .header("Authorization", "Bearer " + student.get("token").asText())
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(body)))
        .andExpect(status().isBadRequest());

    MvcResult res =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(res.getResponse().getContentAsString()).get("data");
    assertEquals(0, list.size(), "no notification should exist for a failed complaint creation");
  }

  // ── Duplicate event keys suppressed ───────────────────────────────────────

  @Test
  void duplicateEventKeysDoNotCreateDuplicates() throws Exception {
    JsonNode student = register("Dedup Test", newEmail());
    String userId = student.get("user").get("id").asText();

    notificationService.notify(
        userId, "Dedup Title", "Message", "COMPLAINT", null, "dedup-test-key-unique");
    notificationService.notify(
        userId, "Dedup Title", "Message", "COMPLAINT", null, "dedup-test-key-unique");

    MvcResult res =
        mvc.perform(
                get("/api/notifications")
                    .header("Authorization", "Bearer " + student.get("token").asText()))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(res.getResponse().getContentAsString()).get("data");
    long count = 0;
    for (JsonNode n : list) {
      if ("Dedup Title".equals(n.get("title").asText())) count++;
    }
    assertEquals(1, count, "duplicate event keys should not create duplicate notifications");
  }

  // ── Transaction behavior: deferral, rollback, failure isolation ──────────

  @Autowired com.campuscare.repository.NotificationRepository notificationRepository;
  @Autowired com.campuscare.repository.UserRepository userRepository;
  @Autowired org.springframework.transaction.PlatformTransactionManager txManager;

  /**
   * Proof of the afterCommit contract: 1. The notification is NOT written while the original
   * transaction is still active (deferred). 2. After the original transaction commits, the row
   * exists and is visible from a separate transaction (this test method is non-transactional, so
   * every repository call here runs in its own transaction). With the old broken
   * PROPAGATION_REQUIRED behavior step 2 fails, because the deferred save joined the
   * already-committed ghost transaction and was silently dropped.
   */
  @Test
  void notificationIsDeferredUntilAfterCommitAndVisibleInSeparateTransaction() throws Exception {
    JsonNode student = register("Defer Test", newEmail());
    String userId = student.get("user").get("id").asText();
    String eventKey = "defer-test-" + UUID.randomUUID();

    org.springframework.transaction.support.TransactionTemplate tx =
        new org.springframework.transaction.support.TransactionTemplate(txManager);
    tx.executeWithoutResult(
        status -> {
          notificationService.notify(
              userId, "Deferred Title", "Deferred message", "COMPLAINT", null, eventKey);
          assertFalse(
              notificationRepository.existsByEventKey(eventKey),
              "notification must be deferred until after the original transaction commits");
        });

    assertTrue(
        notificationRepository.existsByEventKey(eventKey),
        "notification must be committed by afterCommit and visible from a separate transaction");
  }

  /**
   * A transaction marked rollback-only never fires afterCommit, so the registered notification
   * callback must not run and no row may be persisted.
   */
  @Test
  void rolledBackTransactionDoesNotPersistNotification() throws Exception {
    JsonNode student = register("Rollback Tx", newEmail());
    String userId = student.get("user").get("id").asText();
    String eventKey = "rollback-test-" + UUID.randomUUID();

    org.springframework.transaction.support.TransactionTemplate tx =
        new org.springframework.transaction.support.TransactionTemplate(txManager);
    tx.executeWithoutResult(
        status -> {
          notificationService.notify(
              userId, "Rollback Title", "Rollback message", "COMPLAINT", null, eventKey);
          status.setRollbackOnly();
        });

    assertFalse(
        notificationRepository.existsByEventKey(eventKey),
        "a rolled-back transaction must not persist any notification");
  }

  /**
   * End-to-end failure isolation: the reporter notification of a complaint submission is forced to
   * fail by pre-seeding the exact eventKey it will use (unique-constraint collision), yet the
   * complaint itself commits, the HTTP response stays 200, and the complaint remains readable in a
   * later, separate request.
   */
  @Test
  void complaintRemainsCommittedWhenNotificationPersistenceFails() throws Exception {
    JsonNode student = register("Isolation Test", newEmail());
    String token = student.get("token").asText();
    String reporterId = student.get("user").get("id").asText();

    JsonNode first = createComplaint(token);
    String firstNumber = first.get("id").asText();
    long seq = Long.parseLong(firstNumber.substring(firstNumber.lastIndexOf('-') + 1));
    String predicted =
        firstNumber.substring(0, firstNumber.lastIndexOf('-') + 1) + String.format("%06d", seq + 1);

    // Seed the exact eventKey the next submission's reporter notification will use.
    notificationService.notify(
        reporterId, "Collision seed", "seed", "COMPLAINT", null, predicted + ":submitted");

    // Must still return 200 even though the reporter notification insert fails after commit.
    JsonNode second = createComplaint(token);
    assertEquals(predicted, second.get("id").asText(), "complaint number prediction must hold");

    MvcResult res =
        mvc.perform(get("/api/complaints/" + predicted).header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andReturn();
    assertEquals(
        predicted,
        om.readTree(res.getResponse().getContentAsString()).get("data").get("id").asText());

    MvcResult notifRes =
        mvc.perform(get("/api/notifications").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode list = om.readTree(notifRes.getResponse().getContentAsString()).get("data");
    long submissionNotifs = 0;
    for (JsonNode n : list) {
      if (n.get("message").asText().contains(predicted)
          && "Complaint submitted".equals(n.get("title").asText())) {
        submissionNotifs++;
      }
    }
    assertEquals(
        0,
        submissionNotifs,
        "the colliding reporter notification must be absent while the complaint survives");
  }

  /**
   * Failure logging: a persistence exception (simulated repository outage) must not propagate to
   * the caller and must be logged at ERROR with eventKey, recipient, type and complaint context.
   */
  @Test
  void notificationPersistenceFailureIsLoggedAndDoesNotPropagate() throws Exception {
    JsonNode student = register("Failure Log", newEmail());
    String userId = student.get("user").get("id").asText();

    com.campuscare.repository.NotificationRepository failingRepo =
        org.mockito.Mockito.mock(com.campuscare.repository.NotificationRepository.class);
    org.mockito.Mockito.when(
            failingRepo.saveAndFlush(
                org.mockito.ArgumentMatchers.any(com.campuscare.domain.NotificationEntity.class)))
        .thenThrow(new IllegalStateException("simulated notification store outage"));

    com.campuscare.service.NotificationService failingService =
        new com.campuscare.service.NotificationService(failingRepo, userRepository, txManager);

    ch.qos.logback.classic.Logger logger =
        (ch.qos.logback.classic.Logger)
            org.slf4j.LoggerFactory.getLogger(com.campuscare.service.NotificationService.class);
    ch.qos.logback.core.read.ListAppender<ch.qos.logback.classic.spi.ILoggingEvent> appender =
        new ch.qos.logback.core.read.ListAppender<>();
    appender.start();
    logger.addAppender(appender);
    try {
      failingService.notify(
          userId,
          "Failure Title",
          "Failure message",
          "COMPLAINT",
          "CMP-0000-000000",
          "failure-test-key");
    } finally {
      logger.detachAppender(appender);
    }

    boolean errorLogged =
        appender.list.stream()
            .anyMatch(
                e ->
                    e.getLevel() == ch.qos.logback.classic.Level.ERROR
                        && e.getFormattedMessage().contains("failure-test-key")
                        && e.getFormattedMessage().contains(userId)
                        && e.getFormattedMessage().contains("COMPLAINT")
                        && e.getFormattedMessage().contains("CMP-0000-000000"));
    assertTrue(
        errorLogged,
        "notification failure must be logged at ERROR with eventKey, recipient, type and complaint"
            + " context");
  }
}
