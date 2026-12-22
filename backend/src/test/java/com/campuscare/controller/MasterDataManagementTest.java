package com.campuscare.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Phase 3 master-data management tests against the real filter chain, seeded data and JPA
 * repositories. Covers CRUD, uniqueness, reference validation, cascading deactivation and ADMIN
 * authorization for departments, categories, buildings, locations.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MasterDataManagementTest {

  @Autowired MockMvc mvc;

  private final ObjectMapper om = new ObjectMapper();

  private String token(String email, String password) throws Exception {
    MvcResult res =
        mvc.perform(
                post("/api/auth/login")
                    .contentType(APPLICATION_JSON)
                    .content(om.writeValueAsString(Map.of("email", email, "password", password))))
            .andExpect(status().isOk())
            .andReturn();
    return om.readTree(res.getResponse().getContentAsString()).get("data").get("token").asText();
  }

  private String adminToken() throws Exception {
    return token("admin@campus.edu", "admin12345678");
  }

  private JsonNode data(MvcResult res) throws Exception {
    return om.readTree(res.getResponse().getContentAsString()).get("data");
  }

  private MvcResult postJson(String path, String token, Object body) throws Exception {
    return mvc.perform(
            post(path)
                .header("Authorization", "Bearer " + token)
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(body)))
        .andReturn();
  }

  private MvcResult patchJson(String path, String token, Object body) throws Exception {
    return mvc.perform(
            patch(path)
                .header("Authorization", "Bearer " + token)
                .contentType(APPLICATION_JSON)
                .content(om.writeValueAsString(body)))
        .andReturn();
  }

  // ── Departments ──────────────────────────────────────────────────────────

  @Test
  void adminCanCreateUpdateAndFetchDepartment() throws Exception {
    String t = adminToken();
    Map<String, Object> payload = new LinkedHashMap<>();
    payload.put("name", "Grounds & Landscaping");
    payload.put("description", "Campus grounds maintenance");

    MvcResult created = postJson("/api/admin/departments", t, payload);
    assertEquals(200, created.getResponse().getStatus());
    JsonNode dept = data(created);
    assertEquals("Grounds & Landscaping", dept.get("name").asText());
    assertTrue(dept.get("active").asBoolean());
    assertNotNull(dept.get("createdAt"));
    assertNotNull(dept.get("updatedAt"));
    assertEquals(0, dept.get("staffCount").asInt());
    assertEquals(0, dept.get("categoryCount").asInt());
    String id = dept.get("id").asText();

    // Get by id.
    MvcResult fetched =
        mvc.perform(get("/api/admin/departments/" + id).header("Authorization", "Bearer " + t))
            .andExpect(status().isOk())
            .andReturn();
    assertEquals("Grounds & Landscaping", data(fetched).get("name").asText());

    // Update name and description.
    MvcResult updated =
        patchJson(
            "/api/admin/departments/" + id,
            t,
            Map.of("name", "Grounds & Gardens", "description", "Updated"));
    assertEquals("Grounds & Gardens", data(updated).get("name").asText());
  }

  @Test
  void duplicateDepartmentNameIsRejectedCaseInsensitively() throws Exception {
    String t = adminToken();
    postJson("/api/admin/departments", t, Map.of("name", "Energy Cell"));
    MvcResult dup = postJson("/api/admin/departments", t, Map.of("name", "energy cell"));
    assertEquals(400, dup.getResponse().getStatus());
    assertTrue(
        om.readTree(dup.getResponse().getContentAsString())
            .get("message")
            .asText()
            .contains("already exists"));
  }

  @Test
  void blankDepartmentNameIsRejected() throws Exception {
    String t = adminToken();
    MvcResult res = postJson("/api/admin/departments", t, Map.of("name", "   "));
    assertEquals(400, res.getResponse().getStatus());
  }

  @Test
  void deactivatingDepartmentAlsoDeactivatesItsCategories() throws Exception {
    String t = adminToken();
    JsonNode dept = data(postJson("/api/admin/departments", t, Map.of("name", "Print Services")));
    String deptId = dept.get("id").asText();
    postJson(
        "/api/admin/categories",
        t,
        Map.of("name", "Printer Repair", "description", "", "departmentId", deptId));

    MvcResult toggled =
        mvc.perform(
                patch("/api/admin/departments/" + deptId + "/toggle-active")
                    .header("Authorization", "Bearer " + t))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode after = data(toggled);
    assertFalse(after.get("active").asBoolean());
    assertEquals(1, after.get("deactivatedCategoryCount").asInt());

    // The category must now be inactive; list view reflects it.
    MvcResult cats =
        mvc.perform(get("/api/admin/categories").header("Authorization", "Bearer " + t))
            .andExpect(status().isOk())
            .andReturn();
    boolean found = false;
    for (JsonNode c : data(cats)) {
      if (c.get("name").asText().equals("Printer Repair")) {
        assertFalse(c.get("active").asBoolean());
        found = true;
      }
    }
    assertTrue(found);
  }

  // ── Categories ───────────────────────────────────────────────────────────

  @Test
  void adminCanCreateCategoryAndDuplicateIsRejected() throws Exception {
    String t = adminToken();
    MvcResult created =
        postJson(
            "/api/admin/categories",
            t,
            Map.of(
                "name",
                "Solar Panels",
                "description",
                "Rooftop solar upkeep",
                "departmentId",
                "dept-electrical"));
    assertEquals(200, created.getResponse().getStatus());
    JsonNode cat = data(created);
    assertEquals("Electrical Maintenance", cat.get("departmentName").asText());
    assertTrue(cat.get("departmentActive").asBoolean());

    MvcResult dup =
        postJson(
            "/api/admin/categories",
            t,
            Map.of("name", "solar panels", "departmentId", "dept-electrical"));
    assertEquals(400, dup.getResponse().getStatus());

    // Get by id.
    MvcResult fetched =
        mvc.perform(
                get("/api/admin/categories/" + cat.get("id").asText())
                    .header("Authorization", "Bearer " + t))
            .andExpect(status().isOk())
            .andReturn();
    assertEquals("Solar Panels", data(fetched).get("name").asText());
  }

  @Test
  void categoryRequiresExistingActiveDepartment() throws Exception {
    String t = adminToken();
    MvcResult missing =
        postJson(
            "/api/admin/categories",
            t,
            Map.of("name", "Ghost Category", "departmentId", "no-such-dept"));
    assertEquals(400, missing.getResponse().getStatus());

    // Inactive department is rejected for new categories.
    JsonNode dept = data(postJson("/api/admin/departments", t, Map.of("name", "Archive Unit")));
    mvc.perform(
            patch("/api/admin/departments/" + dept.get("id").asText() + "/toggle-active")
                .header("Authorization", "Bearer " + t))
        .andExpect(status().isOk());
    MvcResult inactive =
        postJson(
            "/api/admin/categories",
            t,
            Map.of("name", "Old Records", "departmentId", dept.get("id").asText()));
    assertEquals(400, inactive.getResponse().getStatus());
  }

  @Test
  void activatingCategoryWithInactiveDepartmentIsRejected() throws Exception {
    String t = adminToken();
    JsonNode dept = data(postJson("/api/admin/departments", t, Map.of("name", "Signage Unit")));
    String deptId = dept.get("id").asText();
    JsonNode cat =
        data(
            postJson(
                "/api/admin/categories",
                t,
                Map.of("name", "Notice Boards", "departmentId", deptId)));
    String catId = cat.get("id").asText();

    // Deactivate department (cascades to the category), then try to reactivate only the category.
    mvc.perform(
            patch("/api/admin/departments/" + deptId + "/toggle-active")
                .header("Authorization", "Bearer " + t))
        .andExpect(status().isOk());
    MvcResult attempt =
        mvc.perform(
                patch("/api/admin/categories/" + catId + "/toggle-active")
                    .header("Authorization", "Bearer " + t))
            .andReturn();
    assertEquals(400, attempt.getResponse().getStatus());
    assertTrue(
        om.readTree(attempt.getResponse().getContentAsString())
            .get("message")
            .asText()
            .contains("active department"));
  }

  // ── Buildings ────────────────────────────────────────────────────────────

  @Test
  void adminCanCreateBuildingAndDuplicateIsRejected() throws Exception {
    String t = adminToken();
    Map<String, Object> payload = new LinkedHashMap<>();
    payload.put("name", "Sports Complex");
    payload.put("blocks", List.of("S1", "S2"));
    payload.put("floors", 2);
    payload.put("usage", "Indoor sports");

    MvcResult created = postJson("/api/admin/locations/buildings", t, payload);
    assertEquals(200, created.getResponse().getStatus());
    JsonNode b = data(created);
    assertEquals("Sports Complex", b.get("name").asText());
    assertEquals(2, b.get("blocks").size());
    assertEquals(2, b.get("floors").asInt());

    MvcResult dup = postJson("/api/admin/locations/buildings", t, payload);
    assertEquals(400, dup.getResponse().getStatus());

    // Get by id.
    MvcResult fetched =
        mvc.perform(
                get("/api/admin/locations/buildings/" + b.get("id").asText())
                    .header("Authorization", "Bearer " + t))
            .andExpect(status().isOk())
            .andReturn();
    assertEquals("Sports Complex", data(fetched).get("name").asText());
  }

  @Test
  void buildingValidationRejectsBlankNameEmptyBlocksAndZeroFloors() throws Exception {
    String t = adminToken();
    assertEquals(
        400,
        postJson(
                "/api/admin/locations/buildings",
                t,
                Map.of("name", "", "blocks", List.of("A"), "floors", 1))
            .getResponse()
            .getStatus());
    assertEquals(
        400,
        postJson(
                "/api/admin/locations/buildings",
                t,
                Map.of("name", "X Block", "blocks", List.of(), "floors", 1))
            .getResponse()
            .getStatus());
    assertEquals(
        400,
        postJson(
                "/api/admin/locations/buildings",
                t,
                Map.of("name", "Y Block", "blocks", List.of("A"), "floors", 0))
            .getResponse()
            .getStatus());
  }

  @Test
  void removingBlockWithExistingLocationsIsRejected() throws Exception {
    String t = adminToken();
    // Seeded bld-academic has blocks A,B and locations in both. Try to drop block B.
    MvcResult res =
        patchJson(
            "/api/admin/locations/buildings/bld-academic",
            t,
            Map.of(
                "name",
                "Main Academic Block",
                "blocks",
                List.of("A"),
                "floors",
                4,
                "usage",
                "Classrooms"));
    assertEquals(400, res.getResponse().getStatus());
    assertTrue(
        om.readTree(res.getResponse().getContentAsString())
            .get("message")
            .asText()
            .contains("cannot be removed"));
  }

  // ── Locations ────────────────────────────────────────────────────────────

  @Test
  void adminCanCreateLocationWithReferenceValidation() throws Exception {
    String t = adminToken();
    Map<String, Object> payload = new LinkedHashMap<>();
    payload.put("buildingId", "bld-academic");
    payload.put("block", "a"); // case-insensitive block matching
    payload.put("floor", "1");
    payload.put("room", "101-A");
    payload.put("description", "Tutorial room");

    MvcResult created = postJson("/api/admin/locations", t, payload);
    assertEquals(200, created.getResponse().getStatus());
    JsonNode loc = data(created);
    assertEquals(
        "A",
        loc.get("block").asText(),
        "Block should be normalized to the building's canonical block");
    assertEquals("Block A · Floor 1 · 101-A", loc.get("label").asText());

    // Duplicate building/block/floor/room is rejected.
    MvcResult dup = postJson("/api/admin/locations", t, payload);
    assertEquals(400, dup.getResponse().getStatus());

    // Get by id.
    MvcResult fetched =
        mvc.perform(
                get("/api/admin/locations/" + loc.get("id").asText())
                    .header("Authorization", "Bearer " + t))
            .andExpect(status().isOk())
            .andReturn();
    assertEquals("101-A", data(fetched).get("room").asText());
  }

  @Test
  void locationRejectsInvalidBuildingBlockAndInactiveBuilding() throws Exception {
    String t = adminToken();
    // Nonexistent building.
    assertEquals(
        400,
        postJson("/api/admin/locations", t, Map.of("buildingId", "no-such-building", "block", "A"))
            .getResponse()
            .getStatus());

    // Block not configured for the building.
    MvcResult badBlock =
        postJson(
            "/api/admin/locations",
            t,
            Map.of("buildingId", "bld-academic", "block", "Z", "floor", "1", "room", "999"));
    assertEquals(400, badBlock.getResponse().getStatus());
    assertTrue(
        om.readTree(badBlock.getResponse().getContentAsString())
            .get("message")
            .asText()
            .contains("block configured"));

    // Inactive building cannot receive new locations.
    JsonNode b =
        data(
            postJson(
                "/api/admin/locations/buildings",
                t,
                Map.of("name", "Annex", "blocks", List.of("N"), "floors", 1)));
    String bid = b.get("id").asText();
    mvc.perform(
            patch("/api/admin/locations/buildings/" + bid + "/toggle-active")
                .header("Authorization", "Bearer " + t))
        .andExpect(status().isOk());
    assertEquals(
        400,
        postJson(
                "/api/admin/locations",
                t,
                Map.of("buildingId", bid, "block", "N", "floor", "0", "room", "Store"))
            .getResponse()
            .getStatus());
  }

  @Test
  void activatingLocationInInactiveBuildingIsRejected() throws Exception {
    String t = adminToken();
    JsonNode b =
        data(
            postJson(
                "/api/admin/locations/buildings",
                t,
                Map.of("name", "Research Annex", "blocks", List.of("R"), "floors", 2)));
    String bid = b.get("id").asText();
    JsonNode loc =
        data(
            postJson(
                "/api/admin/locations",
                t,
                Map.of("buildingId", bid, "block", "R", "floor", "1", "room", "Lab 9")));
    String lid = loc.get("id").asText();

    // Deactivate building, then the location, then try to reactivate only the location.
    mvc.perform(
            patch("/api/admin/locations/buildings/" + bid + "/toggle-active")
                .header("Authorization", "Bearer " + t))
        .andExpect(status().isOk());
    mvc.perform(
            patch("/api/admin/locations/" + lid + "/toggle-active")
                .header("Authorization", "Bearer " + t))
        .andExpect(status().isOk());
    MvcResult attempt =
        mvc.perform(
                patch("/api/admin/locations/" + lid + "/toggle-active")
                    .header("Authorization", "Bearer " + t))
            .andReturn();
    assertEquals(400, attempt.getResponse().getStatus());
    assertTrue(
        om.readTree(attempt.getResponse().getContentAsString())
            .get("message")
            .asText()
            .contains("Reactivate the building"));
  }

  // ── Authorization ────────────────────────────────────────────────────────

  @Test
  void studentAndStaffCannotModifyMasterData() throws Exception {
    String studentToken = token("student@campus.edu", "student123");
    String staffToken = token("staff@campus.edu", "staff123");

    for (String t : new String[] {studentToken, staffToken}) {
      mvc.perform(
              get("/api/admin/departments/dept-electrical").header("Authorization", "Bearer " + t))
          .andExpect(status().isForbidden());
      mvc.perform(
              post("/api/admin/departments")
                  .header("Authorization", "Bearer " + t)
                  .contentType(APPLICATION_JSON)
                  .content("{\"name\":\"Rogue Dept\"}"))
          .andExpect(status().isForbidden());
      mvc.perform(
              post("/api/admin/categories")
                  .header("Authorization", "Bearer " + t)
                  .contentType(APPLICATION_JSON)
                  .content("{\"name\":\"Rogue Cat\",\"departmentId\":\"dept-electrical\"}"))
          .andExpect(status().isForbidden());
      mvc.perform(
              patch("/api/admin/departments/dept-electrical/toggle-active")
                  .header("Authorization", "Bearer " + t))
          .andExpect(status().isForbidden());
      mvc.perform(
              post("/api/admin/locations")
                  .header("Authorization", "Bearer " + t)
                  .contentType(APPLICATION_JSON)
                  .content("{\"buildingId\":\"bld-academic\",\"block\":\"A\"}"))
          .andExpect(status().isForbidden());
    }
  }

  @Test
  void unknownMasterDataIdReturns404() throws Exception {
    String t = adminToken();
    for (String path :
        new String[] {
          "/api/admin/departments/nope",
          "/api/admin/categories/nope",
          "/api/admin/locations/buildings/nope",
          "/api/admin/locations/nope"
        }) {
      mvc.perform(get(path).header("Authorization", "Bearer " + t))
          .andExpect(status().isNotFound())
          .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }
  }
}
