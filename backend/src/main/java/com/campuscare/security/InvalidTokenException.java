package com.campuscare.security;

/** Raised when a refresh token is unknown, expired, revoked or reused; mapped to HTTP 401. */
public class InvalidTokenException extends RuntimeException {
  public InvalidTokenException(String message) {
    super(message);
  }
}
