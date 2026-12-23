package com.campuscare.controller;

import com.campuscare.api.ApiEnvelope;
import com.campuscare.api.Views;
import com.campuscare.domain.*;
import com.campuscare.repository.*;
import com.campuscare.security.CurrentUser;
import com.campuscare.service.ComplaintService;
import jakarta.persistence.criteria.Predicate;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class DashboardController {
  private static final List<String> STATUSES =
      List.of(
          "SUBMITTED",
          "ASSIGNED",
          "IN_PROGRESS",
          "RESOLVED",
          "VERIFIED",
          "REOPENED",
          "REJECTED",
          "WITHDRAWN");
  private static final List<String> PRIORITIES = List.of("LOW", "MEDIUM", "HIGH", "CRITICAL");
  private static final List<String> OPEN =
      List.of("SUBMITTED", "ASSIGNED", "IN_PROGRESS", "REOPENED");
  private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

  private final ComplaintRepository complaints;
  private final ComplaintHistoryRepository history;
  private final AssignmentHistoryRepository assignments;
  private final UserRepository users;
  private final DepartmentRepository departments;
  private final CategoryRepository categories;
  private final SlaRuleRepository slaRules;
  private final ComplaintService complaintService;

  public DashboardController(
      ComplaintRepository complaints,
      ComplaintHistoryRepository history,
      AssignmentHistoryRepository assignments,
      UserRepository users,
      DepartmentRepository departments,
      CategoryRepository categories,
      SlaRuleRepository slaRules,
      ComplaintService complaintService) {
    this.complaints = complaints;
    this.history = history;
    this.assignments = assignments;
    this.users = users;
    this.departments = departments;
    this.categories = categories;
    this.slaRules = slaRules;
    this.complaintService = complaintService;
  }

  @GetMapping("/dashboard/student")
  public ApiEnvelope<?> student() {
    requireRole("STUDENT");
    List<ComplaintEntity> mine = complaints.findByReportedByOrderByCreatedAtDesc(CurrentUser.id());
    Map<String, Object> counts =
        map(
            "total", mine.size(),
            "pending", count(mine, "SUBMITTED", "ASSIGNED", "REOPENED"),
            "inProgress", count(mine, "IN_PROGRESS"),
            "resolved", count(mine, "RESOLVED", "VERIFIED"));
    return ApiEnvelope.ok(
        map(
            "counts",
            counts,
            "recent",
            complaintService.views(mine.stream().limit(5).toList()),
            "activity",
            activity(mine, 30)));
  }

  @GetMapping("/dashboard/staff")
  public ApiEnvelope<?> staff() {
    requireRole("STAFF");
    UserEntity staff = currentUser();
    List<ComplaintEntity> assigned =
        complaints.findByAssignedToOrderByCreatedAtDesc(staff.getId()).stream()
            .filter(c -> !"WITHDRAWN".equals(c.getStatus()))
            .toList();
    List<ComplaintEntity> unassigned =
        complaints.findByDepartmentIdAndAssignedToIsNullAndStatusInOrderByCreatedAtDesc(
            staff.getDepartmentId(), OPEN);
    Map<String, Object> counts =
        map(
            "assigned", assigned.size(),
            "inProgress", count(assigned, "IN_PROGRESS"),
            "pending", count(assigned, "ASSIGNED"),
            "resolved", count(assigned, "RESOLVED", "VERIFIED"),
            "unassigned", unassigned.size());
    List<Map<String, Object>> priorityDistribution =
        PRIORITIES.reversed().stream()
            .map(priority -> map("priority", priority, "count", countPriority(assigned, priority)))
            .toList();
    return ApiEnvelope.ok(
        map(
            "counts",
            counts,
            "assigned",
            complaintService.views(assigned),
            "unassigned",
            complaintService.views(unassigned),
            "slaRules",
            slaRules.findAll().stream()
                .map(rule -> map(
                    "priority", rule.getPriority(),
                    "acknowledgeHours", rule.getAcknowledgeHours(),
                    "resolveHours", rule.getResolveHours()))
                .toList(),
            "priorityDistribution",
            priorityDistribution));
  }

  @GetMapping("/dashboard/admin")
  public ApiEnvelope<?> admin(@RequestParam Map<String, String> filters) {
    requireRole("ADMIN");
    return ApiEnvelope.ok(report(filters));
  }

  @GetMapping("/admin/analytics")
  public ApiEnvelope<?> analytics(@RequestParam Map<String, String> filters) {
    requireRole("ADMIN");
    return ApiEnvelope.ok(report(filters));
  }

  private Map<String, Object> report(Map<String, String> filters) {
    List<ComplaintEntity> filtered =
        complaints.findAll(buildFilterSpec(filters), Sort.by(Sort.Order.desc("createdAt")));
    List<SlaRuleEntity> rules = slaRules.findAll();
    List<CategoryEntity> allCategories = categories.findAll();
    List<DepartmentEntity> allDepartments = departments.findAll();
    Map<String, String> departmentNames =
        allDepartments.stream()
            .collect(
                Collectors.toMap(DepartmentEntity::getId, DepartmentEntity::getName, (a, b) -> a));
    Instant now = Instant.now();

    List<String> complaintNumbers =
        filtered.stream().map(ComplaintEntity::getComplaintNumber).toList();
    Map<String, Instant> latestReopenedByComplaint = new HashMap<>();
    Map<String, List<Instant>> assignmentTimesByComplaint = new HashMap<>();
    for (List<String> chunk : partition(complaintNumbers, 500)) {
      for (ComplaintHistoryEntity h :
          history.findByComplaintIdInAndStatusOrderByChangedAtAsc(chunk, "REOPENED")) {
        latestReopenedByComplaint.merge(
            h.getComplaintId(), h.getChangedAt(), (a, b) -> a.isAfter(b) ? a : b);
      }
      for (AssignmentHistoryEntity a : assignments.findByComplaintIdInOrderByAssignedAtAsc(chunk)) {
        assignmentTimesByComplaint
            .computeIfAbsent(a.getComplaintId(), k -> new ArrayList<>())
            .add(a.getAssignedAt());
      }
    }

    Map<String, SlaAssessment> assessments = new HashMap<>(filtered.size() * 2);
    for (ComplaintEntity c : filtered) {
      assessments.put(
          c.getComplaintNumber(),
          assess(
              c,
              rules,
              now,
              latestReopenedByComplaint.get(c.getComplaintNumber()),
              assignmentTimesByComplaint.getOrDefault(c.getComplaintNumber(), List.of())));
    }

    long total = filtered.size();
    long completed =
        filtered.stream()
            .filter(c -> List.of("RESOLVED", "VERIFIED").contains(c.getStatus()))
            .count();
    List<SlaAssessment> eligible =
        filtered.stream()
            .map(c -> assessments.get(c.getComplaintNumber()))
            .filter(a -> a.compliant() != null)
            .toList();
    long compliant = eligible.stream().filter(SlaAssessment::compliant).count();
    List<Double> resolutionHours =
        filtered.stream()
            .map(c -> assessments.get(c.getComplaintNumber()))
            .filter(a -> a.resolutionTimeMs() != null)
            .map(a -> a.resolutionTimeMs() / 3_600_000.0)
            .toList();
    Double averageResolution = average(resolutionHours);
    long overdue =
        filtered.stream()
            .filter(
                c ->
                    OPEN.contains(c.getStatus())
                        && assessments.get(c.getComplaintNumber()).overdue())
            .count();

    Map<String, Object> counts =
        map(
            "total", total,
            "submitted", count(filtered, "SUBMITTED"),
            "assigned", count(filtered, "ASSIGNED"),
            "inProgress", count(filtered, "IN_PROGRESS"),
            "resolved", count(filtered, "RESOLVED"),
            "verified", count(filtered, "VERIFIED"),
            "reopened", count(filtered, "REOPENED"),
            "overdue", overdue,
            "open", filtered.stream().filter(c -> OPEN.contains(c.getStatus())).count(),
            "unassigned",
                filtered.stream()
                    .filter(c -> c.getAssignedTo() == null && OPEN.contains(c.getStatus()))
                    .count());
    Map<String, Object> metrics =
        map(
            "averageResolutionHours",
            averageResolution,
            "slaComplianceRate",
            eligible.isEmpty() ? null : (compliant * 100.0 / eligible.size()),
            "slaEligible",
            eligible.size(),
            "slaIncomplete",
            completed - eligible.size());

    List<Map<String, Object>> byStatus =
        STATUSES.stream()
            .map(s -> map("name", s, "label", label(s), "count", count(filtered, s)))
            .toList();
    List<Map<String, Object>> byPriority =
        PRIORITIES.stream()
            .map(
                priority -> {
                  List<ComplaintEntity> group =
                      filtered.stream().filter(c -> priority.equals(c.getPriority())).toList();
                  List<ComplaintEntity> done =
                      group.stream()
                          .filter(c -> List.of("RESOLVED", "VERIFIED").contains(c.getStatus()))
                          .toList();
                  List<SlaAssessment> groupEligible =
                      done.stream()
                          .map(c -> assessments.get(c.getComplaintNumber()))
                          .filter(a -> a.compliant() != null)
                          .toList();
                  long within = groupEligible.stream().filter(SlaAssessment::compliant).count();
                  SlaRuleEntity rule = rule(rules, priority);
                  return map(
                      "name",
                      priority,
                      "label",
                      label(priority),
                      "count",
                      group.size(),
                      "total",
                      group.size(),
                      "resolved",
                      done.size(),
                      "eligible",
                      groupEligible.size(),
                      "withinSla",
                      within,
                      "compliance",
                      groupEligible.isEmpty() ? null : within * 100.0 / groupEligible.size(),
                      "acknowledgeHours",
                      rule.getAcknowledgeHours(),
                      "resolveHours",
                      rule.getResolveHours());
                })
            .toList();
    Map<String, Long> categoryCounts =
        filtered.stream()
            .collect(Collectors.groupingBy(ComplaintEntity::getCategoryId, Collectors.counting()));
    List<Map<String, Object>> byCategory =
        allCategories.stream()
            .map(
                category ->
                    map(
                        "name",
                        category.getName(),
                        "categoryId",
                        category.getId(),
                        "count",
                        categoryCounts.getOrDefault(category.getId(), 0L)))
            .toList();

    Map<String, List<ComplaintEntity>> byDeptGroups =
        filtered.stream().collect(Collectors.groupingBy(ComplaintEntity::getDepartmentId));
    List<Map<String, Object>> byDepartment =
        allDepartments.stream()
            .map(
                department ->
                    map(
                        "name",
                        department.getName(),
                        "departmentId",
                        department.getId(),
                        "count",
                        (long) byDeptGroups.getOrDefault(department.getId(), List.of()).size()))
            .toList();

    List<Map<String, Object>> departmentPerformance =
        allDepartments.stream()
            .map(
                department -> {
                  List<ComplaintEntity> group =
                      byDeptGroups.getOrDefault(department.getId(), List.of());
                  List<ComplaintEntity> done =
                      group.stream()
                          .filter(c -> List.of("RESOLVED", "VERIFIED").contains(c.getStatus()))
                          .toList();
                  List<SlaAssessment> groupEligible =
                      done.stream()
                          .map(c -> assessments.get(c.getComplaintNumber()))
                          .filter(a -> a.compliant() != null)
                          .toList();
                  long groupCompliant =
                      groupEligible.stream().filter(SlaAssessment::compliant).count();
                  Double avg =
                      average(
                          done.stream()
                              .map(c -> assessments.get(c.getComplaintNumber()))
                              .filter(a -> a.resolutionTimeMs() != null)
                              .map(a -> a.resolutionTimeMs() / 3_600_000.0)
                              .toList());
                  return map(
                      "departmentId",
                      department.getId(),
                      "department",
                      department.getName(),
                      "total",
                      group.size(),
                      "pending",
                      group.stream().filter(c -> OPEN.contains(c.getStatus())).count(),
                      "resolved",
                      done.size(),
                      "averageResolutionHours",
                      avg,
                      "slaComplianceRate",
                      groupEligible.isEmpty()
                          ? null
                          : groupCompliant * 100.0 / groupEligible.size(),
                      "slaEligible",
                      groupEligible.size(),
                      "slaIncomplete",
                      done.size() - groupEligible.size(),
                      "overdue",
                      group.stream()
                          .filter(
                              c ->
                                  OPEN.contains(c.getStatus())
                                      && assessments.get(c.getComplaintNumber()).overdue())
                          .count());
                })
            .toList();

    List<Map<String, Object>> monthlyTrend = monthlyTrend(filtered, assessments, filters, now);

    int safePage = Math.max(0, parseIntParam(filters.get("page"), 0));
    int safeSize = Math.max(1, Math.min(parseIntParam(filters.get("size"), 100), 500));
    int fromIndex = (int) Math.min((long) safePage * safeSize, total);
    int toIndex = (int) Math.min((long) fromIndex + safeSize, total);
    List<ComplaintEntity> pagedEntities = filtered.subList(fromIndex, toIndex);
    List<Views.ComplaintView> pagedViews = complaintService.views(pagedEntities);
    List<Map<String, Object>> slaRecords = new ArrayList<>(pagedEntities.size());
    for (int i = 0; i < pagedEntities.size(); i++) {
      ComplaintEntity c = pagedEntities.get(i);
      slaRecords.add(
          map(
              "complaint", pagedViews.get(i),
              "department", departmentNames.getOrDefault(c.getDepartmentId(), "Unassigned"),
              "assessment", assessments.get(c.getComplaintNumber()).toMap()));
    }
    int totalPages = total == 0 ? 0 : (int) ((total + safeSize - 1) / safeSize);

    List<Views.ComplaintView> recent =
        complaintService.views(
            filtered.stream()
                .sorted(Comparator.comparing(ComplaintEntity::getUpdatedAt).reversed())
                .limit(8)
                .toList());
    List<Map<String, Object>> activity = activity(filtered, 40, !hasAnyComplaintFilter(filters));
    return map(
        "complaints",
        pagedViews,
        "slaPagination",
        map("page", safePage, "size", safeSize, "totalElements", total, "totalPages", totalPages),
        "counts",
        counts,
        "metrics",
        metrics,
        "byStatus",
        byStatus,
        "byPriority",
        byPriority,
        "byCategory",
        byCategory,
        "byDepartment",
        byDepartment,
        "monthlyTrend",
        monthlyTrend,
        "trend",
        monthlyTrend,
        "trendTruncated",
        false,
        "slaPerformance",
        byPriority,
        "departmentPerformance",
        departmentPerformance,
        "slaRecords",
        slaRecords,
        "recent",
        recent,
        "activity",
        activity);
  }

  private Specification<ComplaintEntity> buildFilterSpec(Map<String, String> f) {
    Instant from =
        has(f, "from") ? LocalDate.parse(f.get("from")).atStartOfDay(ZONE).toInstant() : null;
    Instant to =
        has(f, "to")
            ? LocalDate.parse(f.get("to")).plusDays(1).atStartOfDay(ZONE).toInstant().minusNanos(1)
            : null;
    return (root, query, cb) -> {
      List<Predicate> ps = new ArrayList<>();
      if (has(f, "priority")) ps.add(cb.equal(root.get("priority"), f.get("priority")));
      if (has(f, "departmentId")) ps.add(cb.equal(root.get("departmentId"), f.get("departmentId")));
      if (has(f, "buildingId")) ps.add(cb.equal(root.get("buildingId"), f.get("buildingId")));
      if (has(f, "locationId")) ps.add(cb.equal(root.get("locationId"), f.get("locationId")));
      if (has(f, "categoryId")) ps.add(cb.equal(root.get("categoryId"), f.get("categoryId")));
      if (from != null) ps.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
      if (to != null) ps.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
      return ps.isEmpty() ? null : cb.and(ps.toArray(new Predicate[0]));
    };
  }

  private boolean hasAnyComplaintFilter(Map<String, String> f) {
    return has(f, "priority")
        || has(f, "departmentId")
        || has(f, "buildingId")
        || has(f, "locationId")
        || has(f, "categoryId")
        || has(f, "from")
        || has(f, "to");
  }

  private int parseIntParam(String value, int fallback) {
    if (value == null || value.isBlank()) return fallback;
    try {
      return Integer.parseInt(value.trim());
    } catch (NumberFormatException e) {
      return fallback;
    }
  }

  private SlaAssessment assess(
      ComplaintEntity c,
      List<SlaRuleEntity> rules,
      Instant now,
      Instant latestReopenedAt,
      List<Instant> assignmentTimes) {
    SlaRuleEntity rule = rule(rules, c.getPriority());
    Instant cycleStart = latestReopenedAt != null ? latestReopenedAt : c.getCreatedAt();
    Instant ackAt =
        assignmentTimes.stream()
            .filter(t -> !t.isBefore(cycleStart))
            .min(Comparator.naturalOrder())
            .orElse(null);
    Instant ackDeadline =
        cycleStart.plus(rule.getAcknowledgeHours(), java.time.temporal.ChronoUnit.HOURS);
    Instant resolveDeadline =
        cycleStart.plus(rule.getResolveHours(), java.time.temporal.ChronoUnit.HOURS);
    boolean done =
        List.of("RESOLVED", "VERIFIED").contains(c.getStatus()) && c.getResolvedAt() != null;
    Long resolutionMs = done ? Duration.between(cycleStart, c.getResolvedAt()).toMillis() : null;
    Boolean compliant =
        done && ackAt != null
            ? !ackAt.isAfter(ackDeadline) && !c.getResolvedAt().isAfter(resolveDeadline)
            : null;
    boolean ackBreach = ackAt == null && now.isAfter(ackDeadline);
    boolean resolutionBreach = !done && now.isAfter(resolveDeadline);
    boolean overdue = !done && (ackBreach || resolutionBreach);
    String status;
    if (done)
      status =
          compliant == null
              ? "INCOMPLETE_DATA"
              : (compliant ? "COMPLETED_WITHIN_SLA" : "COMPLETED_AFTER_SLA");
    else if (ackBreach) status = "ACKNOWLEDGEMENT_BREACHED";
    else if (resolutionBreach) status = "RESOLUTION_BREACHED";
    else status = "ON_TRACK";
    Long remaining =
        done
            ? Duration.between(c.getResolvedAt(), resolveDeadline).toMillis()
            : Duration.between(now, resolveDeadline).toMillis();
    return new SlaAssessment(
        ackAt,
        ackDeadline,
        done ? c.getResolvedAt() : null,
        resolveDeadline,
        remaining,
        status,
        overdue,
        compliant,
        resolutionMs);
  }

  private List<Map<String, Object>> monthlyTrend(
      List<ComplaintEntity> rows,
      Map<String, SlaAssessment> assessments,
      Map<String, String> filters,
      Instant now) {
    YearMonth end =
        has(filters, "to")
            ? YearMonth.from(LocalDate.parse(filters.get("to")))
            : YearMonth.from(now.atZone(ZONE));
    YearMonth start =
        has(filters, "from")
            ? YearMonth.from(LocalDate.parse(filters.get("from")))
            : end.minusMonths(11);
    if (start.isAfter(end))
      throw new IllegalArgumentException("The start date must be on or before the end date.");
    if (start.isBefore(end.minusMonths(119))) start = end.minusMonths(119);
    List<Map<String, Object>> buckets = new ArrayList<>();
    Map<YearMonth, Map<String, Object>> byMonth = new LinkedHashMap<>();
    for (YearMonth month = start; !month.isAfter(end); month = month.plusMonths(1)) {
      Map<String, Object> item =
          map(
              "key",
              month.toString(),
              "month",
              month.format(DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH)),
              "submitted",
              0L,
              "resolved",
              0L);
      buckets.add(item);
      byMonth.put(month, item);
    }
    for (ComplaintEntity c : rows) {
      YearMonth created = YearMonth.from(c.getCreatedAt().atZone(ZONE));
      if (byMonth.containsKey(created))
        byMonth.get(created).put("submitted", (Long) byMonth.get(created).get("submitted") + 1L);
      SlaAssessment a = assessments.get(c.getComplaintNumber());
      if (a.resolvedAt() != null) {
        YearMonth resolved = YearMonth.from(a.resolvedAt().atZone(ZONE));
        if (byMonth.containsKey(resolved))
          byMonth.get(resolved).put("resolved", (Long) byMonth.get(resolved).get("resolved") + 1L);
      }
    }
    return buckets;
  }

  private List<Map<String, Object>> activity(List<ComplaintEntity> rows, int limit) {
    return activity(rows, limit, false);
  }

  private List<Map<String, Object>> activity(
      List<ComplaintEntity> rows, int limit, boolean unfiltered) {
    if (rows.isEmpty()) return List.of();
    Map<String, String> titlesByNumber =
        rows.stream()
            .collect(
                Collectors.toMap(
                    ComplaintEntity::getComplaintNumber, ComplaintEntity::getTitle, (a, b) -> a));
    List<ComplaintHistoryEntity> topHistory;
    if (unfiltered) {
      topHistory = history.findAllByOrderByChangedAtDesc(PageRequest.of(0, limit));
    } else {
      List<ComplaintHistoryEntity> merged = new ArrayList<>();
      for (List<String> chunk : partition(new ArrayList<>(titlesByNumber.keySet()), 500)) {
        merged.addAll(
            history.findByComplaintIdInOrderByChangedAtDesc(chunk, PageRequest.of(0, limit)));
      }
      merged.sort(Comparator.comparing(ComplaintHistoryEntity::getChangedAt).reversed());
      topHistory = merged.size() > limit ? merged.subList(0, limit) : merged;
    }
    Set<String> userIds =
        topHistory.stream()
            .map(ComplaintHistoryEntity::getChangedBy)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
    Map<String, String> userNames =
        users.findAllById(userIds).stream()
            .collect(Collectors.toMap(UserEntity::getId, UserEntity::getName, (a, b) -> a));
    return topHistory.stream()
        .map(
            h ->
                map(
                    "id",
                    h.getComplaintId() + "-" + h.getStatus() + "-" + h.getChangedAt(),
                    "complaintId",
                    h.getComplaintId(),
                    "title",
                    titlesByNumber.getOrDefault(h.getComplaintId(), ""),
                    "status",
                    h.getStatus(),
                    "note",
                    h.getNote() == null ? "" : h.getNote(),
                    "at",
                    h.getChangedAt(),
                    "user",
                    userNames.getOrDefault(h.getChangedBy(), "System")))
        .toList();
  }

  private static List<List<String>> partition(List<String> items, int size) {
    if (items.isEmpty()) return List.of();
    List<List<String>> chunks = new ArrayList<>((items.size() + size - 1) / size);
    for (int i = 0; i < items.size(); i += size) {
      chunks.add(items.subList(i, Math.min(i + size, items.size())));
    }
    return chunks;
  }

  private SlaRuleEntity rule(List<SlaRuleEntity> rules, String priority) {
    return rules.stream()
        .filter(r -> r.getPriority().equals(priority))
        .findFirst()
        .orElseGet(
            () -> {
              SlaRuleEntity fallback = new SlaRuleEntity();
              fallback.setPriority(priority);
              fallback.setAcknowledgeHours(8);
              fallback.setResolveHours(72);
              return fallback;
            });
  }

  private UserEntity currentUser() {
    return users.findById(CurrentUser.id()).orElseThrow();
  }

  private void requireRole(String role) {
    if (!role.equals(CurrentUser.role()))
      throw new org.springframework.security.access.AccessDeniedException(role + " role required.");
  }

  private long count(List<ComplaintEntity> rows, String... statuses) {
    return rows.stream().filter(c -> Arrays.asList(statuses).contains(c.getStatus())).count();
  }

  private long countPriority(List<ComplaintEntity> rows, String priority) {
    return rows.stream().filter(c -> priority.equals(c.getPriority())).count();
  }

  private boolean has(Map<String, String> map, String key) {
    return map.get(key) != null && !map.get(key).isBlank();
  }

  private Double average(List<Double> values) {
    return values.isEmpty()
        ? null
        : values.stream().mapToDouble(Double::doubleValue).average().orElse(0);
  }

  private String label(String key) {
    return switch (key) {
      case "IN_PROGRESS" -> "In Progress";
      case "SUBMITTED" -> "Submitted";
      case "ASSIGNED" -> "Assigned";
      case "RESOLVED" -> "Resolved";
      case "VERIFIED" -> "Verified";
      case "REOPENED" -> "Reopened";
      case "WITHDRAWN" -> "Withdrawn";
      case "REJECTED" -> "Rejected";
      case "CRITICAL" -> "Critical";
      case "HIGH" -> "High";
      case "MEDIUM" -> "Medium";
      case "LOW" -> "Low";
      default -> key;
    };
  }

  private Map<String, Object> map(Object... pairs) {
    Map<String, Object> result = new LinkedHashMap<>();
    for (int i = 0; i < pairs.length; i += 2) result.put((String) pairs[i], pairs[i + 1]);
    return result;
  }

  private record SlaAssessment(
      Instant acknowledgedAt,
      Instant acknowledgementDeadlineAt,
      Instant resolvedAt,
      Instant resolutionDeadlineAt,
      Long remainingTimeMs,
      String status,
      boolean overdue,
      Boolean compliant,
      Long resolutionTimeMs) {
    Map<String, Object> toMap() {
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("acknowledgedAt", acknowledgedAt);
      m.put("acknowledgementDeadlineAt", acknowledgementDeadlineAt);
      m.put("resolvedAt", resolvedAt);
      m.put("resolutionDeadlineAt", resolutionDeadlineAt);
      m.put("remainingTimeMs", remainingTimeMs);
      m.put("status", status);
      m.put("overdue", overdue);
      m.put("compliant", compliant);
      m.put("resolutionTimeMs", resolutionTimeMs);
      return m;
    }
  }
}
