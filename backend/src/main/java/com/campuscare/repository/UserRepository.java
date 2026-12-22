package com.campuscare.repository;

import com.campuscare.domain.UserEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<UserEntity, String> {
  Optional<UserEntity> findByProfilePhoto(String url);

  Optional<UserEntity> findByEmailIgnoreCase(String email);

  List<UserEntity> findByRoleOrderByNameAsc(String role);

  Optional<UserEntity> findByStudentId(String studentId);
}
