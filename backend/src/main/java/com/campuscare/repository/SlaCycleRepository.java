package com.campuscare.repository;

import com.campuscare.domain.SlaCycleEntity;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SlaCycleRepository extends JpaRepository<SlaCycleEntity, String> {

  interface CurrentSlaMetrics {
    Long getCurrentlyTracked();

    Long getApproachingAcknowledgement();

    Long getApproachingResolution();

    Long getBreachedAcknowledgement();

    Long getBreachedResolution();

    Long getCurrentlyOverdue();
  }

  interface HistoricalBreachMetrics {
    Long getAcknowledgementBreaches();

    Long getResolutionBreaches();
  }

  interface HistoricalResolutionMetrics {
    Long getResolvedWithinSla();

    Long getResolvedOutsideSla();

    Double getAverageResolutionMicros();
  }

  Optional<SlaCycleEntity> findFirstByComplaintIdOrderByCycleNumberDesc(String complaintId);

  List<SlaCycleEntity> findByComplaintIdOrderByCycleNumberAsc(String complaintId);

  /** Open cycles (no resolution yet) whose resolution deadline is at or before the cutoff. */
  @Query(
      "select s from SlaCycleEntity s where s.resolvedAt is null and s.resolveDeadlineAt < ?1 and"
          + " not exists (select c.id from ComplaintEntity c where c.complaintNumber ="
          + " s.complaintId and c.status = 'WITHDRAWN')")
  List<SlaCycleEntity> findByResolvedAtIsNullAndResolveDeadlineAtBefore(Instant cutoff);

  /**
   * Open cycles (not yet acknowledged) whose acknowledgement deadline is at or before the cutoff.
   */
  @Query(
      "select s from SlaCycleEntity s where s.acknowledgedAt is null and s.ackDeadlineAt < ?1 and"
          + " not exists (select c.id from ComplaintEntity c where c.complaintNumber ="
          + " s.complaintId and c.status = 'WITHDRAWN')")
  List<SlaCycleEntity> findByAcknowledgedAtIsNullAndAckDeadlineAtBefore(Instant cutoff);

  /**
   * One latest unresolved cycle per currently open complaint; all conditional counts are
   * complaint-level.
   */
  @Query(
      """
select count(distinct s.id) as currentlyTracked,
       count(distinct case when s.acknowledgedAt is null and s.ackBreached = false
           and s.ackDeadlineAt > :now and s.ackDeadlineAt <= :approachUntil then c.complaintNumber end)
           as approachingAcknowledgement,
       count(distinct case when s.resolveBreached = false
           and s.resolveDeadlineAt > :now and s.resolveDeadlineAt <= :approachUntil then c.complaintNumber end)
           as approachingResolution,
       count(distinct case when s.ackBreached = true
           or (s.acknowledgedAt is not null and s.acknowledgedAt > s.ackDeadlineAt)
           or (s.acknowledgedAt is null and s.ackDeadlineAt < :now) then c.complaintNumber end)
           as breachedAcknowledgement,
       count(distinct case when s.resolveBreached = true or s.resolveDeadlineAt < :now
           then c.complaintNumber end) as breachedResolution,
       count(distinct case when (s.acknowledgedAt is null and s.ackDeadlineAt < :now)
           or s.resolveDeadlineAt < :now then c.complaintNumber end) as currentlyOverdue
from SlaCycleEntity s join ComplaintEntity c on c.complaintNumber = s.complaintId
where c.status in :openStatuses and s.resolvedAt is null
  and s.cycleNumber = (select max(s2.cycleNumber) from SlaCycleEntity s2 where s2.complaintId = c.complaintNumber)
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
""")
  CurrentSlaMetrics currentMaintenanceSlaMetrics(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses,
      @Param("now") Instant now,
      @Param("approachUntil") Instant approachUntil);

  /**
   * Open complaints whose latest cycle is absent or already closed are surfaced as incomplete data.
   */
  @Query(
      """
select count(c.id) from ComplaintEntity c
where c.status in :openStatuses
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
  and not exists (select s.id from SlaCycleEntity s where s.complaintId = c.complaintNumber
       and s.cycleNumber = (select max(s2.cycleNumber) from SlaCycleEntity s2 where s2.complaintId = c.complaintNumber)
       and s.resolvedAt is null)
""")
  long countOpenComplaintsWithoutCurrentSlaCycle(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses);

  /**
   * Breach dates are represented by the immutable SLA deadline; the schema has no breach-recorded
   * timestamp.
   */
  @Query(
      """
select coalesce(sum(case when s.ackDeadlineAt >= :fromInclusive and s.ackDeadlineAt < :toExclusive
           and (s.ackBreached = true or (s.acknowledgedAt is not null and s.acknowledgedAt > s.ackDeadlineAt)
                or (s.acknowledgedAt is null and s.ackDeadlineAt < :now)) then 1 else 0 end), 0)
           as acknowledgementBreaches,
       coalesce(sum(case when s.resolveDeadlineAt >= :fromInclusive and s.resolveDeadlineAt < :toExclusive
           and (s.resolveBreached = true or (s.resolvedAt is not null and s.resolvedAt > s.resolveDeadlineAt)
                or (s.resolvedAt is null and s.resolveDeadlineAt < :now)) then 1 else 0 end), 0)
           as resolutionBreaches
from SlaCycleEntity s join ComplaintEntity c on c.complaintNumber = s.complaintId
where ((s.ackDeadlineAt >= :fromInclusive and s.ackDeadlineAt < :toExclusive)
       or (s.resolveDeadlineAt >= :fromInclusive and s.resolveDeadlineAt < :toExclusive))
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
""")
  HistoricalBreachMetrics maintenanceHistoricalBreachMetrics(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses,
      @Param("fromInclusive") Instant fromInclusive,
      @Param("toExclusive") Instant toExclusive,
      @Param("now") Instant now);

  /**
   * Completed-cycle metrics are filtered by resolution time and use each cycle's snapshotted
   * deadline.
   */
  @Query(
      value =
          """
select coalesce(sum(case when s.resolved_at <= s.resolve_deadline_at then 1 else 0 end), 0) as resolvedWithinSla,
       coalesce(sum(case when s.resolved_at > s.resolve_deadline_at then 1 else 0 end), 0) as resolvedOutsideSla,
       avg(timestampdiff(MICROSECOND, s.started_at, s.resolved_at)) as averageResolutionMicros
from sla_cycles s join complaints c on c.complaint_number = s.complaint_id
where s.resolved_at >= :fromInclusive and s.resolved_at < :toExclusive
  and (:staffId is null or c.assigned_to = :staffId
       or (c.assigned_to is null and c.department_id = :departmentId and c.status in (:openStatuses)))
""",
      nativeQuery = true)
  HistoricalResolutionMetrics maintenanceHistoricalResolutionMetrics(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses,
      @Param("fromInclusive") Instant fromInclusive,
      @Param("toExclusive") Instant toExclusive);

  /**
   * Closed complaints resolved in the window but with no completed latest cycle are not called
   * compliant.
   */
  @Query(
      """
select count(c.id) from ComplaintEntity c
where c.status in :closedStatuses and c.resolvedAt >= :fromInclusive and c.resolvedAt < :toExclusive
  and (:staffId is null or c.assignedTo = :staffId
       or (c.assignedTo is null and c.departmentId = :departmentId and c.status in :openStatuses))
  and not exists (select s.id from SlaCycleEntity s where s.complaintId = c.complaintNumber
       and s.cycleNumber = (select max(s2.cycleNumber) from SlaCycleEntity s2 where s2.complaintId = c.complaintNumber)
       and s.resolvedAt is not null)
""")
  long countCompletedComplaintsWithoutSlaCycleInWindow(
      @Param("staffId") String staffId,
      @Param("departmentId") String departmentId,
      @Param("openStatuses") Collection<String> openStatuses,
      @Param("closedStatuses") Collection<String> closedStatuses,
      @Param("fromInclusive") Instant fromInclusive,
      @Param("toExclusive") Instant toExclusive);
}
