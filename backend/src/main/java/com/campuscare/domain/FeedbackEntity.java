package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "complaint_feedback")
@Getter
@Setter
@NoArgsConstructor
public class FeedbackEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 30)
  private String complaintId;

  @Column(nullable = false, length = 36)
  private String resolutionId;

  @Column(nullable = false, length = 36)
  private String studentId;

  @Column(nullable = false)
  private Integer rating;

  @Column(length = 1000)
  private String comment;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();
}
