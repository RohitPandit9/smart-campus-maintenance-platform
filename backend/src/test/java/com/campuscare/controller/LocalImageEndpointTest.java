package com.campuscare.controller;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.campuscare.service.LocalImageStorageTest;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Path;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.*;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(
    properties = {
      "spring.flyway.user=sa",
      "spring.flyway.password=",
      "spring.datasource.url=jdbc:h2:mem:images;MODE=MySQL;DATABASE_TO_LOWER=TRUE;NON_KEYWORDS=YEAR"
    })
@AutoConfigureMockMvc
@ActiveProfiles({"demo", "test"})
class LocalImageEndpointTest {
  @TempDir static Path dir;

  @DynamicPropertySource
  static void directory(DynamicPropertyRegistry properties) {
    properties.add("campuscare.storage.directory", () -> dir.toString());
  }

  @Autowired MockMvc mvc;
  private final ObjectMapper json = new ObjectMapper();

  private String student() throws Exception {
    var body =
        Map.of(
            "name",
            "Test Student",
            "course",
            "CSE",
            "email",
            UUID.randomUUID() + "@test.edu",
            "password",
            UUID.randomUUID().toString());
    var response =
        mvc.perform(
                post("/api/auth/register")
                    .contentType("application/json")
                    .content(json.writeValueAsBytes(body)))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse();
    return "Bearer " + json.readTree(response.getContentAsByteArray()).at("/data/token").asText();
  }

  @Test
  void managementRoutesAreAbsentInDemo() throws Exception {
    mvc.perform(get("/actuator/health")).andExpect(status().isNotFound());
    mvc.perform(get("/actuator/info").header("Authorization", student()))
        .andExpect(status().isNotFound());
  }

  @Test
  void authorizesComplaintAndProfileReads() throws Exception {
    String owner = student(), outsider = student();
    byte[] bytes = LocalImageStorageTest.png();
    String data = "data:image/png;base64," + Base64.getEncoder().encodeToString(bytes);
    var profile =
        mvc.perform(
                patch("/api/users/me")
                    .header("Authorization", owner)
                    .contentType("application/json")
                    .content(json.writeValueAsBytes(Map.of("profilePhoto", data))))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse();
    String photo = json.readTree(profile.getContentAsByteArray()).at("/data/profilePhoto").asText();
    var body =
        Map.of(
            "title",
            "Broken fan",
            "description",
            "The ceiling fan stopped working.",
            "categoryId",
            "cat-electrical",
            "buildingId",
            "bld-academic",
            "locationId",
            "loc-1");
    var created =
        mvc.perform(
                post("/api/complaints")
                    .header("Authorization", owner)
                    .contentType("application/json")
                    .content(json.writeValueAsBytes(body)))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse();
    String id = json.readTree(created.getContentAsByteArray()).at("/data/id").asText();
    var uploaded =
        mvc.perform(
                multipart("/api/complaints/" + id + "/attachments")
                    .file(new MockMultipartFile("file", "../x.png", "image/png", bytes))
                    .header("Authorization", owner))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse();
    String attachment =
        json.readTree(uploaded.getContentAsByteArray()).at("/data/imageUrl").asText();
    var staff = jwt().jwt(token -> token.subject("u-stf-1").claim("role", "STAFF"));
    String base = "/api/complaints/" + id;
    mvc.perform(post(base + "/claim").with(staff)).andExpect(status().isOk());
    mvc.perform(
            patch(base + "/status")
                .with(staff)
                .contentType("application/json")
                .content(
                    json.writeValueAsBytes(
                        Map.of("status", "IN_PROGRESS", "note", "Checking fan"))))
        .andExpect(status().isOk());
    mvc.perform(
            post(base + "/resolution")
                .with(staff)
                .contentType("application/json")
                .content(
                    json.writeValueAsBytes(
                        Map.of("note", "Fan replaced", "evidenceImages", List.of(data, data)))))
        .andExpect(status().isBadRequest());
    var resolved =
        mvc.perform(
                post(base + "/resolution")
                    .with(staff)
                    .contentType("application/json")
                    .content(
                        json.writeValueAsBytes(
                            Map.of("note", "Fan replaced", "evidenceImages", List.of(data)))))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse();
    String evidence =
        json.readTree(resolved.getContentAsByteArray()).at("/data/resolution/image").asText();
    mvc.perform(get(evidence).with(staff))
        .andExpect(status().isOk())
        .andExpect(content().bytes(bytes));
    mvc.perform(get(photo).with(staff)).andExpect(status().isNotFound());
    for (String url : List.of(photo, attachment, evidence)) {
      mvc.perform(get(url)).andExpect(status().isUnauthorized());
      mvc.perform(get(url).header("Authorization", outsider)).andExpect(status().isNotFound());
      mvc.perform(get(url).header("Authorization", owner))
          .andExpect(status().isOk())
          .andExpect(content().contentType("image/png"))
          .andExpect(content().bytes(bytes));
    }
  }
}
