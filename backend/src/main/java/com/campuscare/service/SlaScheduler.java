package com.campuscare.service;

import com.campuscare.domain.ComplaintEntity;
import com.campuscare.domain.SlaCycleEntity;
import com.campuscare.repository.ComplaintRepository;
import com.campuscare.repository.SlaCycleRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodic SLA monitor. Finds cycles approaching or past their acknowledgement and resolution
 * deadlines, marks breach flags on the cycle, and raises notifications.
 *
 * <p>Reliability: - Duplicate breach notifications are prevented by the notification eventKey
 * (unique constraint) and by the cycle's breach flags. - The job is disabled when
 * campuscare.sla.scheduler-enabled=false (used in tests). - All times come from the injected Clock
 * so tests can pin time deterministically.
 *
 * <p>Deployment note: with multiple app instances each instance runs this job; the notification
 * eventKey keeps alerts idempotent, but running more than one instance needs a distributed lock
 * (e.g. ShedLock) which is deferred.
 */
@Component
public class SlaScheduler {

  /** Window before a deadline in which we raise an "approaching" warning. */
  static final Duration APPROACHING_WINDOW = Duration.ofHours(4);

  private final SlaCycleRepository cycles;
  private final ComplaintRepository complaints;
  private final NotificationService notifications;
  private final Clock clock;
  private final boolean enabled;

  public SlaScheduler(
      SlaCycleRepository cycles,
      ComplaintRepository complaints,
      NotificationService notifications,
      Clock clock,
      @Value("${campuscare.sla.scheduler-enabled:true}") boolean enabled) {
    this.cycles = cycles;
    this.complaints = complaints;
    this.notifications = notifications;
    this.clock = clock;
    this.enabled = enabled;
  }

  /** Entry point used by @Scheduled and by tests. Runs the full scan once. */
  @Scheduled(
      fixedDelayString = "${campuscare.sla.scan-interval-ms:60000}",
      initialDelayString = "${campuscare.sla.scan-interval-ms:60000}")
  public void runScan() {
    if (!enabled) return;
    scanAt(Instant.now(clock));
  }

  /** Deterministic scan at a fixed moment; exposed for tests. */
  public void scanAt(Instant now) {
    // Resolution breaches: still unresolved and past the resolution deadline.
    for (SlaCycleEntity cycle : cycles.findByResolvedAtIsNullAndResolveDeadlineAtBefore(now)) {
      boolean firstBreach = !cycle.isResolveBreached();
      cycle.setResolveBreached(true);
      cycles.save(cycle);
      if (firstBreach) {
        complaintFor(cycle)
            .ifPresent(
                c ->
                    notifyOwners(
                        c,
                        cycle,
                        "Resolution SLA breached",
                        c.getComplaintNumber()
                            + " exceeded its "
                            + cycle.getResolveHours()
                            + "-hour resolution target.",
                        "sla:resolution-breached:" + cycle.getId()));
      }
    }

    // Acknowledgement breaches: not yet acknowledged and past the acknowledgement deadline.
    for (SlaCycleEntity cycle : cycles.findByAcknowledgedAtIsNullAndAckDeadlineAtBefore(now)) {
      boolean firstBreach = !cycle.isAckBreached();
      cycle.setAckBreached(true);
      cycles.save(cycle);
      if (firstBreach) {
        complaintFor(cycle)
            .ifPresent(
                c ->
                    notifyOwners(
                        c,
                        cycle,
                        "Acknowledgement SLA breached",
                        c.getComplaintNumber()
                            + " exceeded its "
                            + cycle.getAcknowledgeHours()
                            + "-hour acknowledgement target.",
                        "sla:acknowledgement-breached:" + cycle.getId()));
      }
    }

    // Approaching-deadline warnings (resolution only; acknowledgement warnings follow the same
    // window).
    Instant approachCutoff = now.plus(APPROACHING_WINDOW);
    for (SlaCycleEntity cycle :
        cycles.findByResolvedAtIsNullAndResolveDeadlineAtBefore(approachCutoff)) {
      if (cycle.isResolveBreached()) continue; // already past deadline; breach path owns it
      complaintFor(cycle)
          .ifPresent(
              c ->
                  notifyOwners(
                      c,
                      cycle,
                      "Resolution deadline approaching",
                      c.getComplaintNumber() + " is approaching its resolution deadline.",
                      "sla:resolution-approaching:" + cycle.getId()));
    }
    for (SlaCycleEntity cycle :
        cycles.findByAcknowledgedAtIsNullAndAckDeadlineAtBefore(approachCutoff)) {
      if (cycle.isAckBreached()) continue;
      complaintFor(cycle)
          .ifPresent(
              c ->
                  notifyOwners(
                      c,
                      cycle,
                      "Acknowledgement deadline approaching",
                      c.getComplaintNumber() + " is approaching its acknowledgement deadline.",
                      "sla:acknowledgement-approaching:" + cycle.getId()));
    }
  }

  private Optional<ComplaintEntity> complaintFor(SlaCycleEntity cycle) {
    return complaints.findByComplaintNumber(cycle.getComplaintId());
  }

  /** Alerts admins and (when assigned) the responsible staff member. */
  private void notifyOwners(
      ComplaintEntity complaint,
      SlaCycleEntity cycle,
      String title,
      String message,
      String eventKeyBase) {
    notifications.notify(
        complaint.getReportedBy(),
        title,
        message,
        "SLA",
        complaint.getComplaintNumber(),
        eventKeyBase + ":reporter");
    if (complaint.getAssignedTo() != null) {
      notifications.notify(
          complaint.getAssignedTo(),
          title,
          message,
          "SLA",
          complaint.getComplaintNumber(),
          eventKeyBase + ":assignee");
    }
  }
}
