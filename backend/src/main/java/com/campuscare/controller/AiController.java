package com.campuscare.controller;

import com.campuscare.api.AiDtos;
import com.campuscare.api.ApiEnvelope;
import com.campuscare.service.ComplaintPreviewService;
import com.campuscare.service.ComplaintService;
import com.campuscare.service.ComplaintSummarizationService;
import com.campuscare.service.DuplicateDetectionService;
import com.campuscare.service.MaintenanceInsightsService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
public class AiController {
  private final ComplaintPreviewService ai;
  private final ComplaintService complaintAccess;
  private final ComplaintSummarizationService summarizer;
  private final DuplicateDetectionService duplicateDetector;
  private final MaintenanceInsightsService maintenanceInsights;

  public AiController(
      ComplaintPreviewService ai,
      ComplaintService complaintAccess,
      ComplaintSummarizationService summarizer,
      DuplicateDetectionService duplicateDetector,
      MaintenanceInsightsService maintenanceInsights) {
    this.ai = ai;
    this.complaintAccess = complaintAccess;
    this.summarizer = summarizer;
    this.duplicateDetector = duplicateDetector;
    this.maintenanceInsights = maintenanceInsights;
  }

  @PostMapping("/analyze-complaint")
  ApiEnvelope<?> analyze(@Valid @RequestBody AiDtos.AnalyzeRequest request) {
    return ApiEnvelope.ok(ai.analyze(request));
  }

  @PostMapping("/detect-duplicates")
  ApiEnvelope<?> duplicates(@Valid @RequestBody AiDtos.DuplicateRequest request) {
    return ApiEnvelope.ok(duplicateDetector.detect(request));
  }

  @PostMapping("/summarize")
  ApiEnvelope<?> summarize(@Valid @RequestBody AiDtos.SummarizeRequest request) {
    var input = complaintAccess.summaryInput(request.complaintId());
    return ApiEnvelope.ok(summarizer.summarize(input));
  }

  @PostMapping("/maintenance-insights")
  ApiEnvelope<AiDtos.MaintenanceInsightsResponse> insights(
      @RequestParam(required = false) String from, @RequestParam(required = false) String to) {
    return ApiEnvelope.ok(maintenanceInsights.getInsights(from, to));
  }
}
