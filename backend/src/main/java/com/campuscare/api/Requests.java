package com.campuscare.api;

import jakarta.validation.constraints.*;
import java.util.List;

public final class Requests {
  private Requests() {}

  public record Login(@NotBlank @Email String email, @NotBlank String password) {}

  public record Refresh(@NotBlank String refreshToken) {}

  public record Register(
      @NotBlank @Size(min = 2, max = 80) String name,
      @NotBlank @Email String email,
      @NotBlank @Size(min = 8, max = 72) String password,
      @Size(max = 30) String phone,
      @Size(max = 120) String course) {}

  public record ProfilePatch(
      @Size(min = 2, max = 80) String name, @Size(max = 30) String phone, String profilePhoto) {}

  public record ComplaintCreate(
      @NotBlank @Size(max = 180) String title,
      @NotBlank @Size(max = 1200) String description,
      @NotBlank String categoryId,
      @NotBlank String buildingId,
      @NotBlank String locationId,
      String image,
      @Pattern(regexp = "(?i)LOW|MEDIUM|HIGH|CRITICAL") String priority,
      Object aiAnalysis) {}

  public record StatusChange(@NotBlank String status, @Size(max = 500) String note) {}

  public record CommentCreate(@NotBlank @Size(max = 1200) String text) {}

  public record Assign(@NotBlank String staffId, @NotBlank String departmentId, String note) {}

  /**
   * The frontend sends evidence as an array of data URLs; the legacy single-image field stays
   * supported.
   */
  public record Resolve(
      @NotBlank @Size(min = 5, max = 1200) String note,
      String image,
      @Size(max = 1, message = "Only one evidence image is supported.")
          List<String> evidenceImages) {}

  public record Reopen(@NotBlank @Size(min = 10, max = 500) String reason) {}

  public record Feedback(
      @NotNull @Min(1) @Max(5) Integer rating, @Size(max = 1000) String comment) {}

  public record PriorityPatch(@NotBlank String priority) {}

  public record Withdraw(@NotBlank @Size(max = 32) String reason, @Size(max = 490) String details) {
    public String historyNote() {
      return switch (reason) {
        case "MISTAKE" -> "Submitted by mistake";
        case "RESOLVED" -> "Issue already resolved";
        case "DUPLICATE" -> "Duplicate complaint";
        case "OTHER" -> {
          if (details == null || details.strip().length() < 5)
            throw new IllegalArgumentException("Please provide at least 5 characters for Other.");
          yield "Other: " + details.strip();
        }
        default -> throw new IllegalArgumentException("Choose a valid withdrawal reason.");
      };
    }
  }

  public record Reject(@NotBlank @Size(min = 5, max = 500) String note) {}

  public record MasterDepartment(
      @NotBlank @Size(max = 120) String name, @Size(max = 2000) String description) {}

  public record MasterCategory(
      @NotBlank @Size(max = 100) String name,
      @Size(max = 2000) String description,
      @NotBlank String departmentId) {}

  public record MasterBuilding(
      @NotBlank @Size(max = 150) String name,
      @NotEmpty java.util.List<@NotBlank @Size(max = 40) String> blocks,
      @NotNull @Min(1) @Max(100) Integer floors,
      @Size(max = 180) String usage) {}

  public record MasterLocation(
      @NotBlank String buildingId,
      @NotBlank @Size(max = 40) String block,
      @Size(max = 40) String floor,
      @Size(max = 120) String room,
      @Size(max = 1000) String description) {}

  public record AdminUserCreate(
      @NotBlank @Size(max = 100) String name,
      @NotBlank @Email String email,
      @NotBlank @Size(min = 8, max = 72) String password,
      @NotBlank String role,
      String departmentId,
      String course,
      @Size(max = 30) String studentId,
      String designation,
      String phone) {}

  public record AdminUserPatch(
      String name,
      String phone,
      String departmentId,
      String designation,
      String course,
      @Size(max = 30) String studentId) {}

  public record SlaRule(
      @NotBlank String priority,
      @NotNull @Min(1) @Max(720) Integer acknowledgeHours,
      @NotNull @Min(1) @Max(2000) Integer resolveHours) {}

  public record Preferences(
      Boolean complaintUpdates, Boolean assignments, Boolean comments, Boolean slaAlerts) {}

  public record PasswordChange(
      @NotBlank String currentPassword, @NotBlank @Size(min = 8, max = 72) String newPassword) {}
}
