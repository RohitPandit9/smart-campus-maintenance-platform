package com.campuscare.repository;

import com.campuscare.domain.NotificationEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<NotificationEntity, String> {
  List<NotificationEntity> findByRecipientUserIdOrderByCreatedAtDesc(String recipientUserId);

  long countByRecipientUserIdAndIsReadFalse(String recipientUserId);

  org.springframework.data.domain.Page<NotificationEntity> findByRecipientUserId(
      String recipientUserId, org.springframework.data.domain.Pageable pageable);

  boolean existsByEventKey(String eventKey);
}
