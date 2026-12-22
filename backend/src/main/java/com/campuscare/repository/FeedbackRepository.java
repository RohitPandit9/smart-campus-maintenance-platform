package com.campuscare.repository;

import com.campuscare.domain.FeedbackEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedbackRepository extends JpaRepository<FeedbackEntity, String> {
  List<FeedbackEntity> findByComplaintIdOrderByCreatedAtDesc(String complaintId);

  List<FeedbackEntity> findByComplaintIdIn(Collection<String> complaintIds);

  Optional<FeedbackEntity> findFirstByResolutionIdAndStudentId(
      String resolutionId, String studentId);
}
