package com.campuscare.service;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.*;
import java.util.*;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

@Service
@Profile("demo")
public class LocalImageStorage implements ImageStorage {
  public static final String PREFIX = "/api/files/";
  private static final Map<String, String> TYPES =
      Map.of("png", "image/png", "jpg", "image/jpeg", "webp", "image/webp");
  private final Path root;

  public LocalImageStorage(@Value("${campuscare.storage.directory}") Path directory)
      throws IOException {
    root = Files.createDirectories(directory.toAbsolutePath().normalize()).toRealPath();
  }

  @Override
  public String storeBytes(byte[] bytes, String type, String folder) {
    if (bytes == null || bytes.length == 0 || bytes.length > MAX_BYTES)
      throw new IllegalArgumentException("Image must be nonempty and 5 MB or smaller.");
    String ext =
        TYPES.entrySet().stream()
            .filter(e -> e.getValue().equals(type))
            .map(Map.Entry::getKey)
            .findFirst()
            .orElseThrow(LocalImageStorage::invalid);
    validate(bytes, ext);
    String name = UUID.randomUUID() + "." + ext;
    try {
      Files.write(root.resolve(name), bytes, StandardOpenOption.CREATE_NEW);
      return PREFIX + name;
    } catch (IOException failure) {
      throw new IllegalStateException("Could not save image.");
    }
  }

  private static IllegalArgumentException invalid() {
    return new IllegalArgumentException("Invalid JPEG, PNG or WebP image.");
  }

  private static void validate(byte[] bytes, String ext) {
    if (ext.equals("webp")) {
      // The JDK has no WebP decoder. Check RIFF length and bounded VP8 chunks.
      ByteBuffer b = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
      if (bytes.length < 26
          || b.getInt() != 0x46464952
          || b.getInt() != bytes.length - 8
          || b.getInt() != 0x50424557) throw invalid();
      boolean frame = false;
      while (b.remaining() >= 8) {
        int tag = b.getInt(), size = b.getInt(), start = b.position();
        if (size < 0 || size > b.remaining()) throw invalid();
        if (tag == 0x20385056
            && size >= 10
            && b.get(start + 3) == (byte) 0x9d
            && b.get(start + 4) == 1
            && b.get(start + 5) == 42) frame = true;
        if (tag == 0x4c385056 && size >= 5 && b.get(start) == 0x2f) frame = true;
        b.position(start + size + (size & 1));
      }
      if (!frame || b.hasRemaining()) throw invalid();
      return;
    }
    try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
      var readers = ImageIO.getImageReaders(input);
      if (!readers.hasNext()) throw invalid();
      var reader = readers.next();
      try {
        reader.setInput(input);
        String format = ext.equals("jpg") ? "JPEG" : "PNG";
        if (!format.equalsIgnoreCase(reader.getFormatName())
            || (long) reader.getWidth(0) * reader.getHeight(0) > 20_000_000
            || reader.read(0) == null) throw invalid();
      } finally {
        reader.dispose();
      }
    } catch (IOException | RuntimeException malformed) {
      throw invalid();
    }
  }

  public String contentType(String name) {
    if (!name.matches("[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.](png|jpg|webp)"))
      throw new NoSuchElementException("Image not found.");
    return TYPES.get(name.substring(name.lastIndexOf('.') + 1));
  }

  public byte[] read(String name) {
    contentType(name);
    try (var stream = Files.newInputStream(root.resolve(name), LinkOption.NOFOLLOW_LINKS)) {
      byte[] bytes = stream.readNBytes(MAX_BYTES + 1);
      if (bytes.length <= MAX_BYTES) return bytes;
    } catch (IOException ignored) {
      // Hide filesystem details.
    }
    throw new NoSuchElementException("Image not found.");
  }
}
