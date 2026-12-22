package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class UserEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 100)
  private String name;

  @Column(nullable = false, unique = true, length = 190)
  private String email;

  @Column(nullable = false, length = 100)
  private String passwordHash;

  @Column(nullable = false, length = 20)
  private String role;

  @Column(length = 36)
  private String departmentId;

  @Column(length = 120)
  private String course;

  @Column(length = 120)
  private String designation;

  @Column(length = 30)
  private String studentId;

  @Column(length = 30)
  private String phone;

  @Column(columnDefinition = "TEXT")
  private String profilePhoto;

  @Column(nullable = false)
  private boolean active = true;

  @Column(nullable = false)
  private boolean prefComplaintUpdates = true;

  @Column(nullable = false)
  private boolean prefAssignments = true;

  @Column(nullable = false)
  private boolean prefComments = true;

  @Column(nullable = false)
  private boolean prefSlaAlerts = true;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  @Column(nullable = false)
  private Instant updatedAt = Instant.now();
}
