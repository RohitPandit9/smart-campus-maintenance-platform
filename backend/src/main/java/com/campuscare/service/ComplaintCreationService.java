package com.campuscare.service;

import com.campuscare.api.Requests;
import com.campuscare.api.Views;
import com.campuscare.security.CurrentUser;
import org.springframework.stereotype.Service;

/** Persist an optional server-side preview without triggering inference on submit. */
@Service
public class ComplaintCreationService {
  private final ComplaintPreviewService previews;
  private final ComplaintService complaints;

  public ComplaintCreationService(ComplaintPreviewService previews, ComplaintService complaints) {
    this.previews = previews;
    this.complaints = complaints;
  }

  public Views.ComplaintView create(Requests.ComplaintCreate request) {
    if (!"STUDENT".equals(CurrentUser.role())) {
      throw new org.springframework.security.access.AccessDeniedException("STUDENT role required.");
    }
    // Only the presence of the existing aiAnalysis property signals a preview.
    var triage =
        request.aiAnalysis() == null ? null : previews.find(request.title(), request.description());
    return complaints.persist(request, triage);
  }
}
