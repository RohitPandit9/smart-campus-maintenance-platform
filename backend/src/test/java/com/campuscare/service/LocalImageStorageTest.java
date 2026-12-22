package com.campuscare.service;

import static org.junit.jupiter.api.Assertions.*;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Path;
import java.util.*;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

public class LocalImageStorageTest {
  @TempDir Path root;

  public static byte[] png() throws Exception {
    var buffer = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", buffer);
    return buffer.toByteArray();
  }

  @Test
  void persistsAcrossInstancesAndIgnoresCallerPaths() throws Exception {
    var store = new LocalImageStorage(root.resolve("nested"));
    byte[] data = png();
    String url =
        store.storeDataUrl(
            "data:image/png;base64," + Base64.getEncoder().encodeToString(data), "../test");
    assertTrue(url.startsWith("/api/files/"));
    assertNotEquals(url, store.storeBytes(data, "image/png", "other"));
    var restarted = new LocalImageStorage(root.resolve("nested"));
    assertArrayEquals(data, restarted.read(url.substring(LocalImageStorage.PREFIX.length())));
    assertThrows(NoSuchElementException.class, () -> restarted.read("../.env"));
  }

  @Test
  void rejectsInvalidContentAndOversize() throws Exception {
    var store = new LocalImageStorage(root);
    for (String mime : List.of("image/jpeg", "image/webp", "text/html"))
      assertThrows(IllegalArgumentException.class, () -> store.storeBytes(png(), mime, ""));
    assertThrows(
        IllegalArgumentException.class, () -> store.storeBytes(new byte[12], "image/png", ""));
    assertThrows(
        IllegalArgumentException.class,
        () -> store.storeBytes(new byte[ImageStorage.MAX_BYTES + 1], "image/png", ""));
  }
}
