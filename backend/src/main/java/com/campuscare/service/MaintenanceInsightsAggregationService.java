package com.campuscare.service;

import com.campuscare.api.AiDtos;
import com.campuscare.domain.UserEntity;
import com.campuscare.repository.ComplaintRepository;
import com.campuscare.repository.SlaCycleRepository;
import com.campuscare.repository.UserRepository;
import com.campuscare.security.CurrentUser;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Performs bounded, aggregate-only maintenance-insights reads. */
@Service
@Transactional(readOnly = true)
public class MaintenanceInsightsAggregationService {
  private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");
  private static final int DEFAULT_WINDOW_DAYS = 30;
  private static final int MAX_WINDOW_DAYS = 365;
  private static final String STATIC_INSIGHT =
      "Review recurring issues by category and location to plan preventive maintenance.";

  private final ComplaintRepository complaints;
  private final UserRepository users;
  private final SlaCycleRepository slaCycles;
  private final Clock clock;
  private final Duration approachingWindow;

  public MaintenanceInsightsAggregationService(
      ComplaintRepository complaints,
      UserRepository users,
      SlaCycleRepository slaCycles,
      Clock clock,
      @Value("${campuscare.ai.maintenance-insights.approaching-deadline-window:24h}")
          Duration approachingWindow) {
    if (approachingWindow == null || approachingWindow.isNegative() || approachingWindow.isZero()) {
      throw new IllegalArgumentException(
          "The maintenance-insights SLA approaching window must be positive.");
    }
    this.complaints = complaints;
    this.users = users;
    this.slaCycles = slaCycles;
    this.clock = clock;
    this.approachingWindow = approachingWindow;
  }

  public AiDtos.MaintenanceInsightsResponse getInsights(String fromParam, String toParam) {
    // Authorize before resolving scope or issuing any complaint aggregation query.
    String role = CurrentUser.role();
    if (!role.equals("ADMIN") && !role.equals("STAFF")) {
      throw new AccessDeniedException("Admin or staff only");
    }

    Window window = resolveWindow(fromParam, toParam);
    String staffId = null;
    String departmentId = null;
    String scope;
    if (role.equals("STAFF")) {
      UserEntity staff =
          users
              .findById(CurrentUser.id())
              .orElseThrow(() -> new NoSuchElementException("User not found"));
      staffId = staff.getId();
      departmentId = staff.getDepartmentId();
      scope = "STAFF_ALLOWED_COMPLAINTS";
    } else {
      scope = "CAMPUS";
    }

    List<String> openStatuses = ComplaintLifecycle.OPEN_STATUSES;
    List<ComplaintRepository.StatusCount> snapshotGroups =
        complaints.maintenanceSnapshotStatusCounts(staffId, departmentId, openStatuses);
    List<ComplaintRepository.StatusCount> windowGroups =
        complaints.maintenanceWindowStatusCounts(
            staffId, departmentId, openStatuses, window.fromInclusive(), window.toExclusive());
    List<ComplaintRepository.DepartmentBacklogCount> backlogGroups =
        complaints.maintenanceOpenBacklogByDepartment(staffId, departmentId, openStatuses);
    List<ComplaintRepository.RecurringIssueCount> recurringGroups =
        complaints.maintenanceRecurringIssues(
            staffId, departmentId, openStatuses, window.fromInclusive(), window.toExclusive(), 3);
    Instant now = clock.instant();
    Instant approachUntil = now.plus(approachingWindow);
    SlaCycleRepository.CurrentSlaMetrics currentSla =
        slaCycles.currentMaintenanceSlaMetrics(
            staffId, departmentId, openStatuses, now, approachUntil);
    SlaCycleRepository.HistoricalBreachMetrics historicalBreaches =
        slaCycles.maintenanceHistoricalBreachMetrics(
            staffId, departmentId, openStatuses, window.fromInclusive(), window.toExclusive(), now);
    SlaCycleRepository.HistoricalResolutionMetrics historicalResolution =
        slaCycles.maintenanceHistoricalResolutionMetrics(
            staffId, departmentId, openStatuses, window.fromInclusive(), window.toExclusive());

    Map<String, Long> snapshotByStatus = statusMap(snapshotGroups);
    Map<String, Long> windowByStatus = statusMap(windowGroups);
    long total = snapshotGroups.stream().mapToLong(row -> value(row.getStatusCount())).sum();
    long open =
        openStatuses.stream().mapToLong(status -> snapshotByStatus.getOrDefault(status, 0L)).sum();
    List<AiDtos.DepartmentBacklog> backlog =
        backlogGroups.stream()
            .map(
                row ->
                    new AiDtos.DepartmentBacklog(
                        row.getDepartmentId(),
                        row.getDepartmentName(),
                        value(row.getOpenComplaintCount())))
            .toList();
    Double averageResolutionMicros = historicalResolution.getAverageResolutionMicros();
    AiDtos.MaintenanceSlaMetrics slaMetrics =
        new AiDtos.MaintenanceSlaMetrics(
            value(currentSla.getCurrentlyTracked()),
            value(currentSla.getApproachingAcknowledgement()),
            value(currentSla.getApproachingResolution()),
            value(currentSla.getBreachedAcknowledgement()),
            value(currentSla.getBreachedResolution()),
            value(currentSla.getCurrentlyOverdue()),
            value(historicalBreaches.getAcknowledgementBreaches()),
            value(historicalBreaches.getResolutionBreaches()),
            value(historicalResolution.getResolvedWithinSla()),
            value(historicalResolution.getResolvedOutsideSla()),
            averageResolutionMicros == null ? null : averageResolutionMicros / 3_600_000_000.0,
            approachingWindow.toSeconds(),
            "COMPLAINTS (currentlyTracked is SLA_CYCLES)",
            "SLA_CYCLES",
            window.from(),
            window.to(),
            true,
            new AiDtos.MaintenanceSlaDataQuality(
                slaCycles.countOpenComplaintsWithoutCurrentSlaCycle(
                    staffId, departmentId, openStatuses),
                slaCycles.countCompletedComplaintsWithoutSlaCycleInWindow(
                    staffId,
                    departmentId,
                    openStatuses,
                    List.of("RESOLVED", "VERIFIED"),
                    window.fromInclusive(),
                    window.toExclusive()),
                averageResolutionMicros != null,
                "SLA_DEADLINE_DATE; the schema does not store a breach-recorded timestamp."));
    AiDtos.MaintenanceTrendMetrics trendMetrics =
        new AiDtos.MaintenanceTrendMetrics(
            window.from(),
            window.to(),
            ZONE.getId(),
            "DISTINCT_COMPLAINTS",
            "NOT_INCLUDED",
            "monthlyCreated counts distinct complaints by ComplaintEntity.createdAt in the returned"
                + " window.",
            "monthlyResolved counts distinct complaints by ComplaintEntity.resolvedAt in the"
                + " returned window; it is independent of createdAt.",
            monthBuckets(window, staffId, departmentId, openStatuses, false),
            monthBuckets(window, staffId, departmentId, openStatuses, true),
            "ComplaintEntity.resolvedAt represents only the current resolution and is cleared on"
                + " reopen; prior resolution events are not available in this trend.");
    List<AiDtos.RecurringIssueGroup> recurringIssues =
        recurringGroups.stream()
            .map(
                row ->
                    new AiDtos.RecurringIssueGroup(
                        row.getCategoryName(),
                        row.getDepartmentName(),
                        row.getGroupingLevel(),
                        row.getBuildingName(),
                        row.getLocationName(),
                        value(row.getComplaintCount()),
                        row.getFirstCreatedAt(),
                        row.getLastCreatedAt(),
                        "Observed recurring pattern; repeated reports do not establish a cause."))
            .toList();
    AiDtos.RecurringIssuesMetrics recurrenceMetrics =
        new AiDtos.RecurringIssuesMetrics(
            window.from(),
            window.to(),
            ZONE.getId(),
            "DISTINCT_COMPLAINTS",
            3,
            "Exact active category plus the same active location; use the same active building only"
                + " when locationId is missing or blank. Categories sharing a department are not"
                + " merged.",
            "Observed recurrence only; no root cause is inferred.",
            recurringIssues,
            "Groups require at least three distinct complaints. Unknown/inactive locations,"
                + " inactive master data, and category/department mismatches are excluded.");

    return new AiDtos.MaintenanceInsightsResponse(
        total,
        open,
        STATIC_INSIGHT,
        scope,
        new AiDtos.MaintenanceInsightsWindow(window.from(), window.to(), ZONE.getId(), true),
        new AiDtos.MaintenanceInsightsMetrics(
            windowByStatus, backlog, slaMetrics, trendMetrics, recurrenceMetrics),
        Map.of(
            "level", "STATUS_COUNTS_AND_CURRENT_BACKLOG",
            "statusCountDefinition",
                "Complaints created in the returned window, grouped by current status.",
            "backlogDefinition",
                "Current open complaints in the authorized scope; not filtered by window.",
            "advancedAnalyticsDeferred", true),
        new AiDtos.MaintenanceInsightsAi(
            "NOT_USED",
            "",
            List.of(),
            List.of(),
            List.of(),
            "AI_EXPLANATIONS_DEFERRED_TO_ORCHESTRATOR"));
  }

  private List<AiDtos.MonthlyComplaintCount> monthBuckets(
      Window window,
      String staffId,
      String departmentId,
      List<String> openStatuses,
      boolean resolved) {
    List<AiDtos.MonthlyComplaintCount> result = new ArrayList<>();
    YearMonth month = YearMonth.from(window.from());
    YearMonth finalMonth = YearMonth.from(window.to());
    while (!month.isAfter(finalMonth)) {
      Instant monthFrom = month.atDay(1).atStartOfDay(ZONE).toInstant();
      Instant monthTo = month.plusMonths(1).atDay(1).atStartOfDay(ZONE).toInstant();
      Instant sliceFrom =
          monthFrom.isAfter(window.fromInclusive()) ? monthFrom : window.fromInclusive();
      Instant sliceTo = monthTo.isBefore(window.toExclusive()) ? monthTo : window.toExclusive();
      long count =
          resolved
              ? complaints.maintenanceResolvedCountForPeriod(
                  staffId, departmentId, openStatuses, sliceFrom, sliceTo)
              : complaints.maintenanceCreatedCountForPeriod(
                  staffId, departmentId, openStatuses, sliceFrom, sliceTo);
      result.add(new AiDtos.MonthlyComplaintCount(month.toString(), count));
      month = month.plusMonths(1);
    }
    return List.copyOf(result);
  }

  private Map<String, Long> statusMap(List<ComplaintRepository.StatusCount> groups) {
    Map<String, Long> counts = new LinkedHashMap<>();
    for (String status : ComplaintLifecycle.ALL_STATUSES) counts.put(status, 0L);
    for (ComplaintRepository.StatusCount group : groups) {
      if (counts.containsKey(group.getStatus()))
        counts.put(group.getStatus(), value(group.getStatusCount()));
    }
    return counts;
  }

  private Window resolveWindow(String fromParam, String toParam) {
    LocalDate today = LocalDate.ofInstant(clock.instant(), ZONE);
    LocalDate from;
    LocalDate to;
    if (fromParam == null && toParam == null) {
      to = today;
      from = to.minusDays(DEFAULT_WINDOW_DAYS - 1L);
    } else if (fromParam != null && toParam == null) {
      from = parseDate(fromParam, "from");
      to = today;
    } else if (fromParam == null) {
      to = parseDate(toParam, "to");
      from = to.minusDays(DEFAULT_WINDOW_DAYS - 1L);
    } else {
      from = parseDate(fromParam, "from");
      to = parseDate(toParam, "to");
    }

    if (from.isAfter(to))
      throw new IllegalArgumentException("The from date must be on or before the to date.");
    long daysInclusive = ChronoUnit.DAYS.between(from, to) + 1;
    if (daysInclusive > MAX_WINDOW_DAYS) {
      throw new IllegalArgumentException("The date window must not exceed 365 days.");
    }

    Instant fromInclusive = from.atStartOfDay(ZONE).toInstant();
    Instant toExclusive = to.plusDays(1).atStartOfDay(ZONE).toInstant();
    return new Window(from, to, fromInclusive, toExclusive);
  }

  private LocalDate parseDate(String raw, String parameter) {
    try {
      return LocalDate.parse(raw, DateTimeFormatter.ISO_LOCAL_DATE);
    } catch (DateTimeParseException | NullPointerException ex) {
      throw new IllegalArgumentException(
          "The " + parameter + " parameter must use ISO format yyyy-MM-dd.");
    }
  }

  private long value(Long count) {
    return count == null ? 0L : count;
  }

  private record Window(LocalDate from, LocalDate to, Instant fromInclusive, Instant toExclusive) {}
}
