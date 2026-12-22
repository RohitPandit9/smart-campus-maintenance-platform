package com.campuscare.repository;

import com.campuscare.domain.LocationEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LocationRepository extends JpaRepository<LocationEntity, String> {
  List<LocationEntity> findByBuildingId(String buildingId);

  long countByBuildingIdAndActiveTrue(String buildingId);

  java.util.Optional<LocationEntity>
      findByBuildingIdAndBlockNameIgnoreCaseAndFloorIgnoreCaseAndRoomIgnoreCase(
          String buildingId, String blockName, String floor, String room);
}
