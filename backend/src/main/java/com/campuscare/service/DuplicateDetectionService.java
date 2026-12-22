package com.campuscare.service;

import com.campuscare.api.AiDtos;
import com.campuscare.domain.*;
import com.campuscare.repository.*;
import com.campuscare.security.CurrentUser;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

/**
 * Bounded, advisory duplicate suggestions. No provider call is made inside a database transaction.
 */
@Service
public class DuplicateDetectionService {
  private static final List<String> ACTIVE_STATUSES =
      List.of("SUBMITTED", "ASSIGNED", "IN_PROGRESS", "REOPENED");
  private static final Pattern WORDS = Pattern.compile("[^\\p{L}\\p{N} ]+");
  private static final double MINIMUM_THRESHOLD = .10;
  private final ComplaintRepository complaints;
  private final CategoryRepository categories;
  private final DepartmentRepository departments;
  private final LocationRepository locations;
  private final BuildingRepository buildings;
  private final ComplaintService complaintAccess;
  private final ObjectProvider<EmbeddingModel> embeddingModels;
  private final boolean enabled;
  private final int lookbackDays;
  private final int candidateLimit;
  private final double semanticThreshold;
  private final double strongThreshold;
  private final double fallbackThreshold;

  public DuplicateDetectionService(
      ComplaintRepository complaints,
      CategoryRepository categories,
      DepartmentRepository departments,
      LocationRepository locations,
      BuildingRepository buildings,
      ComplaintService complaintAccess,
      ObjectProvider<EmbeddingModel> embeddingModels,
      @Value("${campuscare.ai.enabled:false}") boolean enabled,
      @Value("${campuscare.ai.duplicates.lookback-days:30}") int lookbackDays,
      @Value("${campuscare.ai.duplicates.max-candidates:40}") int candidateLimit,
      @Value("${campuscare.ai.duplicates.semantic-threshold:0.78}") double semanticThreshold,
      @Value("${campuscare.ai.duplicates.strong-threshold:0.88}") double strongThreshold,
      @Value("${campuscare.ai.duplicates.keyword-fallback-threshold:0.45}")
          double fallbackThreshold) {
    this.complaints = complaints;
    this.categories = categories;
    this.departments = departments;
    this.locations = locations;
    this.buildings = buildings;
    this.complaintAccess = complaintAccess;
    this.embeddingModels = embeddingModels;
    this.enabled = enabled;
    this.lookbackDays = Math.max(1, lookbackDays);
    this.candidateLimit = Math.max(1, Math.min(100, candidateLimit));
    this.semanticThreshold = configuredThreshold(semanticThreshold, .78);
    this.strongThreshold =
        Math.max(this.semanticThreshold, configuredThreshold(strongThreshold, .88));
    this.fallbackThreshold = configuredThreshold(fallbackThreshold, .45);
  }

  public Map<String, Object> detect(AiDtos.DuplicateRequest request) {
    // Fail closed unless the caller supplies active category and a precise campus scope.
    if (request.categoryId() == null
        || request.categoryId().isBlank()
        || (blank(request.locationId()) && blank(request.buildingId())))
      return result(List.of(), "NO_MATCH");
    CategoryEntity category =
        categories.findById(request.categoryId()).filter(CategoryEntity::isActive).orElse(null);
    if (category == null) return result(List.of(), "NO_MATCH");
    DepartmentEntity department =
        departments
            .findById(category.getDepartmentId())
            .filter(DepartmentEntity::isActive)
            .orElse(null);
    if (department == null) return result(List.of(), "NO_MATCH");

    String buildingId = request.buildingId();
    if (!blank(request.locationId())) {
      LocationEntity location =
          locations.findById(request.locationId()).filter(LocationEntity::isActive).orElse(null);
      if (location == null || (!blank(buildingId) && !buildingId.equals(location.getBuildingId())))
        return result(List.of(), "NO_MATCH");
      buildingId = location.getBuildingId();
    }
    if (blank(request.locationId())) {
      BuildingEntity building =
          buildings.findById(buildingId).filter(BuildingEntity::isActive).orElse(null);
      if (building == null) return result(List.of(), "NO_MATCH");
    }

    var page = PageRequest.of(0, candidateLimit);
    Instant since = Instant.now().minus(Duration.ofDays(lookbackDays));
    List<ComplaintEntity> retrieved =
        blank(request.locationId())
            ? complaints.duplicateCandidatesInBuilding(
                category.getId(), department.getId(), buildingId, ACTIVE_STATUSES, since, page)
            : complaints.duplicateCandidatesAtLocation(
                category.getId(),
                department.getId(),
                request.locationId(),
                ACTIVE_STATUSES,
                since,
                page);

    // Apply precisely the same detail-access policy before considering any candidate text for
    // provider submission.
    List<ComplaintEntity> candidates =
        retrieved.stream()
            .filter(c -> category.getId().equals(c.getCategoryId()))
            .filter(complaintAccess::canAccess)
            .limit(candidateLimit)
            .toList();
    if (candidates.isEmpty()) return result(List.of(), "NO_MATCH");

    String queryText = safeText(request.title(), request.description());
    List<String> texts = new ArrayList<>();
    texts.add(queryText);
    candidates.forEach(c -> texts.add(safeText(c.getTitle(), c.getDescription())));
    Optional<EmbeddingModel> model =
        enabled ? Optional.ofNullable(embeddingModels.getIfAvailable()) : Optional.empty();
    if (model.isPresent()) {
      try {
        List<float[]> vectors = LocalInference.call(() -> model.get().embed(texts));
        if (vectors.size() == texts.size()) {
          float[] queryVector = vectors.get(0);
          if (valid(queryVector)) {
            List<Map<String, Object>> matches = new ArrayList<>();
            for (int i = 0; i < candidates.size(); i++) {
              double score = cosine(queryVector, vectors.get(i + 1));
              if (Double.isFinite(score) && score >= semanticThreshold)
                matches.add(match(candidates.get(i), score, true));
            }
            sortAndLimit(matches);
            return result(matches, "SEMANTIC_EMBEDDING");
          }
        }
      } catch (RuntimeException ignored) {
        // Provider failures are intentionally not logged with complaint content and cannot affect
        // complaint writes.
      }
    }
    List<Map<String, Object>> fallback = new ArrayList<>();
    for (ComplaintEntity candidate : candidates) {
      double score = jaccard(queryText, safeText(candidate.getTitle(), candidate.getDescription()));
      if (Double.isFinite(score) && score >= fallbackThreshold)
        fallback.add(match(candidate, score, false));
    }
    sortAndLimit(fallback);
    return result(fallback, "KEYWORD_FALLBACK");
  }

  private String safeText(String title, String description) {
    // Existing Phase 7.1 redaction is retained; no user identity or campus identifiers are added.
    return AiTextRedactor.redact(
        (title == null ? "" : title) + " " + (description == null ? "" : description));
  }

  private Map<String, Object> match(ComplaintEntity c, double score, boolean semantic) {
    double bounded = Math.max(0, Math.min(1, score));
    Map<String, Object> item = new LinkedHashMap<>();
    item.put("id", c.getComplaintNumber());
    item.put("status", c.getStatus());
    item.put("similarity", bounded);
    item.put(
        "matchLevel",
        semantic ? (bounded >= strongThreshold ? "STRONG" : "POSSIBLE") : "KEYWORD_OVERLAP");
    item.put(
        "explanation",
        semantic
            ? "Cosine semantic similarity within the selected category and campus location; human"
                  + " review is required."
            : "Jaccard keyword overlap (not semantic similarity) within the selected category and"
                  + " campus location; human review is required.");
    if (CurrentUser.role().equals("ADMIN")) item.put("title", AiTextRedactor.redact(c.getTitle()));
    return item;
  }

  private void sortAndLimit(List<Map<String, Object>> matches) {
    matches.sort(
        Comparator.comparingDouble((Map<String, Object> m) -> (double) m.get("similarity"))
            .reversed());
    if (matches.size() > 5) matches.subList(5, matches.size()).clear();
  }

  private Map<String, Object> result(List<Map<String, Object>> matches, String source) {
    return Map.of(
        "duplicates",
        matches,
        "hasDuplicates",
        !matches.isEmpty(),
        "potentialDuplicateCount",
        matches.size(),
        "source",
        matches.isEmpty() ? "NO_MATCH" : source,
        "method",
        "NO_MATCH".equals(source) ? "NOT_RUN" : source);
  }

  private boolean valid(float[] vector) {
    if (vector == null || vector.length == 0) return false;
    double norm = 0;
    for (float value : vector) {
      if (!Float.isFinite(value)) return false;
      norm += (double) value * value;
    }
    return norm > 0 && Double.isFinite(norm);
  }

  private double cosine(float[] a, float[] b) {
    if (!valid(a) || !valid(b) || a.length != b.length) return Double.NaN;
    double dot = 0, normA = 0, normB = 0;
    for (int i = 0; i < a.length; i++) {
      dot += (double) a[i] * b[i];
      normA += (double) a[i] * a[i];
      normB += (double) b[i] * b[i];
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private double jaccard(String left, String right) {
    Set<String> a =
        Arrays.stream(WORDS.matcher(left.toLowerCase(Locale.ROOT)).replaceAll(" ").split("\\s+"))
            .filter(s -> s.length() > 2)
            .collect(Collectors.toSet());
    Set<String> b =
        Arrays.stream(WORDS.matcher(right.toLowerCase(Locale.ROOT)).replaceAll(" ").split("\\s+"))
            .filter(s -> s.length() > 2)
            .collect(Collectors.toSet());
    if (a.isEmpty() || b.isEmpty()) return 0;
    Set<String> intersection = new HashSet<>(a);
    intersection.retainAll(b);
    Set<String> union = new HashSet<>(a);
    union.addAll(b);
    return (double) intersection.size() / union.size();
  }

  private boolean blank(String value) {
    return value == null || value.isBlank();
  }

  private double configuredThreshold(double value, double fallback) {
    return Double.isFinite(value) && value >= MINIMUM_THRESHOLD && value <= 1 ? value : fallback;
  }
}
