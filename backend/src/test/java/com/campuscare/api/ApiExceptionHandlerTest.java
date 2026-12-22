package com.campuscare.api;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;

/**
 * Verifies the Phase 2 error contract: client/request problems and database uniqueness conflicts
 * are mapped to deliberate HTTP statuses instead of a generic 500, and all responses keep the same
 * envelope.
 */
class ApiExceptionHandlerTest {

  private final ApiExceptionHandler handler = new ApiExceptionHandler();
  private final MockHttpServletRequest request =
      new MockHttpServletRequest("POST", "/api/admin/categories");

  @Test
  void dataIntegrityViolationMapsToConflict() {
    ResponseEntity<Map<String, Object>> response =
        handler.dataConflict(new DataIntegrityViolationException("duplicate category"), request);

    assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
    assertEquals("CONFLICT", response.getBody().get("code"));
    assertEquals(false, response.getBody().get("success"));
    assertEquals("/api/admin/categories", response.getBody().get("path"));
  }

  @Test
  void malformedBodyMapsToBadRequest() {
    HttpMessageNotReadableException error =
        new HttpMessageNotReadableException("bad json", new MockHttpInputMessage(new byte[0]));

    ResponseEntity<Map<String, Object>> response = handler.unreadable(error, request);

    assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    assertEquals("BAD_REQUEST", response.getBody().get("code"));
  }

  @Test
  void missingRequestParameterMapsToBadRequest() {
    ResponseEntity<Map<String, Object>> response =
        handler.missingParameter(
            new MissingServletRequestParameterException("page", "Integer"), request);

    assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    assertTrue(response.getBody().get("message").toString().contains("page"));
  }

  @Test
  void unsupportedMethodMapsToMethodNotAllowed() {
    ResponseEntity<Map<String, Object>> response =
        handler.methodNotAllowed(new HttpRequestMethodNotSupportedException("POST"), request);

    assertEquals(HttpStatus.METHOD_NOT_ALLOWED, response.getStatusCode());
    assertEquals("METHOD_NOT_ALLOWED", response.getBody().get("code"));
  }

  @Test
  void invalidDateMapsToBadRequest() {
    ResponseEntity<Map<String, Object>> response =
        handler.invalidDate(
            new java.time.format.DateTimeParseException("bad date", "not-a-date", 0), request);

    assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    assertEquals("BAD_REQUEST", response.getBody().get("code"));
  }
}
