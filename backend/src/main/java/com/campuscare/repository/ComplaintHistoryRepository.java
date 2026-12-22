package com.campuscare.repository;

import com.campuscare.domain.ComplaintHistoryEntity;
import java.util.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComplaintHistoryRepository extends JpaRepository<ComplaintHistoryEntity, String> {
  List<ComplaintHistoryEntity> findByComplaintIdOrderByChangedAtAsc(String complaintId);

  List<ComplaintHistoryEntity> findByComplaintIdInOrderByChangedAtAsc(
      Collection<String> complaintIds);

  List<ComplaintHistoryEntity> findByComplaintIdInAndStatusOrderByChangedAtAsc(
      Collection<String> complaintIds, String status);

  List<ComplaintHistoryEntity> findByComplaintIdInOrderByChangedAtDesc(
      Collection<String> complaintIds, Pageable pageable);

  List<ComplaintHistoryEntity> findAllByOrderByChangedAtDesc(Pageable pageable);
}
