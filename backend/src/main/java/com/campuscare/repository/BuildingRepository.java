package com.campuscare.repository;

import com.campuscare.domain.BuildingEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BuildingRepository extends JpaRepository<BuildingEntity, String> {
  java.util.Optional<BuildingEntity> findByNameIgnoreCase(String name);
}
