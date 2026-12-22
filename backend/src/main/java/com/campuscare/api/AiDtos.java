package com.campuscare.api;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class AiDtos {
  private AiDtos() {}

  public record AnalyzeRequest(
      @NotBlank @Size(max = 180) String title, @NotBlank @Size(max = 1200) String description) {}

  public record TriageResult(
      String suggestedCategory,
      String suggestedPriority,
      String suggestedDepartment,
      String summary,
      Double confidence,
      String provider,
      String model,
      String categoryExplanation,
      String priorityExplanation,
      boolean reviewRequired,
      String fallbackReason,
      String summaryProvider,
      String summaryFallbackReason) {
    public TriageResult(
        String suggestedCategory,
        String suggestedPriority,
        String suggestedDepartment,
        String summary,
        Double confidence,
        String provider,
        String model,
        String categoryExplanation,
        String priorityExplanation,
        boolean reviewRequired,
        String fallbackReason) {
      this(
          suggestedCategory,
          suggestedPriority,
          suggestedDepartment,
          summary,
          confidence,
          provider,
          model,
          categoryExplanation,
          priorityExplanation,
          reviewRequired,
          fallbackReason,
          "NOT_REQUESTED",
          "");
    }
  }

  public record ModelTriage(
      String suggestedCategory,
      String suggestedPriority,
      String suggestedDepartment,
      String summary,
      Double confidence) {}

  public record DuplicateRequest(
      @NotBlank @Size(max = 180) String title,
      @NotBlank @Size(max = 1200) String description,
      @Size(max = 36) String categoryId,
      @Size(max = 36) String buildingId,
      @Size(max = 36) String locationId) {}

  public record SummarizeRequest(@NotBlank @Size(max = 30) String complaintId) {}

  /** Minimal fields needed for a summary, copied only after complaint access has been checked. */
  public record SummaryInput(String title, String description, String location) {}

  public record SummaryResult(
      String summary, String provider, String source, String fallbackReason) {}

  /** Stable, aggregate-only response for the read-only maintenance-insights endpoint. */
  public record MaintenanceInsightsResponse(
      long totalComplaints,
      long openComplaints,
      String insight,
      String scope,
      MaintenanceInsightsWindow window,
      MaintenanceInsightsMetrics metrics,
      Map<String, Object> dataQuality,
      MaintenanceInsightsAi ai) {}

  public record MaintenanceInsightsWindow(
      LocalDate from, LocalDate to, String timezone, boolean endDateInclusive) {}

  public record MaintenanceInsightsMetrics(
      Map<String, Long> byStatus,
      List<DepartmentBacklog> backlogByDepartment,
      MaintenanceSlaMetrics sla,
      MaintenanceTrendMetrics trends,
      RecurringIssuesMetrics recurringIssues) {}

  public record MaintenanceTrendMetrics(
      LocalDate windowFrom,
      LocalDate windowTo,
      String timezone,
      String metricUnit,
      String currentSnapshotIncluded,
      String createdEventTime,
      String resolvedEventTime,
      List<MonthlyComplaintCount> monthlyCreated,
      List<MonthlyComplaintCount> monthlyResolved,
      String dataQualityLimitations) {}

  public record MonthlyComplaintCount(String month, long distinctComplaints) {}

  public record RecurringIssuesMetrics(
      LocalDate windowFrom,
      LocalDate windowTo,
      String timezone,
      String metricUnit,
      int minimumDistinctComplaints,
      String groupingDefinition,
      String interpretation,
      List<RecurringIssueGroup> groups,
      String dataQualityLimitations) {}

  public record RecurringIssueGroup(
      String category,
      String department,
      String groupingLevel,
      String building,
      String location,
      long distinctComplaints,
      java.time.Instant firstCreatedAt,
      java.time.Instant lastCreatedAt,
      String label) {}

  public record DepartmentBacklog(String departmentId, String department, long openComplaints) {}

  /**
   * Current fields are complaint-level except currentlyTracked; historical fields count SLA cycles.
   */
  public record MaintenanceSlaMetrics(
      long currentlyTracked,
      long approachingAcknowledgement,
      long approachingResolution,
      long breachedAcknowledgement,
      long breachedResolution,
      long currentlyOverdue,
      long acknowledgementBreaches,
      long resolutionBreaches,
      long resolvedWithinSla,
      long resolvedOutsideSla,
      Double averageResolutionTimeHours,
      long approachingThresholdSeconds,
      String currentMetricUnit,
      String historicalMetricUnit,
      LocalDate historicalWindowFrom,
      LocalDate historicalWindowTo,
      boolean historicalWindowEndDateInclusive,
      MaintenanceSlaDataQuality dataQuality) {}

  public record MaintenanceSlaDataQuality(
      long openComplaintsWithoutCurrentCycle,
      long completedComplaintsWithoutSlaCycleInWindow,
      boolean averageResolutionTimeAvailable,
      String historicalBreachWindowBasis) {}

  public record MaintenanceInsightsAi(
      String source,
      String summary,
      List<MaintenanceAiObservation> observations,
      List<MaintenanceAiRecommendation> recommendations,
      List<String> limitations,
      String fallbackReason) {}

  public record MaintenanceAiObservation(String statement, String supportingMetric) {}

  public record MaintenanceAiRecommendation(
      String title, String reason, String suggestedAction, String supportingMetric) {}

  /** Allowlisted aggregate-only payload passed to the maintenance-insights language model. */
  public record MaintenanceInsightsAiInput(
      String scope,
      MaintenanceInsightsAiWindow window,
      long totalComplaints,
      long openComplaints,
      Map<String, Long> byStatus,
      List<MaintenanceInsightsAiBacklog> backlogByDepartment,
      List<MaintenanceInsightsAiMonth> monthlyCreated,
      List<MaintenanceInsightsAiMonth> monthlyResolved,
      List<MaintenanceInsightsAiRecurringGroup> recurringIssues,
      MaintenanceInsightsAiSla sla,
      List<String> dataQualityLimitations) {}

  public record MaintenanceInsightsAiWindow(
      String from, String to, String timezone, boolean endDateInclusive) {}

  public record MaintenanceInsightsAiBacklog(
      String evidenceKey, String department, long openComplaints) {}

  public record MaintenanceInsightsAiMonth(
      String evidenceKey, String month, long distinctComplaints) {}

  public record MaintenanceInsightsAiRecurringGroup(
      String evidenceKey,
      String category,
      String department,
      String groupingLevel,
      String building,
      String location,
      long distinctComplaints) {}

  public record MaintenanceInsightsAiSla(
      long currentlyTracked,
      long approachingAcknowledgement,
      long approachingResolution,
      long breachedAcknowledgement,
      long breachedResolution,
      long currentlyOverdue,
      long acknowledgementBreaches,
      long resolutionBreaches,
      long resolvedWithinSla,
      long resolvedOutsideSla,
      Double averageResolutionTimeHours,
      long approachingThresholdSeconds,
      long openComplaintsWithoutCurrentCycle,
      long completedComplaintsWithoutSlaCycleInWindow,
      String historicalBreachWindowBasis) {}

  /** Structured model output; all fields are validated before this type is exposed by the API. */
  public record MaintenanceInsightsAiDraft(
      String summary,
      List<MaintenanceAiObservation> observations,
      List<MaintenanceAiRecommendation> recommendations,
      List<String> limitations) {}
}
