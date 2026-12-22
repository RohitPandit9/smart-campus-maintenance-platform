package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "complaint_status_history")
@Getter
@Setter
@NoArgsConstructor
public class ComplaintHistoryEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 30)
  private String complaintId;

  /** Status before the transition; null only for the initial SUBMITTED entry. */
  @Column(length = 20)
  private String previousStatus;

  @Column(nullable = false, length = 20)
  private String status;

  @Column(nullable = false, length = 36)
  private String changedBy;

  @Column(length = 500)
  private String note;

  @Column(nullable = false)
  private Instant changedAt = Instant.now();
}
