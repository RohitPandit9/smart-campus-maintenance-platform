package com.campuscare.controller;

import com.campuscare.api.ApiEnvelope;
import com.campuscare.domain.ComplaintEntity;
import com.campuscare.repository.ComplaintRepository;
import com.campuscare.security.CurrentUser;
import com.campuscare.service.ComplaintService;
import com.campuscare.service.ImageStorage;
import java.io.IOException;
import java.util.Map;
import java.util.NoSuchElementException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * Authenticated multipart image upload attached to a complaint the caller owns. Only the image
 * reference is stored in MySQL.
 */
@RestController
@RequestMapping("/api/complaints")
public class FileUploadController {

  private final ImageStorage storage;
  private final ComplaintRepository complaints;
  private final ComplaintService complaintService;

  public FileUploadController(
      ImageStorage storage, ComplaintRepository complaints, ComplaintService complaintService) {
    this.storage = storage;
    this.complaints = complaints;
    this.complaintService = complaintService;
  }

  @PostMapping("/{id}/attachments")
  public ApiEnvelope<Map<String, Object>> upload(
      @PathVariable String id, @RequestParam("file") MultipartFile file) throws IOException {
    ComplaintEntity c =
        complaints
            .findByComplaintNumber(id)
            .orElseThrow(() -> new NoSuchElementException("Complaint " + id + " not found."));
    // Ownership: only the reporting student may attach an image to their complaint.
    if (!"STUDENT".equals(CurrentUser.role()) || !c.getReportedBy().equals(CurrentUser.id())) {
      throw new org.springframework.security.access.AccessDeniedException(
          "Only the reporting student can attach files to this complaint.");
    }
    if (file.isEmpty()) throw new IllegalArgumentException("File is empty.");
    String url =
        storage.storeBytes(file.getBytes(), file.getContentType(), "campuscare/complaints");
    c.setImageUrl(url);
    complaints.save(c);
    return ApiEnvelope.ok("Image uploaded", Map.of("imageUrl", url));
  }
}
