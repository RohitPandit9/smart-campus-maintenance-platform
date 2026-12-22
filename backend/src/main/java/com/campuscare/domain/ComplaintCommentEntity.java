package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "complaint_comments")
@Getter
@Setter
@NoArgsConstructor
public class ComplaintCommentEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 30)
  private String complaintId;

  @Column(nullable = false, length = 36)
  private String userId;

  @Column(nullable = false, length = 1200)
  private String text;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();
}
