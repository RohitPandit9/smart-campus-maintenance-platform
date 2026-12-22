package com.campuscare.api;

import java.time.Instant;

public record ApiEnvelope<T>(boolean success, String message, T data, Instant timestamp) {
  public static <T> ApiEnvelope<T> ok(T data) {
    return new ApiEnvelope<>(true, "OK", data, Instant.now());
  }

  public static <T> ApiEnvelope<T> ok(String message, T data) {
    return new ApiEnvelope<>(true, message, data, Instant.now());
  }
}
