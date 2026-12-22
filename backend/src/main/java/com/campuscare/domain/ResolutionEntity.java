package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "complaint_resolutions")
@Getter
@Setter
@NoArgsConstructor
public class ResolutionEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 30)
  private String complaintId;

  @Column(nullable = false, length = 36)
  private String resolvedBy;

  @Column(nullable = false, length = 1200)
  private String note;

  @Column(length = 1000)
  private String evidenceImageUrl;

  @Column(nullable = false, length = 20)
  private String verificationStatus = "PENDING";

  @Column(nullable = false)
  private Instant resolvedAt = Instant.now();

  @Column private Instant verifiedAt;

  @Column(length = 36)
  private String verifiedBy;
}
