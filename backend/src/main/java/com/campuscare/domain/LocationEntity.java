package com.campuscare.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "locations",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uq_locations_building_block_floor_room",
            columnNames = {"building_id", "block_name", "floor", "room"}))
@Getter
@Setter
@NoArgsConstructor
public class LocationEntity {
  @Id
  @Column(length = 36)
  private String id = UUID.randomUUID().toString();

  @Column(nullable = false, length = 36)
  private String buildingId;

  @Column(length = 40)
  private String blockName;

  @Column(length = 40)
  private String floor;

  @Column(length = 120)
  private String room;

  @Column(nullable = false, length = 220)
  private String label;

  @Column(columnDefinition = "TEXT")
  private String description;

  @Column(nullable = false)
  private boolean active = true;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  @Column(nullable = false)
  private Instant updatedAt = Instant.now();
}
