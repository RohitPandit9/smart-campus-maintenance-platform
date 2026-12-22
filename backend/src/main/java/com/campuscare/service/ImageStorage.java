package com.campuscare.service;

import java.util.Base64;

public interface ImageStorage {
  int MAX_BYTES = 5 * 1024 * 1024;

  String storeBytes(byte[] bytes, String contentType, String folder);

  default String storeDataUrl(String dataUrl, String folder) {
    if (dataUrl == null || dataUrl.isBlank()) return null;
    if (!dataUrl.startsWith("data:image/"))
      throw new IllegalArgumentException("Only image data URLs are accepted.");
    int end = dataUrl.indexOf(";base64,");
    if (end < 0 || end > 32) throw new IllegalArgumentException("Invalid image data URL.");
    if (dataUrl.length() - end - 8 > 4 * ((MAX_BYTES + 2) / 3))
      throw new IllegalArgumentException("Image must be 5 MB or smaller.");
    byte[] bytes;
    try {
      bytes = Base64.getDecoder().decode(dataUrl.substring(end + 8));
    } catch (IllegalArgumentException invalid) {
      throw new IllegalArgumentException("Invalid image data URL encoding.");
    }
    return storeBytes(bytes, dataUrl.substring(5, end), folder);
  }
}
