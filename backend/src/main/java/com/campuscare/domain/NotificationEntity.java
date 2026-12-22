package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "notifications")
@Getter
@Setter
@NoArgsConstructor
public class NotificationEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 36)
  private String recipientUserId;

  @Column(nullable = false, length = 180)
  private String title;

  @Column(nullable = false, length = 1000)
  private String message;

  @Column(nullable = false, length = 30)
  private String type;

  @Column(length = 30)
  private String relatedComplaintId;

  @Column(nullable = false)
  private boolean isRead = false;

  @Column(nullable = false, unique = true, length = 120)
  private String eventKey;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();
}
