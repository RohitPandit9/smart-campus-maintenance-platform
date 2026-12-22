package com.campuscare.service;

import com.campuscare.domain.NotificationEntity;
import com.campuscare.domain.UserEntity;
import com.campuscare.repository.NotificationRepository;
import com.campuscare.repository.UserRepository;
import java.time.Instant;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Persists user notifications. Design rules: - Dedup: the unique eventKey prevents duplicate
 * notifications for the same event, even if the scheduler or a workflow runs the same path twice. -
 * Reliability: when called inside a complaint transaction the insert is deferred to afterCommit, so
 * a notification failure can never roll back the complaint itself. The deferred write runs in a
 * REQUIRES_NEW transaction because afterCommit executes after the original transaction has
 * committed but while its EntityManager resources are still thread-bound; PROPAGATION_REQUIRED
 * would join the already-committed ghost transaction and silently drop the write. - Preferences:
 * each notification type maps to one of the user's stored preferences.
 */
@Service
public class NotificationService {
  private static final Logger LOG = LoggerFactory.getLogger(NotificationService.class);

  private final NotificationRepository notifications;
  private final UserRepository users;
  private final TransactionTemplate requiresNewTx;

  public NotificationService(
      NotificationRepository notifications,
      UserRepository users,
      PlatformTransactionManager txManager) {
    this.notifications = notifications;
    this.users = users;
    this.requiresNewTx = new TransactionTemplate(txManager);
    this.requiresNewTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
  }

  public void notify(
      String recipientUserId,
      String title,
      String message,
      String type,
      String relatedComplaintId,
      String eventKey) {
    if (recipientUserId == null || eventKey == null) return;
    String safeKey = eventKey.length() > 120 ? eventKey.substring(0, 120) : eventKey;
    Runnable task =
        () -> persist(recipientUserId, title, message, type, relatedComplaintId, safeKey);
    if (TransactionSynchronizationManager.isSynchronizationActive()) {
      TransactionSynchronizationManager.registerSynchronization(
          new TransactionSynchronization() {
            @Override
            public void afterCommit() {
              try {
                task.run();
              } catch (Exception e) {
                // Defense in depth: never let an afterCommit failure propagate
                // to the HTTP layer and turn a committed complaint into a 500.
                LOG.error("afterCommit notification callback failed [eventKey={}]", safeKey, e);
              }
            }
          });
    } else {
      task.run();
    }
  }

  private void persist(
      String recipientUserId,
      String title,
      String message,
      String type,
      String relatedComplaintId,
      String eventKey) {
    try {
      requiresNewTx.executeWithoutResult(
          status -> {
            if (!preferencesAllow(recipientUserId, type)) return;
            NotificationEntity n = new NotificationEntity();
            n.setRecipientUserId(recipientUserId);
            n.setTitle(title);
            n.setMessage(message);
            n.setType(type);
            n.setRelatedComplaintId(relatedComplaintId);
            n.setEventKey(eventKey);
            n.setCreatedAt(Instant.now());
            notifications.saveAndFlush(n);
          });
    } catch (org.springframework.dao.DataIntegrityViolationException duplicate) {
      // Same eventKey already persisted — this is exactly the dedup guarantee we want.
    } catch (Exception e) {
      // Never let a notification failure surface to the caller's business transaction.
      LOG.error(
          "Failed to persist notification [eventKey={}, recipient={}, type={}, complaint={}]",
          eventKey,
          recipientUserId,
          type,
          relatedComplaintId,
          e);
    }
  }

  private boolean preferencesAllow(String userId, String type) {
    Optional<UserEntity> user = users.findById(userId);
    if (user.isEmpty()) return false;
    UserEntity u = user.get();
    if (!u.isActive()) return false;
    return switch (type) {
      case "ASSIGNMENT" -> u.isPrefAssignments();
      case "COMMENT" -> u.isPrefComments();
      case "SLA" -> u.isPrefSlaAlerts();
      default -> u.isPrefComplaintUpdates();
    };
  }
}
