package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.campuscare.domain.ComplaintEntity;
import com.campuscare.repository.ComplaintRepository;
import com.campuscare.repository.SlaCycleRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@SpringBootTest(properties = {"campuscare.ai.enabled=true"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MaintenanceInsightsAiEndpointTest {
  private static final Instant NOW = Instant.parse("2026-06-01T00:00:00Z");

  @Autowired MockMvc mvc;
  @Autowired ComplaintRepository complaintRepository;
  @MockitoBean ChatModel chatModel;
  @MockitoBean Clock clock;
  @MockitoSpyBean ComplaintRepository complaints;
  @MockitoSpyBean SlaCycleRepository slaCycles;
  private final ObjectMapper mapper = new ObjectMapper();

  @BeforeEach
  void fixedClockAndFixtures() {
    doReturn(NOW).when(clock).instant();
    complaintRepository.saveAll(
        List.of(
            complaint(
                "CMP-AI-PRIVATE-0001",
                "cat-electrical",
                "dept-electrical",
                null,
                "TITLE_PRIVATE_SENTINEL student@example.edu 555-111-2222",
                "DESCRIPTION_PRIVATE_SENTINEL",
                "REPORTER_PRIVATE_SENTINEL"),
            complaint(
                "CMP-AI-PRIVATE-0002",
                "cat-plumbing",
                "dept-plumbing",
                null,
                "OTHER_DEPARTMENT_TITLE",
                "OTHER_DEPARTMENT_DESCRIPTION",
                "REPORTER_OTHER_SENTINEL"),
            complaint(
                "CMP-AI-PRIVATE-0003",
                "cat-electrical",
                "dept-electrical",
                "u-stf-2",
                "OTHER_STAFF_TITLE",
                "OTHER_STAFF_DESCRIPTION",
                "REPORTER_OTHER_STAFF_SENTINEL")));
  }

  @Test
  void adminAndStaffCallsUseOnlyScopedAggregateInputOutsideTransactionsAndStudentIsRejectedEarly()
      throws Exception {
    AtomicBoolean transactionActiveDuringProviderCall = new AtomicBoolean(true);
    AtomicReference<Prompt> capturedPrompt = new AtomicReference<>();
    when(chatModel.call(any(Prompt.class)))
        .thenAnswer(
            invocation -> {
              transactionActiveDuringProviderCall.set(
                  TransactionSynchronizationManager.isActualTransactionActive());
              capturedPrompt.set(invocation.getArgument(0));
              return validResponse();
            });

    String adminToken = login("admin@campus.edu", "admin12345678");
    JsonNode admin = insights(adminToken);
    assertEquals("CAMPUS", admin.path("scope").asText());
    assertEquals("AI", admin.path("ai").path("source").asText());
    JsonNode adminInput = promptInput(capturedPrompt.get());
    assertEquals("CAMPUS", adminInput.path("scope").asText());
    assertEquals(3, adminInput.path("totalComplaints").asInt());
    assertFalse(transactionActiveDuringProviderCall.get());
    assertContainsNoComplaintLevelData(promptInput(capturedPrompt.get()).toString());

    String staffToken = login("staff@campus.edu", "staff123");
    JsonNode staff = insights(staffToken);
    assertEquals("STAFF_ALLOWED_COMPLAINTS", staff.path("scope").asText());
    assertEquals(
        "STAFF_ALLOWED_COMPLAINTS", promptInput(capturedPrompt.get()).path("scope").asText());
    assertEquals(1, promptInput(capturedPrompt.get()).path("totalComplaints").asInt());
    assertFalse(transactionActiveDuringProviderCall.get());
    assertContainsNoComplaintLevelData(promptInput(capturedPrompt.get()).toString());

    String studentToken = login("student@campus.edu", "student123");
    clearInvocations(complaints, slaCycles, chatModel);
    mvc.perform(
            post("/api/ai/maintenance-insights").header("Authorization", "Bearer " + studentToken))
        .andExpect(status().isForbidden());
    verifyNoInteractions(complaints, slaCycles, chatModel);
  }

  private ComplaintEntity complaint(
      String number,
      String categoryId,
      String departmentId,
      String assignedTo,
      String title,
      String description,
      String reporterId) {
    ComplaintEntity c = new ComplaintEntity();
    c.setComplaintNumber(number);
    c.setTitle(title);
    c.setDescription(description);
    c.setCategoryId(categoryId);
    c.setDepartmentId(departmentId);
    c.setPriority("MEDIUM");
    c.setStatus(assignedTo == null ? "SUBMITTED" : "IN_PROGRESS");
    c.setBuildingId("bld-academic");
    c.setLocationId("loc-1");
    c.setReportedBy(reporterId);
    c.setAssignedTo(assignedTo);
    c.setCreatedAt(NOW.minusSeconds(3600));
    c.setUpdatedAt(NOW);
    return c;
  }

  private JsonNode insights(String token) throws Exception {
    MvcResult result =
        mvc.perform(
                post("/api/ai/maintenance-insights")
                    .header("Authorization", "Bearer " + token)
                    .param("from", "2026-05-31")
                    .param("to", "2026-06-01"))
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

  private JsonNode promptInput(Prompt prompt) throws Exception {
    String text = prompt.getUserMessage().getText();
    String json =
        text.substring(text.indexOf("<aggregate_data>") + 16, text.indexOf("</aggregate_data>"))
            .trim();
    return mapper.readTree(json);
  }

  private void assertContainsNoComplaintLevelData(String prompt) {
    for (String secret :
        List.of(
            "CMP-AI-PRIVATE-0001",
            "TITLE_PRIVATE_SENTINEL",
            "DESCRIPTION_PRIVATE_SENTINEL",
            "REPORTER_PRIVATE_SENTINEL",
            "student@example.edu",
            "555-111-2222",
            "OTHER_DEPARTMENT_TITLE",
            "OTHER_DEPARTMENT_DESCRIPTION",
            "REPORTER_OTHER_SENTINEL",
            "OTHER_STAFF_TITLE",
            "OTHER_STAFF_DESCRIPTION",
            "REPORTER_OTHER_STAFF_SENTINEL")) {
      assertFalse(prompt.contains(secret), "AI input must omit " + secret);
    }
    assertFalse(prompt.toLowerCase().contains("\"complaintentity\":"));
  }

  private ChatResponse validResponse() {
    String json =
        """
{"summary":"the authorized aggregate status supports continued review",
 "observations":[{"statement":"the aggregate evidence supports routine operations review",
                  "supportingMetric":"openComplaints"}],
 "recommendations":[{"title":"review open workload",
                     "reason":"the cited aggregate indicates active maintenance work",
                     "suggestedAction":"review the current workflow with the maintenance team",
                     "supportingMetric":"openComplaints"}],
 "limitations":["the supplied aggregates do not identify individual reports"]}
""";
    return new ChatResponse(List.of(new Generation(new AssistantMessage(json))));
  }
}
