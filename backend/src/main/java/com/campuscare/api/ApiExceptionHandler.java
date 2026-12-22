package com.campuscare.api;

import com.campuscare.security.InvalidTokenException;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

@RestControllerAdvice
public class ApiExceptionHandler {
  private static final org.slf4j.Logger LOG =
      org.slf4j.LoggerFactory.getLogger(ApiExceptionHandler.class);

  @ExceptionHandler(NoSuchElementException.class)
  ResponseEntity<Map<String, Object>> notFound(NoSuchElementException e, HttpServletRequest r) {
    return error(HttpStatus.NOT_FOUND, "NOT_FOUND", e.getMessage(), r);
  }

  @ExceptionHandler({IllegalArgumentException.class, IllegalStateException.class})
  ResponseEntity<Map<String, Object>> badRequest(RuntimeException e, HttpServletRequest r) {
    return error(HttpStatus.BAD_REQUEST, "BAD_REQUEST", e.getMessage(), r);
  }

  @ExceptionHandler(InvalidTokenException.class)
  ResponseEntity<Map<String, Object>> invalidToken(InvalidTokenException e, HttpServletRequest r) {
    return error(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", e.getMessage(), r);
  }

  @ExceptionHandler(AccessDeniedException.class)
  ResponseEntity<Map<String, Object>> forbidden(Exception e, HttpServletRequest r) {
    return error(
        HttpStatus.FORBIDDEN, "FORBIDDEN", "You are not authorized to perform this action.", r);
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ResponseEntity<Map<String, Object>> validation(
      MethodArgumentNotValidException e, HttpServletRequest r) {
    Map<String, String> errors = new LinkedHashMap<>();
    e.getBindingResult()
        .getFieldErrors()
        .forEach(x -> errors.put(x.getField(), x.getDefaultMessage()));
    Map<String, Object> body = base("VALIDATION_ERROR", "Validation failed", r);
    body.put("errors", errors);
    return ResponseEntity.badRequest().body(body);
  }

  /** A unique/foreign-key conflict is a controlled data conflict, not an opaque server failure. */
  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<Map<String, Object>> dataConflict(
      DataIntegrityViolationException e, HttpServletRequest r) {
    LOG.warn(
        "Data conflict at {} [{}]",
        r.getRequestURI(),
        e.getMostSpecificCause().getClass().getSimpleName());
    return error(
        HttpStatus.CONFLICT,
        "CONFLICT",
        "The request conflicts with existing data. Refresh and try again.",
        r);
  }

  @ExceptionHandler(HttpMessageNotReadableException.class)
  ResponseEntity<Map<String, Object>> unreadable(
      HttpMessageNotReadableException e, HttpServletRequest r) {
    return error(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Malformed or unreadable request body.", r);
  }

  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  ResponseEntity<Map<String, Object>> typeMismatch(
      MethodArgumentTypeMismatchException e, HttpServletRequest r) {
    return error(
        HttpStatus.BAD_REQUEST,
        "BAD_REQUEST",
        "Invalid value for request parameter '" + e.getName() + "'.",
        r);
  }

  /** Manually parsed date filters (e.g. dashboard from/to) must not surface as 500. */
  @ExceptionHandler(DateTimeParseException.class)
  ResponseEntity<Map<String, Object>> invalidDate(DateTimeParseException e, HttpServletRequest r) {
    return error(
        HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Invalid date value. Use ISO format yyyy-MM-dd.", r);
  }

  @ExceptionHandler(MissingServletRequestParameterException.class)
  ResponseEntity<Map<String, Object>> missingParameter(
      MissingServletRequestParameterException e, HttpServletRequest r) {
    return error(
        HttpStatus.BAD_REQUEST,
        "BAD_REQUEST",
        "Missing required request parameter '" + e.getParameterName() + "'.",
        r);
  }

  @ExceptionHandler(MissingServletRequestPartException.class)
  ResponseEntity<Map<String, Object>> missingPart(
      MissingServletRequestPartException e, HttpServletRequest r) {
    return error(
        HttpStatus.BAD_REQUEST,
        "BAD_REQUEST",
        "Missing required request part '" + e.getRequestPartName() + "'.",
        r);
  }

  @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
  ResponseEntity<Map<String, Object>> methodNotAllowed(
      HttpRequestMethodNotSupportedException e, HttpServletRequest r) {
    return error(
        HttpStatus.METHOD_NOT_ALLOWED,
        "METHOD_NOT_ALLOWED",
        "HTTP method is not supported for this endpoint.",
        r);
  }

  @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
  ResponseEntity<Map<String, Object>> unsupportedMediaType(
      HttpMediaTypeNotSupportedException e, HttpServletRequest r) {
    return error(
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
        "UNSUPPORTED_MEDIA_TYPE",
        "Content type is not supported for this endpoint.",
        r);
  }

  @ExceptionHandler(MaxUploadSizeExceededException.class)
  ResponseEntity<Map<String, Object>> uploadTooLarge(
      MaxUploadSizeExceededException e, HttpServletRequest r) {
    return error(
        HttpStatus.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE", "The uploaded file is too large.", r);
  }

  @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
  ResponseEntity<Map<String, Object>> missingResource(HttpServletRequest request) {
    return error(HttpStatus.NOT_FOUND, "NOT_FOUND", "Resource not found.", request);
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<Map<String, Object>> generic(Exception e, HttpServletRequest r) {
    LOG.error("Unhandled error at {}", r.getRequestURI(), e);
    return error(
        HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "An unexpected error occurred.", r);
  }

  private ResponseEntity<Map<String, Object>> error(
      HttpStatus s, String code, String message, HttpServletRequest r) {
    return ResponseEntity.status(s).body(base(code, message, r));
  }

  private Map<String, Object> base(String code, String message, HttpServletRequest r) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("success", false);
    m.put("code", code);
    m.put("message", message == null ? "Request failed" : message);
    m.put("timestamp", Instant.now());
    m.put("path", r.getRequestURI());
    return m;
  }
}
