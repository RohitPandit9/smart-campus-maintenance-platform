package com.campuscare.service;

import com.campuscare.domain.ComplaintEntity;
import com.campuscare.domain.SlaCycleEntity;
import com.campuscare.domain.SlaRuleEntity;
import com.campuscare.repository.SlaCycleRepository;
import com.campuscare.repository.SlaRuleRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Configurable SLA engine. Business rules enforced here: - Acknowledgement is measured against the
 * first valid assignment in the cycle. - Resolution SLA stops when staff resolves, not when the
 * student verifies. - Reopening opens a brand-new cycle with fresh deadlines (old cycles kept for
 * audit). - Rule hours are snapshotted at cycle start so later rule edits never rewrite history.
 * All arithmetic uses the injected Clock so tests can pin time deterministically.
 */
@Service
public class SlaService {
  private final SlaCycleRepository cycles;
  private final SlaRuleRepository rules;
  private final Clock clock;

  public SlaService(SlaCycleRepository cycles, SlaRuleRepository rules, Clock clock) {
    this.cycles = cycles;
    this.rules = rules;
    this.clock = clock;
  }

  /** Opens cycle 1 at submission; rule hours snapshotted now. */
  @Transactional
  public SlaCycleEntity openInitialCycle(ComplaintEntity complaint) {
    return openCycle(complaint, 1);
  }

  /** Opens a new cycle after a reopen; deadlines restart from now. */
  @Transactional
  public SlaCycleEntity openNewCycle(ComplaintEntity complaint) {
    int next =
        cycles
            .findFirstByComplaintIdOrderByCycleNumberDesc(complaint.getComplaintNumber())
            .map(c -> c.getCycleNumber() + 1)
            .orElse(1);
    return openCycle(complaint, next);
  }

  private SlaCycleEntity openCycle(ComplaintEntity complaint, int cycleNumber) {
    SlaRuleEntity rule =
        rules.findByPriority(complaint.getPriority()).orElseGet(this::fallbackRule);
    Instant now = Instant.now(clock);
    SlaCycleEntity cycle = new SlaCycleEntity();
    cycle.setComplaintId(complaint.getComplaintNumber());
    cycle.setCycleNumber(cycleNumber);
    cycle.setStartedAt(now);
    cycle.setAcknowledgeHours(rule.getAcknowledgeHours());
    cycle.setResolveHours(rule.getResolveHours());
    cycle.setAckDeadlineAt(now.plus(rule.getAcknowledgeHours(), ChronoUnit.HOURS));
    cycle.setResolveDeadlineAt(now.plus(rule.getResolveHours(), ChronoUnit.HOURS));
    return cycles.save(cycle);
  }

  /** Records the first valid assignment; acknowledgement SLA stops here. */
  @Transactional
  public void recordAcknowledgement(ComplaintEntity complaint) {
    currentCycle(complaint)
        .ifPresent(
            cycle -> {
              if (cycle.getAcknowledgedAt() == null) {
                cycle.setAcknowledgedAt(Instant.now(clock));
                cycles.save(cycle);
              }
            });
  }

  /** Records staff resolution; resolution SLA stops here (not at student verification). */
  @Transactional
  public void recordResolution(ComplaintEntity complaint) {
    currentCycle(complaint)
        .ifPresent(
            cycle -> {
              if (cycle.getResolvedAt() == null) {
                cycle.setResolvedAt(Instant.now(clock));
                cycles.save(cycle);
              }
            });
  }

  public Optional<SlaCycleEntity> currentCycle(ComplaintEntity complaint) {
    return cycles.findFirstByComplaintIdOrderByCycleNumberDesc(complaint.getComplaintNumber());
  }

  public Optional<SlaCycleEntity> currentCycleByNumber(String complaintNumber) {
    return cycles.findFirstByComplaintIdOrderByCycleNumberDesc(complaintNumber);
  }

  private SlaRuleEntity fallbackRule() {
    SlaRuleEntity fallback = new SlaRuleEntity();
    fallback.setPriority("DEFAULT");
    fallback.setAcknowledgeHours(8);
    fallback.setResolveHours(72);
    return fallback;
  }
}
