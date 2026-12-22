package com.campuscare.repository;

import com.campuscare.domain.AssignmentHistoryEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssignmentHistoryRepository
    extends JpaRepository<AssignmentHistoryEntity, String> {
  List<AssignmentHistoryEntity> findByComplaintIdOrderByAssignedAtAsc(String complaintId);

  List<AssignmentHistoryEntity> findByComplaintIdInOrderByAssignedAtAsc(
      Collection<String> complaintIds);
}
