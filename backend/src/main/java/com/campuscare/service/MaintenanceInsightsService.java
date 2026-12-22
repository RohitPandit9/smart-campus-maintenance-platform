package com.campuscare.service;

import com.campuscare.api.AiDtos;
import org.springframework.stereotype.Service;

/**
 * Orchestrates scoped analytics and the optional explanation after the analytics transaction has
 * ended.
 */
@Service
public class MaintenanceInsightsService {
  private final MaintenanceInsightsAggregationService aggregation;
  private final MaintenanceInsightsExplanationService explanations;

  public MaintenanceInsightsService(
      MaintenanceInsightsAggregationService aggregation,
      MaintenanceInsightsExplanationService explanations) {
    this.aggregation = aggregation;
    this.explanations = explanations;
  }

  public AiDtos.MaintenanceInsightsResponse getInsights(String from, String to) {
    // The proxied aggregation bean completes its read-only transaction before this returns.
    AiDtos.MaintenanceInsightsResponse facts = aggregation.getInsights(from, to);
    AiDtos.MaintenanceInsightsAi ai = explanations.explain(facts);
    return new AiDtos.MaintenanceInsightsResponse(
        facts.totalComplaints(),
        facts.openComplaints(),
        facts.insight(),
        facts.scope(),
        facts.window(),
        facts.metrics(),
        facts.dataQuality(),
        ai);
  }
}
