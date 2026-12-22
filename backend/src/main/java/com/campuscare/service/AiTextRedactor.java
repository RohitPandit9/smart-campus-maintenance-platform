package com.campuscare.service;

import java.util.regex.Pattern;

/** Shared pattern-based minimization before sending complaint text to an AI provider. */
public final class AiTextRedactor {
  private static final Pattern EMAIL =
      Pattern.compile("(?i)\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b");
  private static final Pattern PHONE =
      Pattern.compile("(?<!\\w)(?:\\+?\\d[\\d .()\\-]{7,}\\d)(?!\\w)");
  private static final Pattern STUDENT_ID =
      Pattern.compile(
          "(?i)\\b(?:student\\s*(?:id|number|no\\.?)|roll\\s*(?:number|no\\.?))\\s*[:#-]?\\s*[A-Z0-9-]+\\b");
  private static final Pattern STUDENT_NUMBER_MENTION =
      Pattern.compile("(?i)\\bstudent\\s+[A-Z]?\\d{5,}\\b");

  private AiTextRedactor() {}

  public static String redact(String text) {
    if (text == null) return "";
    String redacted = EMAIL.matcher(text).replaceAll("[redacted email]");
    redacted = PHONE.matcher(redacted).replaceAll("[redacted phone]");
    redacted = STUDENT_ID.matcher(redacted).replaceAll("[redacted student identifier]");
    redacted = STUDENT_NUMBER_MENTION.matcher(redacted).replaceAll("[redacted student identifier]");
    return redacted.replaceAll("\\s+", " ").trim();
  }
}
