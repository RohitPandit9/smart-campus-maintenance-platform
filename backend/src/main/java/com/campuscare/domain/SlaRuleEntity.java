package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "sla_rules")
@Getter
@Setter
@NoArgsConstructor
public class SlaRuleEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, unique = true, length = 20)
  private String priority;

  @Column(nullable = false)
  private Integer acknowledgeHours;

  @Column(nullable = false)
  private Integer resolveHours;

  @Column(nullable = false)
  private Instant updatedAt = Instant.now();
}
