package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One immutable SLA cycle per complaint lifetime. A new cycle is opened when a complaint is
 * submitted and again each time it is reopened. Rule hours are copied from the SLA rule at cycle
 * start so later rule edits never rewrite historical deadlines.
 */
@Entity
@Table(name = "sla_cycles")
@Getter
@Setter
@NoArgsConstructor
public class SlaCycleEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 30)
  private String complaintId;

  @Column(nullable = false)
  private Integer cycleNumber;

  @Column(nullable = false)
  private Instant startedAt;

  /** Snapshot of the rule in force when the cycle started. */
  @Column(nullable = false)
  private Integer acknowledgeHours;

  @Column(nullable = false)
  private Integer resolveHours;

  @Column(nullable = false)
  private Instant ackDeadlineAt;

  @Column(nullable = false)
  private Instant resolveDeadlineAt;

  /** First valid assignment in this cycle; acknowledgement SLA stops here. */
  @Column private Instant acknowledgedAt;

  /** Staff resolution time; resolution SLA stops here, not at student verification. */
  @Column private Instant resolvedAt;

  @Column(nullable = false)
  private boolean ackBreached;

  @Column(nullable = false)
  private boolean resolveBreached;
}
