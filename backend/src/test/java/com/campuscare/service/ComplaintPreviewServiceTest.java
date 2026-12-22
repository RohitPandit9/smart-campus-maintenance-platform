package com.campuscare.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.campuscare.api.AiDtos;
import com.campuscare.security.CurrentUser;
import org.junit.jupiter.api.Test;

class ComplaintPreviewServiceTest {
  private final AiTriageService triage = mock(AiTriageService.class);
  private final ComplaintSummarizationService summaries = mock(ComplaintSummarizationService.class);
  private final ComplaintPreviewService previews = new ComplaintPreviewService(triage, summaries);
  private final AiDtos.AnalyzeRequest draft =
      new AiDtos.AnalyzeRequest("Light failure", "A lab light stopped working.");

  private AiDtos.TriageResult preview(String provider) {
    when(triage.analyze(draft.title(), draft.description()))
        .thenReturn(
            new AiDtos.TriageResult(
                "Electrical",
                "MEDIUM",
                "Electrical Maintenance",
                "",
                0.0,
                provider,
                "test",
                "Electrical fixture",
                "One room",
                true,
                "Review required"));
    try (var user = mockStatic(CurrentUser.class)) {
      user.when(CurrentUser::role).thenReturn("STUDENT");
      user.when(CurrentUser::id).thenReturn("student");
      return previews.analyze(draft);
    }
  }

  @Test
  void ruleBasedTriageStillGetsIndependentChatSummary() {
    when(summaries.summarize(any()))
        .thenReturn(
            new AiDtos.SummaryResult("Lab light failed.", "OLLAMA_CHAT_MODEL", "AI_GENERATED", ""));
    var result = preview("RULE_BASED_FALLBACK");
    assertEquals("RULE_BASED_FALLBACK", result.provider());
    assertEquals("OLLAMA_CHAT_MODEL", result.summaryProvider());
    assertEquals("Lab light failed.", result.summary());
    assertTrue(result.reviewRequired());
  }

  @Test
  void blockedInputNeverReachesChat() {
    assertEquals("NOT_REQUESTED", preview("REVIEW_REQUIRED").summaryProvider());
    verifyNoInteractions(summaries);
  }

  @Test
  void chatTimeoutPreservesDecisionSource() {
    when(summaries.summarize(any()))
        .thenReturn(
            new AiDtos.SummaryResult(
                "Unavailable", "RULE_BASED_FALLBACK", "DETERMINISTIC_FALLBACK", "Timeout"));
    var result = preview("OLLAMA_DECISION_MODEL");
    assertEquals("OLLAMA_DECISION_MODEL", result.provider());
    assertEquals("RULE_BASED_FALLBACK", result.summaryProvider());
    assertEquals("Timeout", result.summaryFallbackReason());
  }
}
