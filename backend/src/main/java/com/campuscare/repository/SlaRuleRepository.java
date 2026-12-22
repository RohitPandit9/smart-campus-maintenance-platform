package com.campuscare.repository;

import com.campuscare.domain.SlaRuleEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SlaRuleRepository extends JpaRepository<SlaRuleEntity, String> {
  Optional<SlaRuleEntity> findByPriority(String priority);
}
