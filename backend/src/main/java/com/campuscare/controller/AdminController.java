package com.campuscare.controller;

import com.campuscare.api.*;
import com.campuscare.domain.*;
import com.campuscare.repository.*;
import com.campuscare.service.AdminService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
  private final AdminService s;
  private final NotificationRepository notifications;

  public AdminController(AdminService s, NotificationRepository n) {
    this.s = s;
    notifications = n;
  }

  @GetMapping("/users")
  ApiEnvelope<?> users() {
    return ApiEnvelope.ok(s.users());
  }

  @PostMapping("/users")
  ApiEnvelope<?> createUser(@Valid @RequestBody Requests.AdminUserCreate r) {
    return ApiEnvelope.ok(s.createUser(r));
  }

  @PatchMapping("/users/{id}")
  ApiEnvelope<?> patchUser(@PathVariable String id, @RequestBody Requests.AdminUserPatch r) {
    return ApiEnvelope.ok(s.patchUser(id, r));
  }

  @PatchMapping("/users/{id}/toggle-active")
  ApiEnvelope<?> toggleUser(@PathVariable String id) {
    return ApiEnvelope.ok(s.toggleUser(id));
  }

  @GetMapping("/staff")
  ApiEnvelope<?> staff() {
    return ApiEnvelope.ok(s.staff());
  }

  @GetMapping("/departments")
  ApiEnvelope<?> departments() {
    return ApiEnvelope.ok(s.departments());
  }

  @GetMapping("/departments/{id}")
  ApiEnvelope<?> department(@PathVariable String id) {
    return ApiEnvelope.ok(s.department(id));
  }

  @PostMapping("/departments")
  ApiEnvelope<?> createDepartment(@Valid @RequestBody Requests.MasterDepartment r) {
    return ApiEnvelope.ok(s.saveDepartment(null, r));
  }

  @PatchMapping("/departments/{id}")
  ApiEnvelope<?> patchDepartment(
      @PathVariable String id, @Valid @RequestBody Requests.MasterDepartment r) {
    return ApiEnvelope.ok(s.saveDepartment(id, r));
  }

  @PatchMapping("/departments/{id}/toggle-active")
  ApiEnvelope<?> toggleDepartment(@PathVariable String id) {
    return ApiEnvelope.ok(s.toggleDepartment(id));
  }

  @GetMapping("/categories")
  ApiEnvelope<?> categories() {
    return ApiEnvelope.ok(s.categories());
  }

  @GetMapping("/categories/{id}")
  ApiEnvelope<?> category(@PathVariable String id) {
    return ApiEnvelope.ok(s.category(id));
  }

  @PostMapping("/categories")
  ApiEnvelope<?> createCategory(@Valid @RequestBody Requests.MasterCategory r) {
    return ApiEnvelope.ok(s.saveCategory(null, r));
  }

  @PatchMapping("/categories/{id}")
  ApiEnvelope<?> patchCategory(
      @PathVariable String id, @Valid @RequestBody Requests.MasterCategory r) {
    return ApiEnvelope.ok(s.saveCategory(id, r));
  }

  @PatchMapping("/categories/{id}/toggle-active")
  ApiEnvelope<?> toggleCategory(@PathVariable String id) {
    return ApiEnvelope.ok(s.toggleCategory(id));
  }

  @GetMapping("/locations/buildings")
  ApiEnvelope<?> buildings() {
    return ApiEnvelope.ok(s.buildings());
  }

  @GetMapping("/locations/buildings/{id}")
  ApiEnvelope<?> building(@PathVariable String id) {
    return ApiEnvelope.ok(s.building(id));
  }

  @PostMapping("/locations/buildings")
  ApiEnvelope<?> createBuilding(@Valid @RequestBody Requests.MasterBuilding r) {
    return ApiEnvelope.ok(s.saveBuilding(null, r));
  }

  @PatchMapping("/locations/buildings/{id}")
  ApiEnvelope<?> patchBuilding(
      @PathVariable String id, @Valid @RequestBody Requests.MasterBuilding r) {
    return ApiEnvelope.ok(s.saveBuilding(id, r));
  }

  @PatchMapping("/locations/buildings/{id}/toggle-active")
  ApiEnvelope<?> toggleBuilding(@PathVariable String id) {
    return ApiEnvelope.ok(s.toggleBuilding(id));
  }

  @GetMapping("/locations")
  ApiEnvelope<?> locations() {
    return ApiEnvelope.ok(s.locations());
  }

  @GetMapping("/locations/{id}")
  ApiEnvelope<?> location(@PathVariable String id) {
    return ApiEnvelope.ok(s.location(id));
  }

  @PostMapping("/locations")
  ApiEnvelope<?> createLocation(@Valid @RequestBody Requests.MasterLocation r) {
    return ApiEnvelope.ok(s.saveLocation(null, r));
  }

  @PatchMapping("/locations/{id}")
  ApiEnvelope<?> patchLocation(
      @PathVariable String id, @Valid @RequestBody Requests.MasterLocation r) {
    return ApiEnvelope.ok(s.saveLocation(id, r));
  }

  @PatchMapping("/locations/{id}/toggle-active")
  ApiEnvelope<?> toggleLocation(@PathVariable String id) {
    return ApiEnvelope.ok(s.toggleLocation(id));
  }

  @GetMapping("/sla")
  ApiEnvelope<?> sla() {
    return ApiEnvelope.ok(s.sla());
  }

  @PutMapping("/sla")
  ApiEnvelope<?> updateSla(@Valid @RequestBody Map<String, List<Requests.SlaRule>> body) {
    return ApiEnvelope.ok(s.updateSla(body.getOrDefault("rules", List.of())));
  }

  @GetMapping("/sla/overview")
  ApiEnvelope<?> slaOverview() {
    return ApiEnvelope.ok(Map.of("rules", s.sla()));
  }

  /**
   * Admin-only report of cycles that have breached their acknowledgement or resolution deadline.
   */
  @GetMapping("/sla/breaches")
  ApiEnvelope<?> slaBreaches() {
    s.requireAdmin();
    return ApiEnvelope.ok(s.slaBreaches());
  }
}
