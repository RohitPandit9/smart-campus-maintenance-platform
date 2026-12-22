package com.campuscare.service;

import com.campuscare.api.*;
import com.campuscare.domain.*;
import com.campuscare.repository.*;
import com.campuscare.security.CurrentUser;
import java.time.*;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminService {
  private static final List<String> OPEN_STATUSES =
      List.of("SUBMITTED", "ASSIGNED", "IN_PROGRESS", "REOPENED");
  private final UserRepository users;
  private final DepartmentRepository departments;
  private final CategoryRepository categories;
  private final BuildingRepository buildings;
  private final LocationRepository locations;
  private final ComplaintRepository complaints;
  private final SlaRuleRepository sla;
  private final SlaCycleRepository slaCycles;
  private final AuthService auth;
  private final PasswordEncoder encoder;

  public AdminService(
      UserRepository u,
      DepartmentRepository d,
      CategoryRepository c,
      BuildingRepository b,
      LocationRepository l,
      ComplaintRepository cp,
      SlaRuleRepository s,
      SlaCycleRepository sc,
      AuthService a,
      PasswordEncoder e) {
    users = u;
    departments = d;
    categories = c;
    buildings = b;
    locations = l;
    complaints = cp;
    sla = s;
    slaCycles = sc;
    auth = a;
    encoder = e;
  }

  private void admin() {
    if (!CurrentUser.role().equals("ADMIN"))
      throw new org.springframework.security.access.AccessDeniedException("Admin role required.");
  }

  /** Exposed so AdminController can guard non-service-backed endpoints. */
  public void requireAdmin() {
    admin();
  }

  public List<Views.UserView> users() {
    admin();
    return users.findAll().stream().map(auth::view).toList();
  }

  public List<Views.UserView> staff() {
    admin();
    return users.findByRoleOrderByNameAsc("STAFF").stream().map(auth::view).toList();
  }

  public Views.UserView createUser(Requests.AdminUserCreate r) {
    admin();
    if (users.findByEmailIgnoreCase(r.email()).isPresent())
      throw new IllegalArgumentException("Email already exists.");
    String role = r.role();
    if (role == null || !Set.of("STUDENT", "STAFF", "ADMIN").contains(role))
      throw new IllegalArgumentException("Role must be STUDENT, STAFF or ADMIN.");
    if (role.equals("STAFF")
        && (r.departmentId() == null
            || r.departmentId().isBlank()
            || !departments.existsById(r.departmentId())))
      throw new IllegalArgumentException("Select a valid department for staff.");
    String dept = r.departmentId() == null || r.departmentId().isBlank() ? null : r.departmentId();
    String sid = normalizeStudentId(r.studentId());
    if (sid != null && users.findByStudentId(sid).isPresent())
      throw new IllegalArgumentException("This Student ID is already in use.");
    UserEntity u = new UserEntity();
    u.setName(r.name());
    u.setEmail(r.email().toLowerCase());
    u.setPasswordHash(encoder.encode(r.password()));
    u.setRole(role);
    u.setDepartmentId(dept);
    u.setCourse(r.course());
    u.setDesignation(r.designation());
    u.setPhone(r.phone());
    u.setStudentId(sid);
    return auth.view(users.save(u));
  }

  public Views.UserView patchUser(String id, Requests.AdminUserPatch r) {
    admin();
    UserEntity u =
        users.findById(id).orElseThrow(() -> new NoSuchElementException("User not found"));
    if (r.name() != null) u.setName(r.name());
    if (r.phone() != null) u.setPhone(r.phone());
    if (r.departmentId() != null)
      u.setDepartmentId(r.departmentId().isBlank() ? null : r.departmentId());
    if (r.designation() != null) u.setDesignation(r.designation());
    if (r.course() != null) u.setCourse(r.course());
    if (r.studentId() != null) {
      String sid = normalizeStudentId(r.studentId());
      if (sid != null
          && users.findByStudentId(sid).filter(x -> !x.getId().equals(u.getId())).isPresent())
        throw new IllegalArgumentException("This Student ID is already in use.");
      u.setStudentId(sid);
    }
    u.setUpdatedAt(Instant.now());
    return auth.view(users.save(u));
  }

  private String normalizeStudentId(String value) {
    if (value == null) return null;
    String trimmed = value.trim();
    return trimmed.isEmpty() ? null : trimmed;
  }

  public Views.UserView toggleUser(String id) {
    admin();
    UserEntity u =
        users.findById(id).orElseThrow(() -> new NoSuchElementException("User not found"));
    if (u.getId().equals(CurrentUser.id()))
      throw new IllegalArgumentException("You cannot deactivate your own account.");
    u.setActive(!u.isActive());
    u.setUpdatedAt(Instant.now());
    return auth.view(users.save(u));
  }

  // ── Departments ────────────────────────────────────────────────────────────
  // Reads stay available to any authenticated user because student/staff pages
  // (complaint form, dashboards) load departments/categories/buildings/locations.
  // All create/update/toggle operations enforce ADMIN.
  public List<Map<String, Object>> departments() {
    return departments.findAll().stream().map(this::departmentView).toList();
  }

  public Map<String, Object> department(String id) {
    admin();
    return departmentView(
        departments
            .findById(id)
            .orElseThrow(() -> new NoSuchElementException("Department not found")));
  }

  public Map<String, Object> saveDepartment(String id, Requests.MasterDepartment r) {
    admin();
    String name = r.name() == null ? "" : r.name().trim();
    if (name.isEmpty()) throw new IllegalArgumentException("Department name is required.");
    departments
        .findByNameIgnoreCase(name)
        .filter(x -> id == null || !x.getId().equals(id))
        .ifPresent(
            x -> {
              throw new IllegalArgumentException("A department with this name already exists.");
            });
    DepartmentEntity d =
        id == null
            ? new DepartmentEntity()
            : departments
                .findById(id)
                .orElseThrow(() -> new NoSuchElementException("Department not found"));
    d.setName(name);
    d.setDescription(r.description());
    d.setUpdatedAt(Instant.now());
    return departmentView(departments.save(d));
  }

  @Transactional
  public Map<String, Object> toggleDepartment(String id) {
    admin();
    DepartmentEntity d =
        departments
            .findById(id)
            .orElseThrow(() -> new NoSuchElementException("Department not found"));
    d.setActive(!d.isActive());
    d.setUpdatedAt(Instant.now());
    int deactivated = 0;
    if (!d.isActive()) {
      Instant now = Instant.now();
      for (CategoryEntity c : categories.findByDepartmentId(id)) {
        if (c.isActive()) {
          c.setActive(false);
          c.setUpdatedAt(now);
          categories.save(c);
          deactivated++;
        }
      }
    }
    departments.save(d);
    Map<String, Object> view = departmentView(d);
    view.put("deactivatedCategoryCount", deactivated);
    return view;
  }

  private Map<String, Object> departmentView(DepartmentEntity d) {
    List<CategoryEntity> cats = categories.findByDepartmentId(d.getId());
    List<CategoryEntity> activeCats = cats.stream().filter(CategoryEntity::isActive).toList();
    return map(
        "id",
        d.getId(),
        "name",
        d.getName(),
        "description",
        d.getDescription(),
        "active",
        d.isActive(),
        "createdAt",
        d.getCreatedAt(),
        "updatedAt",
        d.getUpdatedAt(),
        "staffCount",
        users.findByRoleOrderByNameAsc("STAFF").stream()
            .filter(u -> d.getId().equals(u.getDepartmentId()) && u.isActive())
            .count(),
        "categoryCount",
        (long) cats.size(),
        "activeCategoryCount",
        (long) activeCats.size(),
        "activeCategoryNames",
        activeCats.stream().map(CategoryEntity::getName).toList(),
        "complaintCount",
        complaints.countByDepartmentId(d.getId()),
        "openComplaintCount",
        complaints.countByDepartmentIdAndStatusIn(d.getId(), OPEN_STATUSES),
        "departmentActive",
        d.isActive());
  }

  // ── Categories ─────────────────────────────────────────────────────────────
  public List<Map<String, Object>> categories() {
    return categories.findAll().stream().map(this::categoryView).toList();
  }

  public Map<String, Object> category(String id) {
    return categoryView(
        categories
            .findById(id)
            .orElseThrow(() -> new NoSuchElementException("Category not found")));
  }

  public Map<String, Object> saveCategory(String id, Requests.MasterCategory r) {
    admin();
    String name = r.name() == null ? "" : r.name().trim();
    if (name.isEmpty()) throw new IllegalArgumentException("Category name is required.");
    categories
        .findByNameIgnoreCase(name)
        .filter(x -> id == null || !x.getId().equals(id))
        .ifPresent(
            x -> {
              throw new IllegalArgumentException("A category with this name already exists.");
            });
    DepartmentEntity d =
        departments
            .findById(r.departmentId())
            .orElseThrow(
                () -> new IllegalArgumentException("Select a valid department for this category."));
    CategoryEntity c =
        id == null
            ? new CategoryEntity()
            : categories
                .findById(id)
                .orElseThrow(() -> new NoSuchElementException("Category not found"));
    boolean departmentChanged = !Objects.equals(c.getDepartmentId(), d.getId());
    if (id == null || c.isActive() || departmentChanged) {
      if (!d.isActive())
        throw new IllegalArgumentException(
            id == null
                ? "Select an active department for this category."
                : "Active categories must be mapped to an active department.");
    }
    c.setName(name);
    c.setDescription(r.description());
    c.setDepartmentId(d.getId());
    c.setUpdatedAt(Instant.now());
    return categoryView(categories.save(c));
  }

  public Map<String, Object> toggleCategory(String id) {
    admin();
    CategoryEntity c =
        categories.findById(id).orElseThrow(() -> new NoSuchElementException("Category not found"));
    if (!c.isActive()) {
      DepartmentEntity d = departments.findById(c.getDepartmentId()).orElse(null);
      if (d == null || !d.isActive())
        throw new IllegalArgumentException(
            "Activate or select an active department before activating this category.");
    }
    c.setActive(!c.isActive());
    c.setUpdatedAt(Instant.now());
    return categoryView(categories.save(c));
  }

  private Map<String, Object> categoryView(CategoryEntity c) {
    DepartmentEntity d = departments.findById(c.getDepartmentId()).orElse(null);
    return map(
        "id",
        c.getId(),
        "name",
        c.getName(),
        "description",
        c.getDescription(),
        "departmentId",
        c.getDepartmentId(),
        "departmentName",
        d == null ? "" : d.getName(),
        "departmentActive",
        d != null && d.isActive(),
        "active",
        c.isActive(),
        "createdAt",
        c.getCreatedAt(),
        "updatedAt",
        c.getUpdatedAt(),
        "complaintCount",
        complaints.countByCategoryId(c.getId()));
  }

  // ── Buildings ──────────────────────────────────────────────────────────────
  public List<Map<String, Object>> buildings() {
    return buildings.findAll().stream().map(this::buildingView).toList();
  }

  public Map<String, Object> building(String id) {
    return buildingView(
        buildings.findById(id).orElseThrow(() -> new NoSuchElementException("Building not found")));
  }

  public Map<String, Object> saveBuilding(String id, Requests.MasterBuilding r) {
    admin();
    String name = r.name() == null ? "" : r.name().trim();
    if (name.isEmpty()) throw new IllegalArgumentException("Building name is required.");
    buildings
        .findByNameIgnoreCase(name)
        .filter(x -> id == null || !x.getId().equals(id))
        .ifPresent(
            x -> {
              throw new IllegalArgumentException("A building with this name already exists.");
            });
    List<String> blocks = normalizeBlocks(r.blocks());
    if (blocks.isEmpty()) throw new IllegalArgumentException("Add at least one block.");
    BuildingEntity b =
        id == null
            ? new BuildingEntity()
            : buildings
                .findById(id)
                .orElseThrow(() -> new NoSuchElementException("Building not found"));
    if (id != null) {
      for (LocationEntity loc : locations.findByBuildingId(id)) {
        String lb = loc.getBlockName() == null ? "" : loc.getBlockName().trim();
        if (blocks.stream().noneMatch(bl -> bl.equalsIgnoreCase(lb)))
          throw new IllegalArgumentException(
              "Block " + loc.getBlockName() + " still contains locations and cannot be removed.");
      }
    }
    b.setName(name);
    b.setBlocksCsv(String.join(",", blocks));
    b.setFloors(r.floors());
    b.setUsageDescription(r.usage());
    b.setUpdatedAt(Instant.now());
    return buildingView(buildings.save(b));
  }

  public Map<String, Object> toggleBuilding(String id) {
    admin();
    BuildingEntity b =
        buildings.findById(id).orElseThrow(() -> new NoSuchElementException("Building not found"));
    b.setActive(!b.isActive());
    b.setUpdatedAt(Instant.now());
    return buildingView(buildings.save(b));
  }

  private List<String> blocksOf(BuildingEntity b) {
    if (b.getBlocksCsv() == null || b.getBlocksCsv().isBlank()) return List.of();
    return Arrays.stream(b.getBlocksCsv().split(","))
        .map(String::trim)
        .filter(s -> !s.isEmpty())
        .toList();
  }

  private List<String> normalizeBlocks(List<String> input) {
    List<String> out = new ArrayList<>();
    if (input == null) return out;
    for (String v : input) {
      String t = v == null ? "" : v.trim();
      if (!t.isEmpty() && out.stream().noneMatch(x -> x.equalsIgnoreCase(t))) out.add(t);
    }
    return out;
  }

  private Map<String, Object> buildingView(BuildingEntity b) {
    return map(
        "id",
        b.getId(),
        "name",
        b.getName(),
        "blocks",
        blocksOf(b),
        "floors",
        b.getFloors() == null ? 0 : b.getFloors(),
        "usage",
        b.getUsageDescription(),
        "active",
        b.isActive(),
        "createdAt",
        b.getCreatedAt(),
        "updatedAt",
        b.getUpdatedAt(),
        "complaintCount",
        complaints.countByBuildingId(b.getId()),
        "activeLocationCount",
        locations.countByBuildingIdAndActiveTrue(b.getId()));
  }

  // ── Locations ──────────────────────────────────────────────────────────────
  public List<Map<String, Object>> locations() {
    return locations.findAll().stream().map(this::locationView).toList();
  }

  public Map<String, Object> location(String id) {
    return locationView(
        locations.findById(id).orElseThrow(() -> new NoSuchElementException("Location not found")));
  }

  public Map<String, Object> saveLocation(String id, Requests.MasterLocation r) {
    admin();
    BuildingEntity b =
        buildings
            .findById(r.buildingId())
            .orElseThrow(() -> new IllegalArgumentException("Select a valid building."));
    LocationEntity l =
        id == null
            ? new LocationEntity()
            : locations
                .findById(id)
                .orElseThrow(() -> new NoSuchElementException("Location not found"));
    if (id == null && !b.isActive())
      throw new IllegalArgumentException("Locations can only be added to active buildings.");
    if (id != null && !b.isActive() && !Objects.equals(l.getBuildingId(), b.getId()))
      throw new IllegalArgumentException("Locations can only be moved to active buildings.");
    String block = r.block() == null ? "" : r.block().trim();
    String canonical =
        blocksOf(b).stream()
            .filter(x -> x.equalsIgnoreCase(block))
            .findFirst()
            .orElseThrow(
                () -> new IllegalArgumentException("Select a block configured for this building."));
    String floor = r.floor() == null || r.floor().isBlank() ? "0" : r.floor().trim();
    String room = r.room() == null ? "" : r.room().trim();
    locations
        .findByBuildingIdAndBlockNameIgnoreCaseAndFloorIgnoreCaseAndRoomIgnoreCase(
            b.getId(), canonical, floor, room)
        .filter(x -> id == null || !x.getId().equals(id))
        .ifPresent(
            x -> {
              throw new IllegalArgumentException(
                  "A location with this building, block, floor, and room already exists.");
            });
    l.setBuildingId(b.getId());
    l.setBlockName(canonical);
    l.setFloor(floor);
    l.setRoom(room);
    l.setLabel(
        "Block "
            + canonical
            + " · "
            + ("0".equals(floor) ? "Ground" : "Floor " + floor)
            + " · "
            + (room.isEmpty() ? "General" : room));
    l.setDescription(r.description());
    l.setUpdatedAt(Instant.now());
    return locationView(locations.save(l));
  }

  public Map<String, Object> toggleLocation(String id) {
    admin();
    LocationEntity l =
        locations.findById(id).orElseThrow(() -> new NoSuchElementException("Location not found"));
    if (!l.isActive()) {
      BuildingEntity b = buildings.findById(l.getBuildingId()).orElse(null);
      if (b == null || !b.isActive())
        throw new IllegalArgumentException(
            "Reactivate the building before activating this location.");
    }
    l.setActive(!l.isActive());
    l.setUpdatedAt(Instant.now());
    return locationView(locations.save(l));
  }

  private Map<String, Object> locationView(LocationEntity l) {
    return map(
        "id",
        l.getId(),
        "buildingId",
        l.getBuildingId(),
        "buildingName",
        buildings.findById(l.getBuildingId()).map(BuildingEntity::getName).orElse(""),
        "block",
        l.getBlockName() == null ? "" : l.getBlockName(),
        "floor",
        l.getFloor() == null ? "0" : l.getFloor(),
        "room",
        l.getRoom() == null ? "" : l.getRoom(),
        "label",
        l.getLabel(),
        "description",
        l.getDescription(),
        "active",
        l.isActive(),
        "createdAt",
        l.getCreatedAt(),
        "updatedAt",
        l.getUpdatedAt(),
        "complaintCount",
        complaints.countByLocationId(l.getId()));
  }

  // ── SLA ────────────────────────────────────────────────────────────────────
  public List<Map<String, Object>> sla() {
    admin();
    return sla.findAll().stream()
        .map(
            x ->
                map(
                    "priority",
                    x.getPriority(),
                    "acknowledgeHours",
                    x.getAcknowledgeHours(),
                    "resolveHours",
                    x.getResolveHours()))
        .toList();
  }

  @Transactional
  public List<Map<String, Object>> updateSla(List<Requests.SlaRule> rows) {
    admin();
    if (rows == null) throw new IllegalArgumentException("SLA rules are required.");
    for (var r : rows) {
      if (r == null
          || r.priority() == null
          || !List.of("LOW", "MEDIUM", "HIGH", "CRITICAL").contains(r.priority()))
        throw new IllegalArgumentException("Priority must be LOW, MEDIUM, HIGH or CRITICAL.");
      if (r.acknowledgeHours() == null || r.resolveHours() == null)
        throw new IllegalArgumentException("Acknowledgement and resolution hours are required.");
      if (r.acknowledgeHours() < 1 || r.acknowledgeHours() > 720)
        throw new IllegalArgumentException("Acknowledgement hours must be between 1 and 720.");
      if (r.resolveHours() < 1 || r.resolveHours() > 2000)
        throw new IllegalArgumentException("Resolution hours must be between 1 and 2000.");
      if (r.resolveHours() < r.acknowledgeHours())
        throw new IllegalArgumentException(
            "Resolution hours must be greater than or equal to acknowledgement hours.");
      SlaRuleEntity x = sla.findByPriority(r.priority()).orElseGet(SlaRuleEntity::new);
      x.setPriority(r.priority());
      x.setAcknowledgeHours(r.acknowledgeHours());
      x.setResolveHours(r.resolveHours());
      x.setUpdatedAt(Instant.now());
      sla.save(x);
    }
    return sla();
  }

  /**
   * Admin breach report: cycles whose ack or resolution deadline was missed. Sorted newest cycle
   * first.
   */
  public List<Map<String, Object>> slaBreaches() {
    admin();
    List<Map<String, Object>> result = new ArrayList<>();
    for (SlaCycleEntity cycle : slaCycles.findAll()) {
      if (!cycle.isAckBreached() && !cycle.isResolveBreached()) continue;
      ComplaintEntity c = complaints.findByComplaintNumber(cycle.getComplaintId()).orElse(null);
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("complaintId", cycle.getComplaintId());
      m.put("title", c == null ? "" : c.getTitle());
      m.put("status", c == null ? "" : c.getStatus());
      m.put("priority", c == null ? "" : c.getPriority());
      m.put("departmentId", c == null ? "" : c.getDepartmentId());
      m.put(
          "departmentName",
          c == null
              ? ""
              : departments
                  .findById(c.getDepartmentId())
                  .map(DepartmentEntity::getName)
                  .orElse(""));
      m.put("cycleNumber", cycle.getCycleNumber());
      m.put("ackBreached", cycle.isAckBreached());
      m.put("resolveBreached", cycle.isResolveBreached());
      m.put("ackDeadlineAt", cycle.getAckDeadlineAt());
      m.put("resolveDeadlineAt", cycle.getResolveDeadlineAt());
      m.put("acknowledgedAt", cycle.getAcknowledgedAt());
      m.put("resolvedAt", cycle.getResolvedAt());
      m.put("startedAt", cycle.getStartedAt());
      result.add(m);
    }
    result.sort(
        Comparator.comparing(
                (Map<String, Object> m) -> (Instant) m.getOrDefault("startedAt", Instant.EPOCH))
            .reversed());
    return result;
  }

  private Map<String, Object> map(Object... v) {
    Map<String, Object> m = new LinkedHashMap<>();
    for (int i = 0; i < v.length; i += 2) m.put((String) v[i], v[i + 1]);
    return m;
  }
}
