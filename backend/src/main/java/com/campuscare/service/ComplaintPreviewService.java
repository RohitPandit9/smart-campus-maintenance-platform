package com.campuscare.service;

import com.campuscare.api.AiDtos;
import com.campuscare.security.CurrentUser;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import org.springframework.stereotype.Service;

/** Short-lived, user-scoped draft results. The browser never supplies trusted model output. */
@Service
public class ComplaintPreviewService {
  private record Draft(String user, String title, String description) {}

  private record Preview(AiDtos.TriageResult result, Instant expires) {}

  private static final Duration LIFETIME = Duration.ofMinutes(10);
  private final LinkedHashMap<Draft, Preview> previews = new LinkedHashMap<>();
  private final AiTriageService triage;
  private final ComplaintSummarizationService summaries;

  public ComplaintPreviewService(AiTriageService triage, ComplaintSummarizationService summaries) {
    this.triage = triage;
    this.summaries = summaries;
  }

  public AiDtos.TriageResult analyze(AiDtos.AnalyzeRequest request) {
    var result = triage.analyze(request.title(), request.description());
    // Classification uncertainty does not prevent a grounded summary. Respect the safety gate.
    if (!"REVIEW_REQUIRED".equals(result.provider())) {
      var input = new AiDtos.SummaryInput(request.title(), request.description(), "");
      var summary = summaries.summarize(input);
      result =
          new AiDtos.TriageResult(
              result.suggestedCategory(),
              result.suggestedPriority(),
              result.suggestedDepartment(),
              summary.summary(),
              result.confidence(),
              result.provider(),
              result.model(),
              result.categoryExplanation(),
              result.priorityExplanation(),
              result.reviewRequired(),
              result.fallbackReason(),
              summary.provider(),
              summary.fallbackReason());
    }
    if ("STUDENT".equals(CurrentUser.role())) {
      remember(new Draft(CurrentUser.id(), request.title(), request.description()), result);
    }
    return result;
  }

  private synchronized void remember(Draft key, AiDtos.TriageResult result) {
    Instant now = Instant.now();
    previews.values().removeIf(item -> !item.expires().isAfter(now));
    previews.putLast(key, new Preview(result, now.plus(LIFETIME)));
    if (previews.size() > 256) previews.pollFirstEntry();
  }

  synchronized AiDtos.TriageResult find(String title, String description) {
    var key = new Draft(CurrentUser.id(), title, description);
    var item = previews.get(key);
    if (item == null || !item.expires().isAfter(Instant.now())) return null;
    return item.result();
  }
}
