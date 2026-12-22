package com.campuscare.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.*;
import org.springframework.web.client.RestClient;

@Service
@org.springframework.context.annotation.Profile("!demo")
public class CloudStorageService implements ImageStorage {
  @Value("${campuscare.storage.cloudinary-cloud-name:}")
  private String cloud = "";

  @Value("${campuscare.storage.cloudinary-api-key:}")
  private String key = "";

  @Value("${campuscare.storage.cloudinary-api-secret:}")
  private String secret = "";

  private final RestClient restClient;

  public CloudStorageService(RestClient.Builder builder) {
    this.restClient = builder.build();
  }

  /** Authenticated multipart uploads go through here; same validation rules as data URLs. */
  public String storeBytes(byte[] bytes, String contentType, String folder) {
    if (bytes == null || bytes.length == 0) throw new IllegalArgumentException("File is empty.");
    return uploadBytes(bytes, contentType, folder);
  }

  private String uploadBytes(byte[] bytes, String mime, String folder) {
    if (!isConfigured())
      throw new IllegalStateException(
          "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and"
              + " CLOUDINARY_API_SECRET.");
    if (mime == null || !List.of("image/jpeg", "image/png", "image/webp").contains(mime))
      throw new IllegalArgumentException("Only JPEG, PNG and WebP images are supported.");
    if (bytes.length > 5 * 1024 * 1024)
      throw new IllegalArgumentException("Image must be 5 MB or smaller.");
    long ts = Instant.now().getEpochSecond();
    String signature = sha1("folder=" + folder + "&timestamp=" + ts + secret);
    MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
    form.add(
        "file",
        new ByteArrayResource(bytes) {
          @Override
          public String getFilename() {
            return "campuscare-upload."
                + (mime.equals("image/png") ? "png" : mime.equals("image/webp") ? "webp" : "jpg");
          }
        });
    form.add("api_key", key);
    form.add("timestamp", String.valueOf(ts));
    form.add("folder", folder);
    form.add("signature", signature);
    Map response =
        restClient
            .post()
            .uri("https://api.cloudinary.com/v1_1/" + cloud + "/image/upload")
            .contentType(MediaType.MULTIPART_FORM_DATA)
            .body(form)
            .retrieve()
            .body(Map.class);
    Object url = response == null ? null : response.get("secure_url");
    if (url == null)
      throw new IllegalStateException("Cloud image upload did not return a secure URL.");
    return url.toString();
  }

  public boolean isConfigured() {
    return cloud != null
        && !cloud.isBlank()
        && key != null
        && !key.isBlank()
        && secret != null
        && !secret.isBlank();
  }

  private String sha1(String value) {
    try {
      byte[] b = MessageDigest.getInstance("SHA-1").digest(value.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(b);
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }
}
