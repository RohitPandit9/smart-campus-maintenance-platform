package com.campuscare.repository;

import com.campuscare.domain.DepartmentEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DepartmentRepository extends JpaRepository<DepartmentEntity, String> {
  java.util.List<DepartmentEntity> findByActiveTrue();

  java.util.Optional<DepartmentEntity> findByNameIgnoreCase(String name);
}
