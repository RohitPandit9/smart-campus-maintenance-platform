package com.campuscare.repository;

import com.campuscare.domain.CategoryEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<CategoryEntity, String> {
  List<CategoryEntity> findByDepartmentId(String departmentId);

  List<CategoryEntity> findByActiveTrue();

  long countByDepartmentId(String departmentId);

  long countByDepartmentIdAndActiveTrue(String departmentId);

  java.util.Optional<CategoryEntity> findByNameIgnoreCase(String name);
}
