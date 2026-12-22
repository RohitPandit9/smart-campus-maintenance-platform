package com.campuscare.controller;

import com.campuscare.repository.*;
import com.campuscare.security.CurrentUser;
import com.campuscare.service.ComplaintService;
import com.campuscare.service.LocalImageStorage;
import java.util.NoSuchElementException;
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("demo")
public record LocalImageController(
    LocalImageStorage storage,
    ComplaintRepository complaints,
    ResolutionRepository resolutions,
    UserRepository users,
    ComplaintService access) {
  @GetMapping("/api/files/{name}")
  public ResponseEntity<byte[]> get(@PathVariable String name) {
    String type = storage.contentType(name);
    String url = LocalImageStorage.PREFIX + name;
    boolean allowed =
        complaints
            .findByImageUrl(url)
            .or(
                () ->
                    resolutions
                        .findByEvidenceImageUrl(url)
                        .flatMap(row -> complaints.findByComplaintNumber(row.getComplaintId())))
            .map(access::canAccess)
            .orElseGet(
                () ->
                    users
                        .findByProfilePhoto(url)
                        .filter(
                            user ->
                                user.getId().equals(CurrentUser.id())
                                    || "ADMIN".equals(CurrentUser.role()))
                        .isPresent());
    if (!allowed) throw new NoSuchElementException("Image not found.");
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .contentType(MediaType.parseMediaType(type))
        .body(storage.read(name));
  }
}
