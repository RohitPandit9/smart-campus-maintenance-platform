package com.campuscare.repository;

import com.campuscare.domain.ResolutionEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResolutionRepository extends JpaRepository<ResolutionEntity, String> {
  Optional<ResolutionEntity> findByEvidenceImageUrl(String url);

  List<ResolutionEntity> findByComplaintIdOrderByResolvedAtAsc(String complaintId);

  List<ResolutionEntity> findByComplaintIdInOrderByResolvedAtAsc(Collection<String> complaintIds);

  Optional<ResolutionEntity> findFirstByComplaintIdOrderByResolvedAtDesc(String complaintId);
}
