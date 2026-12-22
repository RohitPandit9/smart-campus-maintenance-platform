package com.campuscare.controller;

import com.campuscare.api.*;
import com.campuscare.service.ComplaintCreationService;
import com.campuscare.service.ComplaintService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/complaints")
public class ComplaintController {
  private final ComplaintService service;
  private final ComplaintCreationService creation;

  public ComplaintController(ComplaintService s, ComplaintCreationService c) {
    service = s;
    creation = c;
  }

  /**
   * Plain list when no page parameter is given (existing frontend contract); pass page=0&size=n for
   * a paginated envelope.
   */
  @GetMapping("/my")
  public ApiEnvelope<?> mine(
      @RequestParam(required = false) String search,
      @RequestParam(required = false) String status,
      @RequestParam(required = false) String categoryId,
      @RequestParam(required = false) String priority,
      @RequestParam(required = false) String from,
      @RequestParam(required = false) String to,
      @RequestParam(required = false) String sortBy,
      @RequestParam(required = false) String sortDir,
      @RequestParam(required = false) Integer page,
      @RequestParam(defaultValue = "20") int size) {
    if (page == null) return ApiEnvelope.ok(service.my());
    return ApiEnvelope.ok(
        service.myPage(
            search, status, categoryId, priority, from, to, sortBy, sortDir, page, size));
  }

  @GetMapping
  public ApiEnvelope<?> all(
      @RequestParam(required = false) String search,
      @RequestParam(required = false) String status,
      @RequestParam(required = false) String categoryId,
      @RequestParam(required = false) String departmentId,
      @RequestParam(required = false) String buildingId,
      @RequestParam(defaultValue = "false") boolean includeAssignmentCounts,
      @RequestParam(required = false) String priority,
      @RequestParam(required = false) String from,
      @RequestParam(required = false) String to,
      @RequestParam(required = false) String sortBy,
      @RequestParam(required = false) String sortDir,
      @RequestParam(required = false) Integer page,
      @RequestParam(defaultValue = "20") int size) {
    if (page == null) return ApiEnvelope.ok(service.all());
    return ApiEnvelope.ok(
        service.allPage(
            search,
            status,
            categoryId,
            departmentId,
            priority,
            from,
            to,
            sortBy,
            sortDir,
            page,
            size,
            buildingId,
            includeAssignmentCounts));
  }

  @GetMapping("/{id}")
  public ApiEnvelope<Views.ComplaintView> get(@PathVariable String id) {
    return ApiEnvelope.ok(service.get(id));
  }

  @PostMapping
  public ApiEnvelope<Views.ComplaintView> create(@Valid @RequestBody Requests.ComplaintCreate r) {
    return ApiEnvelope.ok("Complaint submitted", creation.create(r));
  }

  @PatchMapping("/{id}/status")
  public ApiEnvelope<Views.ComplaintView> status(
      @PathVariable String id, @Valid @RequestBody Requests.StatusChange r) {
    return ApiEnvelope.ok(service.updateStatus(id, r));
  }

  @PostMapping("/{id}/comments")
  public ApiEnvelope<Views.ComplaintView> comment(
      @PathVariable String id, @Valid @RequestBody Requests.CommentCreate r) {
    return ApiEnvelope.ok(service.comment(id, r));
  }

  @PostMapping("/{id}/assignments")
  public ApiEnvelope<Views.ComplaintView> assign(
      @PathVariable String id, @Valid @RequestBody Requests.Assign r) {
    return ApiEnvelope.ok(service.assign(id, r));
  }

  @PostMapping("/{id}/claim")
  public ApiEnvelope<Views.ComplaintView> claim(@PathVariable String id) {
    return ApiEnvelope.ok(service.claim(id));
  }

  @PatchMapping("/{id}")
  public ApiEnvelope<Views.ComplaintView> priority(
      @PathVariable String id, @RequestBody Requests.PriorityPatch r) {
    return ApiEnvelope.ok(service.priority(id, r));
  }

  @PostMapping("/{id}/resolution")
  public ApiEnvelope<Views.ComplaintView> resolve(
      @PathVariable String id, @Valid @RequestBody Requests.Resolve r) {
    return ApiEnvelope.ok(service.resolve(id, r));
  }

  @PostMapping("/{id}/reopen")
  public ApiEnvelope<Views.ComplaintView> reopen(
      @PathVariable String id, @Valid @RequestBody Requests.Reopen r) {
    return ApiEnvelope.ok(service.reopen(id, r));
  }

  @PostMapping("/{id}/withdraw")
  public ApiEnvelope<Views.ComplaintView> withdraw(
      @PathVariable String id, @Valid @RequestBody Requests.Withdraw request) {
    return ApiEnvelope.ok(service.withdraw(id, request));
  }

  @PostMapping("/{id}/verify")
  public ApiEnvelope<Views.ComplaintView> verify(@PathVariable String id) {
    return ApiEnvelope.ok(service.verify(id));
  }

  @PostMapping("/{id}/reject")
  public ApiEnvelope<Views.ComplaintView> reject(
      @PathVariable String id, @Valid @RequestBody Requests.Reject r) {
    return ApiEnvelope.ok(service.reject(id, r));
  }

  @PostMapping("/{id}/feedback")
  public ApiEnvelope<Views.ComplaintView> feedback(
      @PathVariable String id, @Valid @RequestBody Requests.Feedback r) {
    return ApiEnvelope.ok(service.addFeedback(id, r));
  }
}
