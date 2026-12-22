package com.campuscare.controller;

import com.campuscare.api.ApiEnvelope;
import com.campuscare.domain.*;
import com.campuscare.repository.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class PublicMasterController {
  private final CategoryRepository categories;
  private final DepartmentRepository departments;
  private final BuildingRepository buildings;
  private final LocationRepository locations;

  public PublicMasterController(
      CategoryRepository c, DepartmentRepository d, BuildingRepository b, LocationRepository l) {
    categories = c;
    departments = d;
    buildings = b;
    locations = l;
  }

  @GetMapping("/categories/active")
  ApiEnvelope<?> categories() {
    Map<String, DepartmentEntity> byId = new HashMap<>();
    departments.findAll().forEach(d -> byId.put(d.getId(), d));
    return ApiEnvelope.ok(
        categories.findAll().stream()
            .filter(CategoryEntity::isActive)
            .map(
                c -> {
                  DepartmentEntity d = byId.get(c.getDepartmentId());
                  return Map.of(
                      "id",
                      c.getId(),
                      "name",
                      c.getName(),
                      "departmentId",
                      c.getDepartmentId(),
                      "departmentName",
                      d == null ? "" : d.getName(),
                      "departmentActive",
                      d != null && d.isActive(),
                      "active",
                      c.isActive());
                })
            .toList());
  }

  @GetMapping("/locations/buildings/active")
  ApiEnvelope<?> buildings() {
    return ApiEnvelope.ok(
        buildings.findAll().stream()
            .filter(BuildingEntity::isActive)
            .map(
                b ->
                    Map.of(
                        "id",
                        b.getId(),
                        "name",
                        b.getName(),
                        "blocks",
                        b.getBlocksCsv() == null
                            ? List.of()
                            : Arrays.asList(b.getBlocksCsv().split(",")),
                        "floors",
                        b.getFloors() == null ? 0 : b.getFloors(),
                        "usage",
                        b.getUsageDescription(),
                        "active",
                        b.isActive()))
            .toList());
  }

  @GetMapping("/locations/active")
  ApiEnvelope<?> locations() {
    Map<String, BuildingEntity> byId = new HashMap<>();
    buildings.findAll().forEach(b -> byId.put(b.getId(), b));
    return ApiEnvelope.ok(
        locations.findAll().stream()
            .filter(LocationEntity::isActive)
            .map(
                l -> {
                  BuildingEntity b = byId.get(l.getBuildingId());
                  return Map.of(
                      "id",
                      l.getId(),
                      "buildingId",
                      l.getBuildingId(),
                      "buildingName",
                      b == null ? "" : b.getName(),
                      "block",
                      l.getBlockName() == null ? "" : l.getBlockName(),
                      "floor",
                      l.getFloor() == null ? "0" : l.getFloor(),
                      "room",
                      l.getRoom() == null ? "" : l.getRoom(),
                      "label",
                      l.getLabel(),
                      "active",
                      l.isActive());
                })
            .toList());
  }
}
