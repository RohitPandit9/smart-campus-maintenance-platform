package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "complaint_assignments")
@Getter
@Setter
@NoArgsConstructor
public class AssignmentHistoryEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 30)
  private String complaintId;

  @Column(nullable = false, length = 36)
  private String assignedBy;

  @Column(nullable = false, length = 36)
  private String staffId;

  @Column(nullable = false, length = 36)
  private String departmentId;

  @Column(nullable = false)
  private Instant assignedAt = Instant.now();

  @Column(length = 300)
  private String note;
}
