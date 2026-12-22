package com.campuscare.service;

import com.campuscare.api.*;
import com.campuscare.domain.*;
import com.campuscare.repository.*;
import com.campuscare.security.CurrentUser;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ComplaintService {
  private final ComplaintRepository complaints;
  private final UserRepository users;
  private final DepartmentRepository departments;
  private final CategoryRepository categories;
  private final BuildingRepository buildings;
  private final LocationRepository locations;
  private final ComplaintHistoryRepository history;
  private final ComplaintCommentRepository comments;
  private final AssignmentHistoryRepository assignments;
  private final ResolutionRepository resolutions;
  private final FeedbackRepository feedback;
  private final NotificationRepository notifications;
  private final ImageStorage storage;
  private final AiAnalysisRepository aiAnalyses;
  private final JdbcTemplate jdbc;
  private static final List<String> OPEN = ComplaintLifecycle.OPEN_STATUSES;
  private final NotificationService notifier;
  private final SlaService sla;
  private final int maxListResults;

  public ComplaintService(
      ComplaintRepository c,
      UserRepository u,
      DepartmentRepository d,
      CategoryRepository cat,
      BuildingRepository b,
      LocationRepository l,
      ComplaintHistoryRepository h,
      ComplaintCommentRepository cc,
      AssignmentHistoryRepository a,
      ResolutionRepository r,
      FeedbackRepository f,
      NotificationRepository n,
      ImageStorage s,
      AiAnalysisRepository aiAnalyses,
      JdbcTemplate jdbc,
      NotificationService notifier,
      SlaService sla,
      @Value("${campuscare.complaints.max-list-results:500}") int maxListResults) {
    complaints = c;
    users = u;
    departments = d;
    categories = cat;
    buildings = b;
    locations = l;
    history = h;
    comments = cc;
    assignments = a;
    resolutions = r;
    feedback = f;
    notifications = n;
    storage = s;
    this.aiAnalyses = aiAnalyses;
    this.jdbc = jdbc;
    this.notifier = notifier;
    this.sla = sla;
    this.maxListResults = Math.max(1, maxListResults);
  }

  public List<Views.ComplaintView> my() {
    requireRole("STUDENT");
    String uid = CurrentUser.id();
    return views(
        complaints.findByReportedByOrderByCreatedAtDesc(uid, PageRequest.of(0, maxListResults)));
  }

  public List<Views.ComplaintView> all() {
    return views(visibleComplaintRows());
  }

  /**
   * Returns the same bounded complaint set used by the admin/staff complaint listing. Students are
   * rejected before any complaint query is issued.
   */
  public List<ComplaintEntity> visibleComplaintRows() {
    String role = CurrentUser.role(), uid = CurrentUser.id();
    Pageable bound = PageRequest.of(0, maxListResults);
    if (role.equals("ADMIN")) return complaints.findAllByOrderByCreatedAtDesc(bound);
    if (role.equals("STAFF")) {
      UserEntity u = user(uid);
      List<ComplaintEntity> rows =
          new ArrayList<>(complaints.findByAssignedToOrderByCreatedAtDesc(uid, bound));
      rows.addAll(
          complaints.findByDepartmentIdAndAssignedToIsNullAndStatusInOrderByCreatedAtDesc(
              u.getDepartmentId(), OPEN, bound));
      return rows.stream().distinct().toList();
    }
    throw new org.springframework.security.access.AccessDeniedException("Admin or staff only");
  }

  public Views.ComplaintView get(String id) {
    ComplaintEntity c = find(id);
    access(c);
    return view(c);
  }

  /**
   * Returns only summary fields after applying the same ownership/assignment access policy as
   * complaint details.
   */
  @Transactional(readOnly = true)
  public AiDtos.SummaryInput summaryInput(String id) {
    ComplaintEntity c = find(id);
    access(c);
    BuildingEntity building = buildings.findById(c.getBuildingId()).orElse(null);
    LocationEntity location = locations.findById(c.getLocationId()).orElse(null);
    String reportedLocation =
        java.util.stream.Stream.of(
                building == null ? null : building.getName(),
                location == null ? null : location.getLabel())
            .filter(x -> x != null && !x.isBlank())
            .distinct()
            .collect(java.util.stream.Collectors.joining(", "));
    return new AiDtos.SummaryInput(c.getTitle(), c.getDescription(), reportedLocation);
  }

  @Transactional
  public Views.ComplaintView persist(Requests.ComplaintCreate r, AiDtos.TriageResult triage) {
    requireRole("STUDENT");
    CategoryEntity cat =
        categories
            .findById(r.categoryId())
            .filter(CategoryEntity::isActive)
            .orElseThrow(
                () -> new IllegalArgumentException("Select an active complaint category."));
    DepartmentEntity dep =
        departments
            .findById(cat.getDepartmentId())
            .filter(DepartmentEntity::isActive)
            .orElseThrow(() -> new IllegalArgumentException("Category has no active department."));
    LocationEntity loc =
        locations
            .findById(r.locationId())
            .filter(LocationEntity::isActive)
            .orElseThrow(() -> new IllegalArgumentException("Select an active campus location."));
    if (!loc.getBuildingId().equals(r.buildingId()))
      throw new IllegalArgumentException("Selected location does not belong to selected building.");
    BuildingEntity building =
        buildings
            .findById(r.buildingId())
            .filter(BuildingEntity::isActive)
            .orElseThrow(() -> new IllegalArgumentException("Select an active building."));
    ComplaintEntity c = new ComplaintEntity();
    c.setComplaintNumber(nextNumber());
    c.setTitle(r.title().trim());
    c.setDescription(r.description().trim());
    c.setCategoryId(cat.getId());
    c.setPriority(validPriority(r.priority() == null ? "MEDIUM" : r.priority()));
    c.setStatus("SUBMITTED");
    c.setBuildingId(building.getId());
    c.setLocationId(loc.getId());
    c.setReportedBy(CurrentUser.id());
    c.setDepartmentId(dep.getId());
    c.setImageUrl(storage.storeDataUrl(r.image(), "campuscare/complaints"));
    if (triage != null) {
      c.setAiSuggestedCategory(triage.suggestedCategory());
      c.setAiSuggestedPriority(triage.suggestedPriority());
      c.setAiSuggestedDepartment(triage.suggestedDepartment());
      c.setAiSummary(triage.summary());
      c.setAiConfidence(triage.confidence());
      c.setAiCategoryExplanation(triage.categoryExplanation());
      c.setAiPriorityExplanation(triage.priorityExplanation());
      c.setAiReviewRequired(triage.reviewRequired());
      c.setAiFallbackReason(triage.fallbackReason());
    }
    c.setCreatedAt(Instant.now());
    c.setUpdatedAt(Instant.now());
    c = complaints.save(c);
    if (triage != null) {
      AiAnalysisEntity analysis = new AiAnalysisEntity();
      analysis.setComplaintId(c.getComplaintNumber());
      analysis.setRequestedBy(CurrentUser.id());
      analysis.setProvider(triage.provider());
      analysis.setModel(triage.model());
      analysis.setInputSummary(
          "Complaint text supplied; contact identifiers are redacted before external processing.");
      analysis.setResultJson(
          "{\"suggestedCategory\":\""
              + json(triage.suggestedCategory())
              + "\",\"suggestedPriority\":\""
              + json(triage.suggestedPriority())
              + "\",\"suggestedDepartment\":\""
              + json(triage.suggestedDepartment())
              + "\",\"summary\":\""
              + json(triage.summary())
              + "\",\"confidence\":"
              + triage.confidence()
              + ",\"categoryExplanation\":\""
              + json(triage.categoryExplanation())
              + "\",\"priorityExplanation\":\""
              + json(triage.priorityExplanation())
              + "\",\"reviewRequired\":"
              + triage.reviewRequired()
              + ",\"fallbackReason\":\""
              + json(triage.fallbackReason())
              + "\"}");
      analysis.setConfidence(triage.confidence());
      aiAnalyses.save(analysis);
    }
    final ComplaintEntity saved = c;
    addHistory(saved, null, "SUBMITTED", CurrentUser.id(), "Complaint submitted.");
    sla.openInitialCycle(saved);
    notifyUser(
        saved.getReportedBy(),
        "Complaint submitted",
        saved.getComplaintNumber() + " was submitted successfully and is awaiting review.",
        "COMPLAINT",
        saved.getComplaintNumber() + ":submitted");
    users.findByRoleOrderByNameAsc("ADMIN").stream()
        .filter(UserEntity::isActive)
        .forEach(
            a ->
                notifyUser(
                    a.getId(),
                    "New complaint submitted",
                    saved.getComplaintNumber() + ": " + saved.getTitle(),
                    "COMPLAINT",
                    saved.getComplaintNumber() + ":admin-submitted:" + a.getId()));
    return view(saved);
  }

  @Transactional
  public Views.ComplaintView updateStatus(String id, Requests.StatusChange r) {
    ComplaintEntity c = findForUpdate(id);
    requireRole("STAFF");
    if (!Objects.equals(c.getAssignedTo(), CurrentUser.id()))
      throw new org.springframework.security.access.AccessDeniedException(
          "Only assigned staff can update this complaint.");
    ComplaintLifecycle.validateTransition(c.getStatus(), r.status());
    if (!r.status().equals("IN_PROGRESS"))
      throw new IllegalArgumentException("Staff can only move a complaint to IN_PROGRESS here.");
    String prev = c.getStatus();
    c.setStatus("IN_PROGRESS");
    touch(c);
    complaints.save(c);
    addHistory(c, prev, "IN_PROGRESS", CurrentUser.id(), r.note());
    notifyUser(
        c.getReportedBy(),
        "Complaint status updated",
        c.getComplaintNumber() + " is now in progress.",
        "STATUS_UPDATE",
        c.getComplaintNumber() + ":in-progress:" + Instant.now());
    return view(c);
  }

  @Transactional
  public Views.ComplaintView comment(String id, Requests.CommentCreate r) {
    ComplaintEntity c = find(id);
    access(c);
    ComplaintCommentEntity x = new ComplaintCommentEntity();
    x.setComplaintId(c.getComplaintNumber());
    x.setUserId(CurrentUser.id());
    x.setText(r.text().trim());
    x.setCreatedAt(Instant.now());
    comments.save(x);
    touch(c);
    complaints.save(c);
    if (!CurrentUser.role().equals("STUDENT"))
      notifyUser(
          c.getReportedBy(),
          "New complaint update",
          c.getComplaintNumber() + ": " + x.getText(),
          "COMMENT",
          UUID.randomUUID().toString());
    if (c.getAssignedTo() != null && !c.getAssignedTo().equals(CurrentUser.id()))
      notifyUser(
          c.getAssignedTo(),
          "New complaint comment",
          c.getComplaintNumber() + ": " + x.getText(),
          "COMMENT",
          UUID.randomUUID().toString());
    return view(c);
  }

  @Transactional
  public Views.ComplaintView assign(String id, Requests.Assign r) {
    requireRole("ADMIN");
    ComplaintEntity c = findForUpdate(id);
    UserEntity staff = user(r.staffId());
    if (!staff.isActive() || !staff.getRole().equals("STAFF"))
      throw new IllegalArgumentException("Select an active staff member.");
    if (!Objects.equals(staff.getDepartmentId(), r.departmentId())
        || !Objects.equals(c.getDepartmentId(), r.departmentId()))
      throw new IllegalArgumentException(
          "Staff and complaint must belong to the selected department.");
    doAssign(c, staff, r.note());
    return view(c);
  }

  @Transactional
  public Views.ComplaintView claim(String id) {
    requireRole("STAFF");
    ComplaintEntity c = findForUpdate(id);
    UserEntity staff = user(CurrentUser.id());
    if (c.getAssignedTo() != null)
      throw new IllegalStateException("This complaint has already been assigned.");
    if (!Objects.equals(c.getDepartmentId(), staff.getDepartmentId())
        || !OPEN.contains(c.getStatus()))
      throw new org.springframework.security.access.AccessDeniedException(
          "This complaint is not available to your department.");
    doAssign(c, staff, "Claimed by staff member.");
    return view(c);
  }

  private void doAssign(ComplaintEntity c, UserEntity staff, String note) {
    ComplaintLifecycle.validateTransition(c.getStatus(), "ASSIGNED");
    String prev = c.getStatus();
    c.setAssignedTo(staff.getId());
    c.setStatus("ASSIGNED");
    touch(c);
    complaints.save(c);
    sla.recordAcknowledgement(c);
    AssignmentHistoryEntity a = new AssignmentHistoryEntity();
    a.setComplaintId(c.getComplaintNumber());
    a.setAssignedBy(CurrentUser.id());
    a.setStaffId(staff.getId());
    a.setDepartmentId(c.getDepartmentId());
    a.setAssignedAt(Instant.now());
    a.setNote(note);
    assignments.save(a);
    addHistory(
        c,
        prev,
        "ASSIGNED",
        CurrentUser.id(),
        note == null ? "Assigned to " + staff.getName() : note);
    notifyUser(
        staff.getId(),
        "Complaint assigned",
        c.getComplaintNumber() + " has been assigned to you.",
        "ASSIGNMENT",
        UUID.randomUUID().toString());
    notifyUser(
        c.getReportedBy(),
        "Complaint assigned",
        c.getComplaintNumber() + " has been assigned to the maintenance team.",
        "ASSIGNMENT",
        UUID.randomUUID().toString());
  }

  @Transactional
  public Views.ComplaintView withdraw(String id, Requests.Withdraw request) {
    requireRole("STUDENT");
    ComplaintEntity complaint = findForUpdate(id);
    String actor = CurrentUser.id();
    if (!actor.equals(complaint.getReportedBy())) {
      throw new org.springframework.security.access.AccessDeniedException(
          "Only the reporting student can withdraw this complaint.");
    }
    String previous = complaint.getStatus();
    if (!Set.of("SUBMITTED", "ASSIGNED").contains(previous)) {
      throw new IllegalStateException(
          "Only submitted or assigned complaints can be withdrawn. Refresh to see the latest"
              + " status.");
    }
    ComplaintLifecycle.validateTransition(previous, "WITHDRAWN");
    String note = request.historyNote();
    complaint.setStatus("WITHDRAWN");
    touch(complaint);
    complaints.save(complaint);
    addHistory(complaint, previous, "WITHDRAWN", actor, note);
    String number = complaint.getComplaintNumber();
    String message = number + " was withdrawn by the reporting student.";
    users.findByRoleOrderByNameAsc("ADMIN").stream()
        .filter(UserEntity::isActive)
        .forEach(
            admin ->
                notifyUser(
                    admin.getId(),
                    "Complaint withdrawn",
                    message,
                    "STATUS_UPDATE",
                    number + ":withdrawn:" + admin.getId()));
    if (complaint.getAssignedTo() != null) {
      notifyUser(
          complaint.getAssignedTo(),
          "Complaint withdrawn",
          message,
          "STATUS_UPDATE",
          number + ":withdrawn:" + complaint.getAssignedTo());
    }
    return view(complaint);
  }

  @Transactional
  public Views.ComplaintView priority(String id, Requests.PriorityPatch r) {
    requireRole("ADMIN");
    ComplaintEntity c = findForUpdate(id);
    if ("WITHDRAWN".equals(c.getStatus()))
      throw new IllegalStateException("A withdrawn complaint cannot be reprioritized.");
    c.setPriority(validPriority(r.priority()));
    touch(c);
    complaints.save(c);
    return view(c);
  }

  @Transactional
  public Views.ComplaintView resolve(String id, Requests.Resolve r) {
    requireRole("STAFF");
    ComplaintEntity c = findForUpdate(id);
    if (!Objects.equals(c.getAssignedTo(), CurrentUser.id()))
      throw new org.springframework.security.access.AccessDeniedException(
          "Only the assigned staff member can resolve this complaint.");
    if (c.getStatus().equals("RESOLVED"))
      throw new IllegalStateException("This complaint has already been resolved.");
    if (!c.getStatus().equals("IN_PROGRESS"))
      throw new IllegalArgumentException("Only in-progress complaints can be resolved.");
    ResolutionEntity x = new ResolutionEntity();
    x.setComplaintId(c.getComplaintNumber());
    x.setResolvedBy(CurrentUser.id());
    x.setNote(r.note().trim());
    String evidence = firstDataUrl(r);
    x.setEvidenceImageUrl(
        evidence == null ? null : storage.storeDataUrl(evidence, "campuscare/resolutions"));
    x.setResolvedAt(Instant.now());
    resolutions.save(x);
    c.setStatus("RESOLVED");
    c.setResolvedAt(Instant.now());
    touch(c);
    complaints.save(c);
    sla.recordResolution(c);
    addHistory(c, "IN_PROGRESS", "RESOLVED", CurrentUser.id(), r.note());
    notifyUser(
        c.getReportedBy(),
        "Complaint resolved",
        c.getComplaintNumber() + " has been marked resolved. Please verify the work.",
        "RESOLUTION",
        UUID.randomUUID().toString());
    return view(c);
  }

  @Transactional
  public Views.ComplaintView reopen(String id, Requests.Reopen r) {
    requireRole("STUDENT");
    ComplaintEntity c = findForUpdate(id);
    if (!c.getReportedBy().equals(CurrentUser.id()))
      throw new org.springframework.security.access.AccessDeniedException(
          "Only the reporting student can reopen this complaint.");
    ComplaintLifecycle.validateTransition(c.getStatus(), "REOPENED");
    String prev = c.getStatus();
    String previousAssignee = c.getAssignedTo();
    c.setStatus("REOPENED");
    c.setAssignedTo(null);
    c.setResolvedAt(null);
    touch(c);
    complaints.save(c);
    addHistory(c, prev, "REOPENED", CurrentUser.id(), r.reason());
    sla.openNewCycle(c);
    users.findByRoleOrderByNameAsc("ADMIN").stream()
        .filter(UserEntity::isActive)
        .forEach(
            a ->
                notifyUser(
                    a.getId(),
                    "Complaint reopened",
                    c.getComplaintNumber() + " was reopened: " + r.reason(),
                    "REOPENED",
                    UUID.randomUUID().toString()));
    if (previousAssignee != null)
      notifyUser(
          previousAssignee,
          "Complaint reopened",
          c.getComplaintNumber() + " was reopened: " + r.reason(),
          "REOPENED",
          c.getComplaintNumber() + ":reopened:staff");
    return view(c);
  }

  @Transactional
  public Views.ComplaintView verify(String id) {
    requireRole("STUDENT");
    ComplaintEntity c = findForUpdate(id);
    if (!c.getReportedBy().equals(CurrentUser.id()))
      throw new org.springframework.security.access.AccessDeniedException(
          "Only the reporting student can verify this complaint.");
    if (!c.getStatus().equals("RESOLVED"))
      throw new IllegalArgumentException("Only resolved complaints can be verified.");
    c.setStatus("VERIFIED");
    touch(c);
    complaints.save(c);
    resolutions
        .findFirstByComplaintIdOrderByResolvedAtDesc(c.getComplaintNumber())
        .ifPresent(
            x -> {
              x.setVerificationStatus("VERIFIED");
              x.setVerifiedAt(Instant.now());
              x.setVerifiedBy(CurrentUser.id());
              resolutions.save(x);
            });
    addHistory(c, "RESOLVED", "VERIFIED", CurrentUser.id(), "Student verified the resolution.");
    if (c.getAssignedTo() != null)
      notifyUser(
          c.getAssignedTo(),
          "Resolution verified",
          c.getComplaintNumber() + " has been verified by the student.",
          "STATUS_UPDATE",
          c.getComplaintNumber() + ":verified");
    return view(c);
  }

  @Transactional
  public Views.ComplaintView reject(String id, Requests.Reject r) {
    requireRole("ADMIN");
    ComplaintEntity c = findForUpdate(id);
    if (!c.getStatus().equals("SUBMITTED"))
      throw new IllegalArgumentException("Only complaints awaiting assignment can be rejected.");
    ComplaintLifecycle.validateTransition(c.getStatus(), "REJECTED");
    c.setStatus("REJECTED");
    touch(c);
    complaints.save(c);
    addHistory(c, "SUBMITTED", "REJECTED", CurrentUser.id(), r.note());
    notifyUser(
        c.getReportedBy(),
        "Complaint rejected",
        c.getComplaintNumber() + " was rejected by the administration. " + r.note(),
        "STATUS_UPDATE",
        c.getComplaintNumber() + ":rejected");
    return view(c);
  }

  @Transactional
  public Views.ComplaintView addFeedback(String id, Requests.Feedback r) {
    requireRole("STUDENT");
    ComplaintEntity c = find(id);
    if (!c.getReportedBy().equals(CurrentUser.id())
        || !List.of("RESOLVED", "VERIFIED").contains(c.getStatus()))
      throw new org.springframework.security.access.AccessDeniedException(
          "Feedback is available to the reporting student after resolution.");
    ResolutionEntity latest =
        resolutions
            .findFirstByComplaintIdOrderByResolvedAtDesc(c.getComplaintNumber())
            .orElseThrow(
                () ->
                    new IllegalStateException(
                        "No completed resolution is available for feedback."));
    FeedbackEntity f =
        feedback
            .findFirstByResolutionIdAndStudentId(latest.getId(), CurrentUser.id())
            .orElseGet(FeedbackEntity::new);
    f.setComplaintId(c.getComplaintNumber());
    f.setResolutionId(latest.getId());
    f.setStudentId(CurrentUser.id());
    f.setRating(r.rating());
    f.setComment(r.comment());
    f.setCreatedAt(Instant.now());
    feedback.save(f);
    return view(c);
  }

  public boolean canAccess(ComplaintEntity c) {
    String role = CurrentUser.role(), id = CurrentUser.id();
    if (role.equals("ADMIN")
        || c.getReportedBy().equals(id)
        || Objects.equals(c.getAssignedTo(), id)) return true;
    return role.equals("STAFF")
        && c.getAssignedTo() == null
        && Objects.equals(user(id).getDepartmentId(), c.getDepartmentId())
        && OPEN.contains(c.getStatus());
  }

  private void access(ComplaintEntity c) {
    if (!canAccess(c))
      throw new org.springframework.security.access.AccessDeniedException(
          "You are not authorized to access this complaint.");
  }

  private void requireRole(String r) {
    if (!CurrentUser.role().equals(r))
      throw new org.springframework.security.access.AccessDeniedException(r + " role required.");
  }

  private ComplaintEntity find(String id) {
    return complaints
        .findByComplaintNumber(id)
        .orElseThrow(() -> new NoSuchElementException("Complaint " + id + " not found."));
  }

  private ComplaintEntity findForUpdate(String id) {
    return complaints
        .findByComplaintNumberForUpdate(id)
        .orElseThrow(() -> new NoSuchElementException("Complaint " + id + " not found."));
  }

  private UserEntity user(String id) {
    return users.findById(id).orElseThrow(() -> new NoSuchElementException("User not found"));
  }

  /** Paginated, filtered listing for the reporting student. */
  @Transactional(readOnly = true)
  public Map<String, Object> myPage(
      String search,
      String status,
      String categoryId,
      String priority,
      String from,
      String to,
      String sortBy,
      String sortDir,
      int page,
      int size) {
    requireRole("STUDENT");
    String uid = CurrentUser.id();
    Specification<ComplaintEntity> scope =
        (root, query, cb) -> cb.equal(root.get("reportedBy"), uid);
    return execute(
        scope, search, status, categoryId, null, priority, from, to, sortBy, sortDir, page, size);
  }

  /**
   * Paginated, filtered listing for staff (assigned + own department's unassigned open work) and
   * admin (all).
   */
  @Transactional(readOnly = true)
  public Map<String, Object> allPage(
      String search,
      String status,
      String categoryId,
      String departmentId,
      String priority,
      String from,
      String to,
      String sortBy,
      String sortDir,
      int page,
      int size,
      String buildingId,
      boolean includeAssignmentCounts) {
    String role = CurrentUser.role(), uid = CurrentUser.id();
    Specification<ComplaintEntity> scope;
    if (role.equals("ADMIN")) scope = (root, query, cb) -> null;
    else if (role.equals("STAFF")) {
      UserEntity u = user(uid);
      String dept = u.getDepartmentId();
      scope =
          (root, query, cb) ->
              cb.or(
                  cb.equal(root.get("assignedTo"), uid),
                  cb.and(
                      cb.equal(root.get("departmentId"), dept),
                      cb.isNull(root.get("assignedTo")),
                      root.get("status").in(OPEN)));
    } else
      throw new org.springframework.security.access.AccessDeniedException("Admin or staff only");
    if (buildingId != null && !buildingId.isBlank()) {
      scope = scope.and((root, query, cb) -> cb.equal(root.get("buildingId"), buildingId.trim()));
    }
    if ("ADMIN".equals(role) && search != null && !search.isBlank()) {
      String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
      scope =
          scope.and(
              (root, query, cb) -> {
                var reporter = query.subquery(String.class);
                var u = reporter.from(UserEntity.class);
                reporter.select(u.get("id")).where(cb.like(cb.lower(u.get("name")), pattern));
                return cb.or(
                    cb.like(cb.lower(root.get("complaintNumber")), pattern),
                    cb.like(cb.lower(root.get("title")), pattern),
                    cb.like(cb.lower(root.get("reportedBy")), pattern),
                    root.get("reportedBy").in(reporter));
              });
      search = null;
    }
    var result =
        execute(
            scope,
            search,
            status,
            categoryId,
            departmentId,
            priority,
            from,
            to,
            sortBy,
            sortDir,
            page,
            size);
    if ("ADMIN".equals(role) && includeAssignmentCounts) {
      result.put(
          "assignmentCounts",
          complaints.assignmentCounts().stream()
              .collect(
                  Collectors.toMap(
                      ComplaintRepository.AssignmentCount::getStaffId,
                      ComplaintRepository.AssignmentCount::getTotal)));
    }
    return result;
  }

  private Map<String, Object> execute(
      Specification<ComplaintEntity> scope,
      String search,
      String status,
      String categoryId,
      String departmentId,
      String priority,
      String from,
      String to,
      String sortBy,
      String sortDir,
      int page,
      int size) {
    int safePage = Math.max(0, page);
    int safeSize = Math.max(1, Math.min(size, 100));
    boolean asc = !"desc".equalsIgnoreCase(sortDir);
    String sortKey = sortBy == null || sortBy.isBlank() ? "createdAt" : sortBy.trim();
    if (!List.of("createdAt", "updatedAt", "priority").contains(sortKey))
      throw new IllegalArgumentException("sortBy must be createdAt, updatedAt or priority.");
    Specification<ComplaintEntity> spec =
        scope.and(
            filters(
                search,
                status,
                categoryId,
                departmentId,
                priority,
                parseDateParam(from, false),
                parseDateParam(to, true)));
    Pageable pageable;
    if (sortKey.equals("priority")) {
      spec = spec.and(priorityOrder(asc));
      pageable = PageRequest.of(safePage, safeSize);
    } else {
      pageable =
          PageRequest.of(
              safePage,
              safeSize,
              Sort.by(
                  asc ? Sort.Order.asc(sortKey) : Sort.Order.desc(sortKey),
                  Sort.Order.desc("complaintNumber")));
    }
    Page<ComplaintEntity> p = complaints.findAll(spec, pageable);
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("content", views(p.getContent()));
    m.put("page", p.getNumber());
    m.put("size", p.getSize());
    m.put("totalElements", p.getTotalElements());
    m.put("totalPages", p.getTotalPages());
    return m;
  }

  private Specification<ComplaintEntity> filters(
      String search,
      String status,
      String categoryId,
      String departmentId,
      String priority,
      Instant from,
      Instant to) {
    return (root, query, cb) -> {
      List<Predicate> ps = new ArrayList<>();
      if (search != null && !search.isBlank()) {
        String like = "%" + search.trim().toLowerCase() + "%";
        ps.add(
            cb.or(
                cb.like(cb.lower(root.get("complaintNumber")), like),
                cb.like(cb.lower(root.get("title")), like)));
      }
      if (status != null && !status.isBlank()) {
        String s = status.trim().toUpperCase();
        if (!ComplaintLifecycle.ALL_STATUSES.contains(s))
          throw new IllegalArgumentException("Invalid status filter.");
        ps.add(cb.equal(root.get("status"), s));
      }
      if (categoryId != null && !categoryId.isBlank())
        ps.add(cb.equal(root.get("categoryId"), categoryId.trim()));
      if (departmentId != null && !departmentId.isBlank())
        ps.add(cb.equal(root.get("departmentId"), departmentId.trim()));
      if (priority != null && !priority.isBlank())
        ps.add(cb.equal(root.get("priority"), validPriority(priority.trim())));
      if (from != null) ps.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
      if (to != null) ps.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
      return ps.isEmpty() ? null : cb.and(ps.toArray(new Predicate[0]));
    };
  }

  private Specification<ComplaintEntity> priorityOrder(boolean asc) {
    return (root, query, cb) -> {
      if (query.getResultType() == long.class || query.getResultType() == Long.class) return null;
      Expression<Integer> rank =
          cb.<Integer>selectCase()
              .when(cb.equal(root.get("priority"), "CRITICAL"), 0)
              .when(cb.equal(root.get("priority"), "HIGH"), 1)
              .when(cb.equal(root.get("priority"), "MEDIUM"), 2)
              .otherwise(3);
      query.orderBy(
          asc ? cb.asc(rank) : cb.desc(rank),
          cb.desc(root.get("createdAt")),
          cb.desc(root.get("complaintNumber")));
      return null;
    };
  }

  private Instant parseDateParam(String value, boolean endOfDay) {
    if (value == null || value.isBlank()) return null;
    String v = value.trim();
    try {
      if (v.length() == 10) {
        Instant start =
            java.time.LocalDate.parse(v).atStartOfDay(java.time.ZoneOffset.UTC).toInstant();
        return endOfDay ? start.plus(Duration.ofDays(1)) : start;
      }
      return Instant.parse(v.endsWith("Z") || v.contains("+") ? v : v + "Z");
    } catch (Exception e) {
      throw new IllegalArgumentException("Invalid date parameter: " + value);
    }
  }

  private String json(String s) {
    if (s == null) return "";
    StringBuilder out = new StringBuilder();
    for (char ch : s.toCharArray()) {
      switch (ch) {
        case '\\' -> out.append("\\\\");
        case '"' -> out.append("\\\"");
        case '\b' -> out.append("\\b");
        case '\f' -> out.append("\\f");
        case '\n' -> out.append("\\n");
        case '\r' -> out.append("\\r");
        case '\t' -> out.append("\\t");
        default -> {
          if (ch < 0x20) out.append(String.format("\\u%04x", (int) ch));
          else out.append(ch);
        }
      }
    }
    return out.toString();
  }

  private String validPriority(String p) {
    String x = p.toUpperCase();
    if (!List.of("LOW", "MEDIUM", "HIGH", "CRITICAL").contains(x))
      throw new IllegalArgumentException("Invalid priority.");
    return x;
  }

  private String nextNumber() {
    int year = Year.now().getValue();
    jdbc.update(
        "INSERT IGNORE INTO complaint_number_sequences (year, next_value) VALUES (?, 1)", year);
    Long next =
        jdbc.queryForObject(
            "SELECT next_value FROM complaint_number_sequences WHERE year = ? FOR UPDATE",
            Long.class,
            year);
    jdbc.update(
        "UPDATE complaint_number_sequences SET next_value = next_value + 1 WHERE year = ?", year);
    return "CMP-" + year + "-" + String.format("%06d", next == null ? 1 : next);
  }

  private void touch(ComplaintEntity c) {
    c.setUpdatedAt(Instant.now());
  }

  /**
   * The file-reference model stores a single secure URL; the first provided evidence image is kept.
   */
  private String firstDataUrl(Requests.Resolve r) {
    if (r.evidenceImages() != null && !r.evidenceImages().isEmpty()) {
      String first = r.evidenceImages().get(0);
      if (first != null && !first.isBlank()) return first;
    }
    return r.image();
  }

  private void addHistory(
      ComplaintEntity c, String previousStatus, String status, String by, String note) {
    ComplaintHistoryEntity h = new ComplaintHistoryEntity();
    h.setComplaintId(c.getComplaintNumber());
    h.setPreviousStatus(previousStatus);
    h.setStatus(status);
    h.setChangedBy(by);
    h.setNote(note);
    h.setChangedAt(Instant.now());
    history.save(h);
  }

  private void notifyUser(String user, String title, String message, String type, String event) {
    if (user == null) return;
    String related =
        message.matches("(?s).*CMP-[0-9]{4}-[0-9]+.*")
            ? message.substring(
                message.indexOf("CMP-"), Math.min(message.indexOf("CMP-") + 15, message.length()))
            : null;
    notifier.notify(user, title, message, type, related, event);
  }

  public Views.ComplaintView view(ComplaintEntity c) {
    return views(List.of(c)).get(0);
  }

  /**
   * Batch-loads master data, child histories/comments/assignments/resolutions/feedback, and
   * referenced users for a list of complaints to eliminate N+1 queries.
   */
  public List<Views.ComplaintView> views(List<ComplaintEntity> list) {
    if (list == null || list.isEmpty()) return List.of();
    Set<String> categoryIds = new LinkedHashSet<>();
    Set<String> departmentIds = new LinkedHashSet<>();
    Set<String> buildingIds = new LinkedHashSet<>();
    Set<String> locationIds = new LinkedHashSet<>();
    List<String> complaintNumbers = new ArrayList<>(list.size());
    Set<String> userIds = new LinkedHashSet<>();
    for (ComplaintEntity c : list) {
      if (c.getCategoryId() != null) categoryIds.add(c.getCategoryId());
      if (c.getDepartmentId() != null) departmentIds.add(c.getDepartmentId());
      if (c.getBuildingId() != null) buildingIds.add(c.getBuildingId());
      if (c.getLocationId() != null) locationIds.add(c.getLocationId());
      if (c.getReportedBy() != null) userIds.add(c.getReportedBy());
      complaintNumbers.add(c.getComplaintNumber());
    }

    Map<String, CategoryEntity> categoryMap =
        categories.findAllById(categoryIds).stream()
            .collect(Collectors.toMap(CategoryEntity::getId, x -> x, (a, b) -> a));
    Map<String, DepartmentEntity> departmentMap =
        departments.findAllById(departmentIds).stream()
            .collect(Collectors.toMap(DepartmentEntity::getId, x -> x, (a, b) -> a));
    Map<String, BuildingEntity> buildingMap =
        buildings.findAllById(buildingIds).stream()
            .collect(Collectors.toMap(BuildingEntity::getId, x -> x, (a, b) -> a));
    Map<String, LocationEntity> locationMap =
        locations.findAllById(locationIds).stream()
            .collect(Collectors.toMap(LocationEntity::getId, x -> x, (a, b) -> a));

    Map<String, List<ComplaintHistoryEntity>> historyMap = new HashMap<>();
    Map<String, List<ComplaintCommentEntity>> commentMap = new HashMap<>();
    Map<String, List<AssignmentHistoryEntity>> assignmentMap = new HashMap<>();
    Map<String, List<ResolutionEntity>> resolutionMap = new HashMap<>();
    Map<String, FeedbackEntity> feedbackMap = new HashMap<>();

    for (List<String> chunk : partition(complaintNumbers, 500)) {
      for (ComplaintHistoryEntity h : history.findByComplaintIdInOrderByChangedAtAsc(chunk)) {
        historyMap.computeIfAbsent(h.getComplaintId(), k -> new ArrayList<>()).add(h);
      }
      for (ComplaintCommentEntity cc : comments.findByComplaintIdInOrderByCreatedAtAsc(chunk)) {
        commentMap.computeIfAbsent(cc.getComplaintId(), k -> new ArrayList<>()).add(cc);
        if (cc.getUserId() != null) userIds.add(cc.getUserId());
      }
      for (AssignmentHistoryEntity a : assignments.findByComplaintIdInOrderByAssignedAtAsc(chunk)) {
        assignmentMap.computeIfAbsent(a.getComplaintId(), k -> new ArrayList<>()).add(a);
        if (a.getStaffId() != null) userIds.add(a.getStaffId());
        if (a.getAssignedBy() != null) userIds.add(a.getAssignedBy());
      }
      for (ResolutionEntity r : resolutions.findByComplaintIdInOrderByResolvedAtAsc(chunk)) {
        resolutionMap.computeIfAbsent(r.getComplaintId(), k -> new ArrayList<>()).add(r);
      }
      for (FeedbackEntity f : feedback.findByComplaintIdIn(chunk)) {
        feedbackMap.putIfAbsent(f.getResolutionId() + "\0" + f.getStudentId(), f);
      }
    }

    Map<String, UserEntity> userMap = new HashMap<>();
    for (List<String> chunk : partition(new ArrayList<>(userIds), 500)) {
      for (UserEntity u : users.findAllById(chunk)) {
        userMap.put(u.getId(), u);
      }
    }

    List<Views.ComplaintView> result = new ArrayList<>(list.size());
    for (ComplaintEntity c : list) {
      CategoryEntity cat = categoryMap.get(c.getCategoryId());
      DepartmentEntity dep = departmentMap.get(c.getDepartmentId());
      BuildingEntity b = buildingMap.get(c.getBuildingId());
      LocationEntity l = locationMap.get(c.getLocationId());
      UserEntity reporter = userMap.get(c.getReportedBy());
      if (reporter == null) throw new NoSuchElementException("User not found");

      List<Views.HistoryView> hs =
          historyMap.getOrDefault(c.getComplaintNumber(), List.of()).stream()
              .map(
                  h ->
                      new Views.HistoryView(
                          h.getPreviousStatus(),
                          h.getStatus(),
                          h.getChangedAt(),
                          h.getChangedBy(),
                          h.getNote()))
              .toList();

      List<Views.CommentView> cs =
          commentMap.getOrDefault(c.getComplaintNumber(), List.of()).stream()
              .map(
                  x -> {
                    UserEntity cu = x.getUserId() == null ? null : userMap.get(x.getUserId());
                    return new Views.CommentView(
                        x.getId(),
                        x.getUserId(),
                        cu == null ? "Unknown" : cu.getName(),
                        x.getText(),
                        x.getCreatedAt());
                  })
              .toList();

      List<AssignmentHistoryEntity> assignmentRows =
          assignmentMap.getOrDefault(c.getComplaintNumber(), List.of());
      List<Views.AssignmentView> assignmentViews = new ArrayList<>(assignmentRows.size());
      String previousStaffId = null;
      for (AssignmentHistoryEntity a : assignmentRows) {
        UserEntity prevU = previousStaffId == null ? null : userMap.get(previousStaffId);
        UserEntity nextU = a.getStaffId() == null ? null : userMap.get(a.getStaffId());
        UserEntity byU = a.getAssignedBy() == null ? null : userMap.get(a.getAssignedBy());
        Views.UserMini previous =
            prevU == null ? null : new Views.UserMini(prevU.getId(), prevU.getName());
        Views.UserMini next =
            nextU == null ? null : new Views.UserMini(nextU.getId(), nextU.getName());
        Views.UserMini assignedBy =
            byU == null ? null : new Views.UserMini(byU.getId(), byU.getName());
        assignmentViews.add(
            new Views.AssignmentView(a.getAssignedAt().toString(), previous, next, assignedBy));
        previousStaffId = a.getStaffId();
      }

      List<ResolutionEntity> resolutionRows =
          resolutionMap.getOrDefault(c.getComplaintNumber(), List.of());
      List<Views.ResolutionHistoryView> resolutionViews = new ArrayList<>(resolutionRows.size());
      List<Views.FeedbackHistoryView> feedbackViews = new ArrayList<>();
      Map<String, FeedbackEntity> feedbackByResolution = new HashMap<>();
      for (ResolutionEntity row : resolutionRows) {
        FeedbackEntity f = feedbackMap.get(row.getId() + "\0" + c.getReportedBy());
        if (f != null) feedbackByResolution.put(row.getId(), f);
        Views.FeedbackView fv =
            f == null
                ? null
                : new Views.FeedbackView(f.getRating(), f.getComment(), f.getCreatedAt());
        resolutionViews.add(
            new Views.ResolutionHistoryView(
                row.getId(),
                row.getNote(),
                row.getResolvedAt().toString(),
                row.getEvidenceImageUrl(),
                row.getVerificationStatus(),
                row.getVerifiedAt(),
                fv));
        if (fv != null)
          feedbackViews.add(new Views.FeedbackHistoryView(row.getResolvedAt().toString(), fv));
      }

      ResolutionEntity res =
          resolutionRows.isEmpty() ? null : resolutionRows.get(resolutionRows.size() - 1);
      FeedbackEntity latestFeedback = res == null ? null : feedbackByResolution.get(res.getId());
      Views.FeedbackView feedbackView =
          latestFeedback == null
              ? null
              : new Views.FeedbackView(
                  latestFeedback.getRating(),
                  latestFeedback.getComment(),
                  latestFeedback.getCreatedAt());
      Views.ResolutionView rv =
          res == null
              ? null
              : new Views.ResolutionView(
                  res.getId(),
                  res.getNote(),
                  res.getResolvedAt().toString(),
                  res.getEvidenceImageUrl(),
                  res.getVerificationStatus(),
                  res.getVerifiedAt(),
                  feedbackView);

      Object ai = null;
      if (c.getAiSuggestedCategory() != null) {
        Map<String, Object> suggestion = new LinkedHashMap<>();
        suggestion.put("suggestedCategory", c.getAiSuggestedCategory());
        suggestion.put(
            "suggestedPriority",
            c.getAiSuggestedPriority() == null ? "REVIEW_REQUIRED" : c.getAiSuggestedPriority());
        suggestion.put(
            "suggestedDepartment",
            c.getAiSuggestedDepartment() == null
                ? "REVIEW_REQUIRED"
                : c.getAiSuggestedDepartment());
        suggestion.put("summary", c.getAiSummary() == null ? "" : c.getAiSummary());
        suggestion.put("confidence", c.getAiConfidence() == null ? 0.0 : c.getAiConfidence());
        suggestion.put(
            "categoryExplanation",
            c.getAiCategoryExplanation() == null ? "" : c.getAiCategoryExplanation());
        suggestion.put(
            "priorityExplanation",
            c.getAiPriorityExplanation() == null ? "" : c.getAiPriorityExplanation());
        suggestion.put("reviewRequired", c.isAiReviewRequired());
        suggestion.put(
            "fallbackReason", c.getAiFallbackReason() == null ? "" : c.getAiFallbackReason());
        ai = suggestion;
      }

      result.add(
          new Views.ComplaintView(
              c.getComplaintNumber(),
              c.getTitle(),
              c.getDescription(),
              cat == null ? "Unknown" : cat.getName(),
              c.getCategoryId(),
              c.getPriority(),
              c.getStatus(),
              c.getBuildingId(),
              b == null ? "—" : b.getName(),
              c.getLocationId(),
              l == null ? "—" : l.getLabel(),
              c.getReportedBy(),
              reporter.getName(),
              c.getAssignedTo(),
              c.getDepartmentId(),
              dep == null ? "—" : dep.getName(),
              c.getCreatedAt(),
              c.getUpdatedAt(),
              c.getImageUrl(),
              ai,
              hs,
              cs,
              rv,
              assignmentViews,
              resolutionViews,
              feedbackView,
              feedbackViews));
    }
    return result;
  }

  private static List<List<String>> partition(List<String> items, int size) {
    if (items.isEmpty()) return List.of();
    List<List<String>> chunks = new ArrayList<>((items.size() + size - 1) / size);
    for (int i = 0; i < items.size(); i += size) {
      chunks.add(items.subList(i, Math.min(i + size, items.size())));
    }
    return chunks;
  }
}
