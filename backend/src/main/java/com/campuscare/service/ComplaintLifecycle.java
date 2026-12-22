package com.campuscare.service;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Centralized complaint status rules. Every status change goes through {@link
 * #validateTransition(String, String)} so invalid lifecycle moves are rejected consistently across
 * all endpoints instead of ad-hoc checks. ASSIGNED and IN_PROGRESS appear as re-assignment targets
 * so admin reassignment of active complaints remains possible.
 */
public final class ComplaintLifecycle {
  public static final List<String> ALL_STATUSES =
      List.of(
          "SUBMITTED",
          "ASSIGNED",
          "IN_PROGRESS",
          "RESOLVED",
          "VERIFIED",
          "REOPENED",
          "REJECTED",
          "WITHDRAWN");

  /**
   * Statuses still requiring maintenance work; unassigned complaints in these statuses are visible
   * to their department's staff.
   */
  public static final List<String> OPEN_STATUSES =
      List.of("SUBMITTED", "ASSIGNED", "IN_PROGRESS", "REOPENED");

  private static final Map<String, Set<String>> TRANSITIONS =
      Map.of(
          "SUBMITTED", Set.of("ASSIGNED", "REJECTED", "WITHDRAWN"),
          "ASSIGNED", Set.of("IN_PROGRESS", "ASSIGNED", "WITHDRAWN"),
          "WITHDRAWN", Set.of(),
          "IN_PROGRESS", Set.of("RESOLVED", "ASSIGNED"),
          "RESOLVED", Set.of("VERIFIED", "REOPENED"),
          "VERIFIED", Set.of("REOPENED"),
          "REOPENED", Set.of("ASSIGNED", "IN_PROGRESS"),
          "REJECTED", Set.of());

  private ComplaintLifecycle() {}

  public static void validateTransition(String from, String to) {
    if (!TRANSITIONS.getOrDefault(from, Set.of()).contains(to)) {
      throw new IllegalArgumentException("Invalid status transition " + from + " → " + to + ".");
    }
  }
}
