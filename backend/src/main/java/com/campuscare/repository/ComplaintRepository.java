package com.campuscare.repository;

import com.campuscare.domain.ComplaintEntity;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ComplaintRepository
    extends JpaRepository<ComplaintEntity, String>, JpaSpecificationExecutor<ComplaintEntity> {
  Optional<ComplaintEntity> findByImageUrl(String url);

  interface AssignmentCount {
    String getStaffId();

    Long getTotal();
  }

  @Query(
      "select c.assignedTo as staffId, count(c.id) as total from ComplaintEntity c "
          + "where c.assignedTo is not null and c.status <> 'WITHDRAWN' group by c.assignedTo")
  List<AssignmentCount> assignmentCounts();

  interface StatusCount {
    String getStatus();

    Long getStatusCount();
  }

  interface DepartmentBacklogCount {
    String getDepartmentId();

    String getDepartmentName();

    Long getOpenComplaintCount();
  }

  interface RecurringIssueCount {
    String getCategoryName();

    String getDepartmentName();

    String getGroupingLevel();

    String getBuildingName();

    String getLocationName();

    Long getComplaintCount();

    Instant getFirstCreatedAt();

    Instant getLastCreatedAt();
  }

  Optional<ComplaintEntity> findByComplaintNumber(String complaintNumber);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select c from ComplaintEntity c where c.complaintNumber = :number")
  Optional<ComplaintEntity> findByComplaintNumberForUpdate(@Param("number") String number);

  List<ComplaintEntity> findByReportedByOrderByCreatedAtDesc(String reportedBy);

  /** Bounded variant used by the legacy plain-list endpoint (no page parameter). */
  List<ComplaintEntity> findByReportedByOrderByCreatedAtDesc(String reportedBy, Pageable pageable);

  List<ComplaintEntity> findAllByOrderByCreatedAtDesc();

  /** Bounded variant used by the legacy plain-list endpoint (no page parameter). */
  List<ComplaintEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);

  List<ComplaintEntity> findByAssignedToOrderByCreatedAtDesc(String assignedTo);

  List<ComplaintEntity> findByAssignedToOrderByCreatedAtDesc(String assignedTo, Pageable pageable);

  List<ComplaintEntity> findByDepartmentIdAndAssignedToIsNullAndStatusInOrderByCreatedAtDesc(
      String departmentId, Collection<String> statuses);

  List<ComplaintEntity> findByDepartmentIdAndAssignedToIsNullAndStatusInOrderByCreatedAtDesc(
      String departmentId, Collection<String> statuses, Pageable pageable);

  @Query(
      "select c from ComplaintEntity c join CategoryEntity cat on cat.id=c.categoryId join"
          + " DepartmentEntity d on d.id=c.departmentId where cat.active=true and d.active=true and"
          + " cat.departmentId=c.departmentId and c.categoryId=:categoryId and"
          + " c.departmentId=:departmentId and c.locationId=:locationId and c.status in :statuses"
          + " and c.createdAt>=:since order by c.createdAt desc")
  List<ComplaintEntity> duplicateCandidatesAtLocation(
      @Param("categoryId") String categoryId,
      @Param("departmentId") String departmentId,
      @Param("locationId") String locationId,
      @Param("statuses") Collection<String> statuses,
      @Param("since") Instant since,
      Pageable pageable);

  @Query(
      "select c from ComplaintEntity c join CategoryEntity cat on cat.id=c.categoryId join"
          + " DepartmentEntity d on d.id=c.departmentId where cat.active=true and d.active=true and"
          + " cat.departmentId=c.departmentId and c.categoryId=:categoryId and"
          + " c.departmentId=:departmentId and c.buildingId=:buildingId and c.status in :statuses"
          + " and c.createdAt>=:since order by c.createdAt desc")
  List<ComplaintEntity> duplicateCandidatesInBuilding(
      @Param("categoryId") String categoryId,
      @Param("departmentId") String departmentId,
      @Param("buildingId") String buildingId,
      @Param("statuses") Collection<String> statuses,
      @Param("since") Instant since,
      Pageable pageable);

  long countByDepartmentId(String departmentId);

  long countByDepartmentIdAndStatusIn(String departmentId, Collection<String> statuses);

  long countByCategoryId(String categoryId);

  long countByBuildingId(String buildingId);

  long countByLocationId(String locationId);

  /**
   * All-time current-status groups for legacy snapshot totals, restricted to the caller's
   * authorized set.
   */
  @Query(
      """
select c.status as status, count(c.id) as statusCount
from ComplaintEntity c
where (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
group by c.status
""")
  List<StatusCount> maintenanceSnapshotStatusCounts(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses);

  /**
   * Current status of complaints created inside the requested bounded window and authorized scope.
   */
  @Query(
      """
select c.status as status, count(c.id) as statusCount
from ComplaintEntity c
where c.createdAt >= :fromInclusive and c.createdAt < :toExclusive
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
group by c.status
""")
  List<StatusCount> maintenanceWindowStatusCounts(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses,
      @Param("fromInclusive") Instant fromInclusive,
      @Param("toExclusive") Instant toExclusive);

  /** Current open backlog by department within the same authorized complaint set. */
  @Query(
      """
select c.departmentId as departmentId, d.name as departmentName, count(c.id) as openComplaintCount
from ComplaintEntity c join DepartmentEntity d on d.id = c.departmentId
where c.status in :openStatuses
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId))
group by c.departmentId, d.name
order by d.name
""")
  List<DepartmentBacklogCount> maintenanceOpenBacklogByDepartment(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses);

  /**
   * Complaint aggregate for one Asia/Kolkata month slice; bucket boundaries are supplied as UTC
   * instants.
   */
  @Query(
      """
select count(distinct c.id)
from ComplaintEntity c
where c.createdAt >= :fromInclusive and c.createdAt < :toExclusive
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
""")
  long maintenanceCreatedCountForPeriod(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses,
      @Param("fromInclusive") Instant fromInclusive,
      @Param("toExclusive") Instant toExclusive);

  /**
   * Uses ComplaintEntity.resolvedAt (current resolution event); reopened complaints clear this
   * field.
   */
  @Query(
      """
select count(distinct c.id)
from ComplaintEntity c
where c.resolvedAt is not null and c.resolvedAt >= :fromInclusive and c.resolvedAt < :toExclusive
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
""")
  long maintenanceResolvedCountForPeriod(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses,
      @Param("fromInclusive") Instant fromInclusive,
      @Param("toExclusive") Instant toExclusive);

  /**
   * Exact active category + known location, with building-only fallback solely for missing location
   * references.
   */
  @Query(
      """
select cat.name as categoryName, d.name as departmentName,
       case when l.id is null then 'BUILDING' else 'LOCATION' end as groupingLevel,
       b.name as buildingName, l.label as locationName,
       count(distinct c.id) as complaintCount,
       min(c.createdAt) as firstCreatedAt, max(c.createdAt) as lastCreatedAt
from ComplaintEntity c
join CategoryEntity cat on cat.id = c.categoryId and cat.active = true and cat.departmentId = c.departmentId
join DepartmentEntity d on d.id = c.departmentId and d.active = true
join BuildingEntity b on b.id = c.buildingId and b.active = true
left join LocationEntity l on l.id = c.locationId and l.buildingId = c.buildingId and l.active = true
where c.createdAt >= :fromInclusive and c.createdAt < :toExclusive
  and (l.id is not null or c.locationId is null or c.locationId = '')
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
group by cat.id, cat.name, d.name, b.id, b.name, l.id, l.label
having count(distinct c.id) >= :minimumComplaints
order by count(distinct c.id) desc, cat.name, b.name, l.label
""")
  List<RecurringIssueCount> maintenanceRecurringIssues(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses,
      @Param("fromInclusive") Instant fromInclusive,
      @Param("toExclusive") Instant toExclusive,
      @Param("minimumComplaints") long minimumComplaints);
}
