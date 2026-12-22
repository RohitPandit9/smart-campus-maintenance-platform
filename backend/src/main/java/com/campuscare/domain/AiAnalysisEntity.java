package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "ai_analyses")
@Getter
@Setter
@NoArgsConstructor
public class AiAnalysisEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 30)
  private String complaintId;

  @Column(nullable = false, length = 36)
  private String requestedBy;

  @Column(nullable = false, length = 50)
  private String provider;

  @Column(nullable = false, length = 100)
  private String model;

  @Column(columnDefinition = "TEXT")
  private String inputSummary;

  @Column(columnDefinition = "TEXT")
  private String resultJson;

  @Column(nullable = false)
  private Double confidence = 0.0;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();
}
