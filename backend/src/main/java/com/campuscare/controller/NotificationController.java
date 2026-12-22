package com.campuscare.controller;

import com.campuscare.api.*;
import com.campuscare.domain.NotificationEntity;
import com.campuscare.repository.NotificationRepository;
import com.campuscare.security.CurrentUser;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
  private final NotificationRepository repo;

  public NotificationController(NotificationRepository r) {
    repo = r;
  }

  /**
   * Plain list when no page parameter is given (existing frontend contract); pass page=0&size=n for
   * a paginated envelope.
   */
  @GetMapping
  ApiEnvelope<?> all(
      @RequestParam(required = false) Integer page, @RequestParam(defaultValue = "20") int size) {
    String uid = CurrentUser.id();
    if (page == null)
      return ApiEnvelope.ok(
          repo.findByRecipientUserIdOrderByCreatedAtDesc(uid).stream().map(this::view).toList());
    int safeSize = Math.max(1, Math.min(size, 100));
    org.springframework.data.domain.Page<NotificationEntity> p =
        repo.findByRecipientUserId(
            uid, org.springframework.data.domain.PageRequest.of(Math.max(0, page), safeSize));
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("content", p.getContent().stream().map(this::view).toList());
    m.put("page", p.getNumber());
    m.put("size", p.getSize());
    m.put("totalElements", p.getTotalElements());
    m.put("totalPages", p.getTotalPages());
    return ApiEnvelope.ok(m);
  }

  @GetMapping("/unread-count")
  ApiEnvelope<?> count() {
    return ApiEnvelope.ok(
        Map.of("count", repo.countByRecipientUserIdAndIsReadFalse(CurrentUser.id())));
  }

  @PatchMapping("/{id}/read")
  ApiEnvelope<?> read(@PathVariable String id) {
    NotificationEntity n = owned(id);
    n.setRead(true);
    return ApiEnvelope.ok(view(repo.save(n)));
  }

  @PostMapping("/read-all")
  ApiEnvelope<?> readAll() {
    repo.findByRecipientUserIdOrderByCreatedAtDesc(CurrentUser.id())
        .forEach(
            n -> {
              n.setRead(true);
              repo.save(n);
            });
    return ApiEnvelope.ok(Map.of("updated", true));
  }

  @DeleteMapping("/{id}")
  ApiEnvelope<?> delete(@PathVariable String id) {
    repo.delete(owned(id));
    return ApiEnvelope.ok(Map.of("deleted", true));
  }

  private NotificationEntity owned(String id) {
    NotificationEntity n =
        repo.findById(id).orElseThrow(() -> new NoSuchElementException("Notification not found"));
    if (!n.getRecipientUserId().equals(CurrentUser.id()))
      throw new org.springframework.security.access.AccessDeniedException("Not your notification");
    return n;
  }

  private Views.NotificationView view(NotificationEntity n) {
    return new Views.NotificationView(
        n.getId(),
        n.getTitle(),
        n.getMessage(),
        n.getType(),
        n.getRelatedComplaintId(),
        n.isRead(),
        n.getCreatedAt());
  }
}
