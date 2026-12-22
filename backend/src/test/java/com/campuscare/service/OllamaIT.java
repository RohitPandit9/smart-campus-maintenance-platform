package com.campuscare.service;

import static org.junit.jupiter.api.Assertions.*;

import com.campuscare.api.AiDtos;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/** Explicit live smoke test. Only synthetic data is sent to local Ollama. */
@SpringBootTest(
    properties = {
      "campuscare.ai.enabled=true",
      "spring.ai.model.chat=ollama",
      "spring.ai.model.embedding=ollama",
      "spring.ai.model.decision=ollama"
    })
@ActiveProfiles("test")
class OllamaIT {
  @Autowired AiTriageService triage;
  @Autowired ComplaintSummarizationService summaries;
  @Autowired MaintenanceInsightsExplanationService explanations;
  @Autowired EmbeddingModel embeddings;
  @Autowired ComplaintPreviewService previews;

  @Test
  void labLightPreview() {
    try (var current = org.mockito.Mockito.mockStatic(com.campuscare.security.CurrentUser.class)) {
      current.when(com.campuscare.security.CurrentUser::role).thenReturn("STUDENT");
      current.when(com.campuscare.security.CurrentUser::id).thenReturn("synthetic-student");
      var result =
          previews.analyze(
              new AiDtos.AnalyzeRequest(
                  "Tube Light Not Working in Lab",
                  "One tube light in the lab has stopped working. Please replace the faulty tube"
                      + " light."));
      System.out.println("Live lab " + result);
      assertEquals("Electrical", result.suggestedCategory());
      assertEquals("Electrical Maintenance", result.suggestedDepartment());
      assertEquals("MEDIUM", result.suggestedPriority());
      assertEquals("OLLAMA_CHAT_MODEL", result.summaryProvider());
      assertTrue(result.summary().toLowerCase(java.util.Locale.ROOT).contains("light"));
    }
  }

  @Test
  void classroomLightFailure() {
    var result =
        triage.analyze(
            "Tube Light Not Working in Classroom",
            "The tube light in our classroom has stopped working completely. The room becomes dark"
                + " during lectures, making it difficult for students to read textbooks and take"
                + " notes. Please repair or replace the faulty tube light.");
    System.out.println("Live light " + result);
    assertEquals("Electrical", result.suggestedCategory());
    assertEquals("MEDIUM", result.suggestedPriority());
    assertEquals("Electrical Maintenance", result.suggestedDepartment());
  }

  @Test
  void evaluateLocalModels() {
    var vectors =
        embeddings.embed(
            List.of(
                "Water leaking from the sink tap in lab A",
                "Lab A washbasin faucet keeps dripping",
                "Toilet blocked in lab A",
                "Lab A sink tap is leaking water",
                "Fan stopped working in room 12",
                "Room 12 ceiling fan will not turn on",
                "Light bulb flickering in room 12",
                "Projector screen cracked in lecture hall",
                "Lecture hall projector screen has a crack",
                "Lecture hall projector has no sound"));
    assertEquals(10, vectors.size());
    for (var vector : vectors) assertEquals(768, vector.length);
    for (int[] pair : new int[][] {{0, 1}, {0, 2}, {0, 3}, {4, 5}, {4, 6}, {7, 8}, {7, 9}}) {
      var a = vectors.get(pair[0]);
      var b = vectors.get(pair[1]);
      double dot = 0, aa = 0, bb = 0;
      for (int i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        aa += a[i] * a[i];
        bb += b[i] * b[i];
      }
      double score = dot / Math.sqrt(aa * bb);
      System.out.printf("Live cosine %d/%d %.6f%n", pair[0], pair[1], score);
      assertTrue(Double.isFinite(score));
      boolean sameIssue = List.of(1, 3, 5, 8).contains(pair[1]);
      assertEquals(sameIssue, score >= .778, "Demo threshold changed on synthetic pair " + pair[1]);
      assertEquals(pair[1] == 3 || pair[1] == 8, score >= .90);
    }
    var leak = triage.analyze("Leaking sink", "Water leaks from a broken tap in one washroom.");
    System.out.println("Live leak " + leak);
    var risk =
        triage.analyze(
            "Sparking socket",
            "Exposed live wires are sparking and pose an immediate electric shock risk.");
    System.out.println("Live risk " + risk);
    var summary =
        summaries.summarize(
            new AiDtos.SummaryInput(
                "Broken fan", "The ceiling fan in one classroom stopped working.", "Room 12"));

    System.out.println("Live summary " + summary);
    assertFalse(
        summary.summary().toLowerCase(java.util.Locale.ROOT).matches(".*(lighting|comfort).*"),
        "The fan report did not mention lighting or comfort");

    assertAll(
        () -> assertEquals("OLLAMA_DECISION_MODEL", leak.provider()),
        () -> assertEquals("OLLAMA_DECISION_MODEL", risk.provider()),
        () -> assertEquals("Plumbing", leak.suggestedCategory()),
        () -> assertEquals("Plumbing & Water", leak.suggestedDepartment()),
        () -> assertEquals("Electrical", risk.suggestedCategory()),
        () -> assertEquals("CRITICAL", risk.suggestedPriority()),
        () -> assertEquals("Electrical Maintenance", risk.suggestedDepartment()),
        () -> assertEquals("OLLAMA_CHAT_MODEL", summary.provider()));
  }

  @Test
  void explainAuthorizedFacts() {
    var explanation = explanations.explain(MaintenanceInsightsExplanationServiceTest.facts());
    System.out.println("Live insight " + explanation.source() + " " + explanation.fallbackReason());
    assertFalse(explanation.summary().isBlank());
    assertEquals("AI", explanation.source(), explanation.fallbackReason());
  }
}
