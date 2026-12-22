package com.campuscare.repository;

import com.campuscare.domain.ComplaintCommentEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComplaintCommentRepository extends JpaRepository<ComplaintCommentEntity, String> {
  List<ComplaintCommentEntity> findByComplaintIdOrderByCreatedAtAsc(String complaintId);

  List<ComplaintCommentEntity> findByComplaintIdInOrderByCreatedAtAsc(
      Collection<String> complaintIds);
}
