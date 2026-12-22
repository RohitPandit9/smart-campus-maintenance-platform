package com.campuscare.service;

import java.util.concurrent.Semaphore;
import java.util.function.Supplier;

/** One synchronous inference per JVM. Busy requests use their normal fallback. */
final class LocalInference {
  private static final Semaphore SLOT = new Semaphore(1);

  private LocalInference() {}

  static <T> T call(Supplier<T> request) {
    if (!SLOT.tryAcquire()) throw new IllegalStateException("Local inference busy");
    try {
      return request.get();
    } finally {
      SLOT.release();
    }
  }
}
