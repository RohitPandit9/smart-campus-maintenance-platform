package com.campuscare.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.campuscare.api.AiDtos;
import com.campuscare.domain.*;
import com.campuscare.repository.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

class DuplicateDetectionServiceTest {
  private ComplaintRepository complaints;
  private CategoryRepository categories;
  private DepartmentRepository departments;
  private LocationRepository locations;
  private BuildingRepository buildings;
  private ComplaintService access;
  private ObjectProvider<EmbeddingModel> provider;
  private EmbeddingModel model;
  private ComplaintEntity candidate;
  private DuplicateDetectionService service;

  @BeforeEach
  @SuppressWarnings("unchecked")
  void setUp() {
    complaints = mock(ComplaintRepository.class);
    categories = mock(CategoryRepository.class);
    departments = mock(DepartmentRepository.class);
    locations = mock(LocationRepository.class);
    buildings = mock(BuildingRepository.class);
    access = mock(ComplaintService.class);
    provider = mock(ObjectProvider.class);
    model = mock(EmbeddingModel.class);
    when(provider.getIfAvailable()).thenReturn(model);
    setUser("STUDENT");

    CategoryEntity category = new CategoryEntity();
    category.setId("cat");
    category.setDepartmentId("dep");
    category.setActive(true);
    DepartmentEntity department = new DepartmentEntity();
    department.setId("dep");
    department.setActive(true);
    LocationEntity location = new LocationEntity();
    location.setId("loc");
    location.setBuildingId("bld");
    location.setActive(true);
    when(categories.findById("cat")).thenReturn(Optional.of(category));
    when(departments.findById("dep")).thenReturn(Optional.of(department));
    when(locations.findById("loc")).thenReturn(Optional.of(location));
    candidate = new ComplaintEntity();
    candidate.setComplaintNumber("CMP-2026-000001");
    candidate.setTitle("Pipe leak at library door");
    candidate.setDescription("Water spreading by the library entrance. Contact a@b.com");
    candidate.setStatus("SUBMITTED");
    candidate.setDepartmentId("dep");
    candidate.setCategoryId("cat");
    candidate.setLocationId("loc");
    candidate.setBuildingId("bld");
    when(complaints.duplicateCandidatesAtLocation(
            eq("cat"),
            eq("dep"),
            eq("loc"),
            anyCollection(),
            any(Instant.class),
            any(PageRequest.class)))
        .thenReturn(List.of(candidate));
    when(access.canAccess(candidate)).thenReturn(true);
    service =
        new DuplicateDetectionService(
            complaints,
            categories,
            departments,
            locations,
            buildings,
            access,
            provider,
            true,
            30,
            40,
            .78,
            .88,
            .30);
  }

  @AfterEach
  void clearSecurityContext() {
    SecurityContextHolder.clearContext();
  }

  @Test
  void usesBatchedSemanticEmbeddingsAndReturnsOnlyAdvisoryMinimalMatch() {
    when(model.embed(anyList())).thenReturn(List.of(new float[] {1, 0}, new float[] {.9f, .1f}));
    Map<String, Object> response = service.detect(request());
    assertEquals("SEMANTIC_EMBEDDING", response.get("source"));
    assertEquals(1, response.get("potentialDuplicateCount"));
    Map<?, ?> match = (Map<?, ?>) ((List<?>) response.get("duplicates")).get(0);
    assertEquals("CMP-2026-000001", match.get("id"));
    assertEquals("STRONG", match.get("matchLevel"));
    assertTrue(match.get("explanation").toString().contains("Cosine semantic similarity"));
    assertFalse(match.containsKey("title"));
    assertFalse(response.toString().contains("a@b.com"));
    verify(model)
        .embed(
            argThat(
                (List<String> texts) -> texts.size() == 2 && !texts.get(1).contains("a@b.com")));
    verify(complaints)
        .duplicateCandidatesAtLocation(
            eq("cat"),
            eq("dep"),
            eq("loc"),
            eq(List.of("SUBMITTED", "ASSIGNED", "IN_PROGRESS", "REOPENED")),
            any(Instant.class),
            argThat(page -> page.getPageSize() == 40));
  }

  @Test
  void disabledAiSkipsConfiguredModel() {
    var disabled =
        new DuplicateDetectionService(
            complaints,
            categories,
            departments,
            locations,
            buildings,
            access,
            provider,
            false,
            30,
            40,
            .778,
            .90,
            .30);
    assertEquals("KEYWORD_FALLBACK", disabled.detect(request()).get("source"));
    verifyNoInteractions(model);
  }

  @Test
  void providerFailureUsesExplicitlyLabeledBoundedKeywordFallback() {
    when(model.embed(anyList())).thenThrow(new IllegalStateException("provider unavailable"));
    Map<String, Object> response = service.detect(request());
    assertEquals("KEYWORD_FALLBACK", response.get("source"));
    assertEquals("KEYWORD_FALLBACK", response.get("method"));
    assertEquals(1, response.get("potentialDuplicateCount"));
    Map<?, ?> match = (Map<?, ?>) ((List<?>) response.get("duplicates")).get(0);
    assertEquals("KEYWORD_OVERLAP", match.get("matchLevel"));
    assertTrue(match.get("explanation").toString().contains("not semantic similarity"));
  }

  @Test
  void missingScopeReturnsNoCandidatesWithoutDatabaseScanOrEmbedding() {
    Map<String, Object> response =
        service.detect(new AiDtos.DuplicateRequest("Fan", "Not working", null, null, null));
    assertEquals("NOT_RUN", response.get("method"));
    assertEquals("NO_MATCH", response.get("source"));
    assertTrue(((List<?>) response.get("duplicates")).isEmpty());
    verifyNoInteractions(complaints, model);
  }

  @Test
  void invalidVectorsCannotProduceSemanticMatches() {
    when(model.embed(anyList())).thenReturn(List.of(new float[] {Float.NaN}, new float[] {1}));
    Map<String, Object> response = service.detect(request());
    assertEquals("KEYWORD_FALLBACK", response.get("source"));
  }

  @Test
  void similarKeywordsCannotOverrideLowSemanticSimilarity() {
    when(model.embed(anyList())).thenReturn(List.of(new float[] {1, 0}, new float[] {0, 1}));
    Map<String, Object> response = service.detect(request());
    assertEquals("SEMANTIC_EMBEDDING", response.get("method"));
    assertEquals("NO_MATCH", response.get("source"));
    assertTrue(((List<?>) response.get("duplicates")).isEmpty());
  }

  @Test
  void semanticThresholdIsInclusiveAtItsBoundary() {
    when(model.embed(anyList()))
        .thenReturn(List.of(new float[] {1, 0}, new float[] {.5f, (float) Math.sqrt(.75)}));
    DuplicateDetectionService boundaryService =
        new DuplicateDetectionService(
            complaints,
            categories,
            departments,
            locations,
            buildings,
            access,
            provider,
            true,
            30,
            40,
            .5,
            .8,
            .3);
    Map<String, Object> response = boundaryService.detect(request());
    assertEquals(1, response.get("potentialDuplicateCount"));
    assertEquals(
        "POSSIBLE", ((Map<?, ?>) ((List<?>) response.get("duplicates")).get(0)).get("matchLevel"));
  }

  @Test
  void inactiveCategoryFailsClosedBeforeCandidateLookup() {
    when(categories.findById("cat")).thenReturn(Optional.empty());
    Map<String, Object> response = service.detect(request());
    assertEquals("NO_MATCH", response.get("source"));
    verifyNoInteractions(complaints, model);
  }

  @Test
  void missingEmbeddingProviderUsesClearlyLabeledFallback() {
    when(provider.getIfAvailable()).thenReturn(null);
    candidate.setTitle("Leak near library entrance");
    candidate.setDescription("Water leaking by the library door");
    Map<String, Object> response = service.detect(request());
    assertEquals("KEYWORD_FALLBACK", response.get("source"));
    Map<?, ?> match = (Map<?, ?>) ((List<?>) response.get("duplicates")).get(0);
    assertEquals("KEYWORD_OVERLAP", match.get("matchLevel"));
    assertNotEquals("STRONG", match.get("matchLevel"));
  }

  @Test
  void unrelatedCategoryCandidateIsRejectedEvenIfRepositoryReturnsIt() {
    candidate.setCategoryId("other-active-category");
    when(model.embed(anyList())).thenReturn(List.of(new float[] {1, 0}, new float[] {1, 0}));
    Map<String, Object> response = service.detect(request());
    assertEquals("NO_MATCH", response.get("source"));
    assertTrue(((List<?>) response.get("duplicates")).isEmpty());
    verifyNoInteractions(model);
  }

  @Test
  void adminTitleIsRedactedBeforeResponse() {
    setUser("ADMIN");
    candidate.setTitle("Email jane@example.edu or call 987-654-3210 about this leak");
    when(model.embed(anyList())).thenReturn(List.of(new float[] {1, 0}, new float[] {.9f, .1f}));
    Map<String, Object> response = service.detect(request());
    Map<?, ?> match = (Map<?, ?>) ((List<?>) response.get("duplicates")).get(0);
    String title = match.get("title").toString();
    assertTrue(title.contains("[redacted email]"));
    assertTrue(title.contains("[redacted phone]"));
    assertFalse(title.contains("jane@example.edu"));
    assertFalse(title.contains("987-654-3210"));
  }

  @Test
  void unsafeThresholdsUseDocumentedDefaults() {
    for (double badThreshold : new double[] {0, -1, 1.5, Double.NaN, Double.POSITIVE_INFINITY}) {
      when(model.embed(anyList()))
          .thenReturn(List.of(new float[] {1, 0}, new float[] {.5f, (float) Math.sqrt(.75)}));
      DuplicateDetectionService configured =
          new DuplicateDetectionService(
              complaints,
              categories,
              departments,
              locations,
              buildings,
              access,
              provider,
              true,
              30,
              40,
              badThreshold,
              badThreshold,
              badThreshold);
      Map<String, Object> response = configured.detect(request());
      assertEquals("NO_MATCH", response.get("source"), "threshold defaults for " + badThreshold);
    }
  }

  @Test
  void semanticStrongThresholdCannotFallBelowSemanticThreshold() {
    when(model.embed(anyList()))
        .thenReturn(
            List.of(new float[] {1, 0}, new float[] {.83f, (float) Math.sqrt(1 - .83 * .83)}));
    DuplicateDetectionService configured =
        new DuplicateDetectionService(
            complaints,
            categories,
            departments,
            locations,
            buildings,
            access,
            provider,
            true,
            30,
            40,
            .78,
            0,
            .3);
    Map<String, Object> response = configured.detect(request());
    assertEquals(
        "POSSIBLE", ((Map<?, ?>) ((List<?>) response.get("duplicates")).get(0)).get("matchLevel"));
  }

  @Test
  void unsafeFallbackThresholdUsesDocumentedDefault() {
    candidate.setTitle("Water wire issue");
    candidate.setDescription("The wire has a problem");
    when(model.embed(anyList())).thenThrow(new IllegalStateException("provider unavailable"));
    for (double badThreshold : new double[] {0, -1, 1.5, Double.NaN, Double.NEGATIVE_INFINITY}) {
      DuplicateDetectionService configured =
          new DuplicateDetectionService(
              complaints,
              categories,
              departments,
              locations,
              buildings,
              access,
              provider,
              true,
              30,
              40,
              .78,
              .88,
              badThreshold);
      Map<String, Object> response = configured.detect(request());
      assertEquals(
          "NO_MATCH", response.get("source"), "fallback threshold default for " + badThreshold);
    }
  }

  private AiDtos.DuplicateRequest request() {
    return new AiDtos.DuplicateRequest(
        "Leak near library entrance", "Water leaking by the library door", "cat", "bld", "loc");
  }

  private void setUser(String role) {
    Jwt jwt =
        Jwt.withTokenValue("test")
            .header("alg", "none")
            .subject("student-id")
            .claim("role", role)
            .build();
    SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));
  }
}
