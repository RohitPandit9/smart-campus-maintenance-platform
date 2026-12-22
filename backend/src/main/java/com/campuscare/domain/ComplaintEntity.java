package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "complaints")
@Getter
@Setter
@NoArgsConstructor
public class ComplaintEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, unique = true, length = 30)
  private String complaintNumber;

  @Column(nullable = false, length = 180)
  private String title;

  @Column(nullable = false, length = 1200)
  private String description;

  @Column(nullable = false, length = 36)
  private String categoryId;

  @Column(nullable = false, length = 20)
  private String priority = "MEDIUM";

  @Column(nullable = false, length = 20)
  private String status = "SUBMITTED";

  @Column(nullable = false, length = 36)
  private String buildingId;

  @Column(nullable = false, length = 36)
  private String locationId;

  @Column(nullable = false, length = 36)
  private String reportedBy;

  @Column(length = 36)
  private String assignedTo;

  @Column(nullable = false, length = 36)
  private String departmentId;

  @Column(length = 1000)
  private String imageUrl;

  @Column(length = 100)
  private String aiSuggestedCategory;

  @Column(length = 20)
  private String aiSuggestedPriority;

  @Column(length = 120)
  private String aiSuggestedDepartment;

  @Column(length = 600)
  private String aiSummary;

  @Column private Double aiConfidence;

  @Column(length = 600)
  private String aiCategoryExplanation;

  @Column(length = 600)
  private String aiPriorityExplanation;

  @Column(nullable = false)
  private boolean aiReviewRequired;

  @Column(length = 300)
  private String aiFallbackReason;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  @Column(nullable = false)
  private Instant updatedAt = Instant.now();

  @Column private Instant resolvedAt;
}
