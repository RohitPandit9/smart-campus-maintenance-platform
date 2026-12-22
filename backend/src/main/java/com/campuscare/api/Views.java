package com.campuscare.api;

import java.time.Instant;
import java.util.*;

public final class Views {
  private Views() {}

  public record UserView(
      String id,
      String name,
      String email,
      String role,
      String departmentId,
      String departmentName,
      String course,
      String studentId,
      String designation,
      String phone,
      String profilePhoto,
      boolean active,
      Instant createdAt,
      Map<String, Boolean> notificationPreferences) {}

  public record AuthView(
      String token, String refreshToken, Instant refreshTokenExpiresAt, UserView user) {}

  public record RefreshView(String token, String refreshToken, Instant refreshTokenExpiresAt) {}

  public record HistoryView(
      String previousStatus, String status, Instant at, String by, String note) {}

  public record CommentView(String id, String userId, String userName, String text, Instant at) {}

  public record UserMini(String id, String name) {}

  public record FeedbackView(Integer rating, String comment, Instant at) {}

  public record ResolutionView(
      String id,
      String note,
      String at,
      String image,
      String verificationStatus,
      Instant verifiedAt,
      FeedbackView feedback) {}

  public record ResolutionHistoryView(
      String id,
      String note,
      String at,
      String image,
      String verificationStatus,
      Instant verifiedAt,
      FeedbackView feedback) {}

  public record FeedbackHistoryView(String resolutionAt, FeedbackView feedback) {}

  public record AssignmentView(
      String assignedAt, UserMini previousStaff, UserMini newStaff, UserMini assignedBy) {}

  public record ComplaintView(
      String id,
      String title,
      String description,
      String category,
      String categoryId,
      String priority,
      String status,
      String buildingId,
      String buildingName,
      String locationId,
      String location,
      String reportedBy,
      String reportedByName,
      String assignedTo,
      String departmentId,
      String departmentName,
      Instant createdAt,
      Instant updatedAt,
      String image,
      Object aiAnalysis,
      List<HistoryView> statusHistory,
      List<CommentView> comments,
      ResolutionView resolution,
      List<AssignmentView> assignmentHistory,
      List<ResolutionHistoryView> resolutionHistory,
      FeedbackView feedback,
      List<FeedbackHistoryView> feedbackHistory) {}

  public record NotificationView(
      String id,
      String title,
      String message,
      String type,
      String relatedComplaintId,
      boolean isRead,
      Instant createdAt) {}
}
