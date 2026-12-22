package com.campuscare.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * Phase 2 & Phase 8 boundary tests for image data URL parsing, credential checks, file type/size
 * validation, and controlled upload responses.
 */
class CloudStorageServiceTest {

  private final CloudStorageService storage = new CloudStorageService(RestClient.builder());

  @Test
  void blankDataUrlReturnsNull() {
    assertNull(storage.storeDataUrl("", "campuscare/complaints"));
    assertNull(storage.storeDataUrl(null, "campuscare/complaints"));
  }

  @Test
  void nonImageDataUrlIsRejected() {
    IllegalArgumentException error =
        assertThrows(
            IllegalArgumentException.class,
            () -> storage.storeDataUrl("data:text/plain;base64,AAAA", "campuscare/complaints"));
    assertTrue(error.getMessage().contains("Only image data URLs"));
  }

  @Test
  void dataUrlWithoutMimeDelimiterIsRejected() {
    IllegalArgumentException error =
        assertThrows(
            IllegalArgumentException.class,
            () -> storage.storeDataUrl("data:image/png,AAAA", "campuscare/complaints"));
    assertTrue(error.getMessage().contains("Invalid image data URL"));
  }

  @Test
  void invalidBase64IsRejected() {
    IllegalArgumentException error =
        assertThrows(
            IllegalArgumentException.class,
            () ->
                storage.storeDataUrl(
                    "data:image/png;base64,not-base64!!", "campuscare/complaints"));
    assertTrue(error.getMessage().contains("Invalid image data URL encoding"));
  }

  @Test
  void missingCloudinaryCredentialsProducesControlledErrorWithoutSecrets() {
    assertFalse(storage.isConfigured());
    String pngDataUrl =
        "data:image/png;base64," + Base64.getEncoder().encodeToString(new byte[] {1, 2, 3});
    IllegalStateException error =
        assertThrows(
            IllegalStateException.class,
            () -> storage.storeDataUrl(pngDataUrl, "campuscare/complaints"));
    assertTrue(error.getMessage().contains("Cloudinary is not configured"));
  }

  @Test
  void unsupportedMimeTypeAndOversizedBytesAreRejectedWhenConfigured() {
    ReflectionTestUtils.setField(storage, "cloud", "demo-cloud");
    ReflectionTestUtils.setField(storage, "key", "demo-key");
    ReflectionTestUtils.setField(storage, "secret", "demo-secret");

    IllegalArgumentException badMime =
        assertThrows(
            IllegalArgumentException.class,
            () -> storage.storeBytes(new byte[] {1, 2, 3}, "image/gif", "campuscare/complaints"));
    assertTrue(badMime.getMessage().contains("Only JPEG, PNG and WebP"));

    byte[] over5Mb = new byte[5 * 1024 * 1024 + 1];
    IllegalArgumentException tooLarge =
        assertThrows(
            IllegalArgumentException.class,
            () -> storage.storeBytes(over5Mb, "image/png", "campuscare/complaints"));
    assertTrue(tooLarge.getMessage().contains("5 MB or smaller"));
  }

  @Test
  void configuredUploadReturnsSecureUrlFromCloudinaryResponse() {
    RestClient.Builder builder = RestClient.builder();
    MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    CloudStorageService configured = new CloudStorageService(builder);
    ReflectionTestUtils.setField(configured, "cloud", "test-cloud");
    ReflectionTestUtils.setField(configured, "key", "test-key");
    ReflectionTestUtils.setField(configured, "secret", "test-secret");

    server
        .expect(requestTo("https://api.cloudinary.com/v1_1/test-cloud/image/upload"))
        .andRespond(
            withSuccess(
                "{\"secure_url\":\"https://res.cloudinary.com/test-cloud/image/upload/v1/sample.png\"}",
                MediaType.APPLICATION_JSON));

    String url = configured.storeBytes(new byte[] {1, 2, 3}, "image/png", "campuscare/complaints");
    assertEquals("https://res.cloudinary.com/test-cloud/image/upload/v1/sample.png", url);
    server.verify();
  }
}
