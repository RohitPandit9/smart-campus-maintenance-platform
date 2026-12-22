package com.campuscare.service;

import com.campuscare.api.*;
import com.campuscare.domain.*;
import com.campuscare.repository.*;
import java.time.*;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
  private final UserRepository users;
  private final DepartmentRepository departments;
  private final PasswordEncoder encoder;
  private final JwtEncoder jwt;
  private final ImageStorage storage;
  private final RefreshTokenService refreshTokens;

  public AuthService(
      UserRepository users,
      DepartmentRepository departments,
      PasswordEncoder encoder,
      JwtEncoder jwt,
      ImageStorage storage,
      RefreshTokenService refreshTokens) {
    this.users = users;
    this.departments = departments;
    this.encoder = encoder;
    this.jwt = jwt;
    this.storage = storage;
    this.refreshTokens = refreshTokens;
  }

  public Views.AuthView login(Requests.Login r) {
    UserEntity u =
        users
            .findByEmailIgnoreCase(r.email().trim())
            .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));
    if (!u.isActive() || !encoder.matches(r.password(), u.getPasswordHash()))
      throw new IllegalArgumentException("Invalid email or password.");
    return authResponse(u);
  }

  public Views.AuthView register(Requests.Register r) {
    if (users.findByEmailIgnoreCase(r.email().trim()).isPresent())
      throw new IllegalArgumentException("An account with this email already exists.");
    UserEntity u = new UserEntity();
    u.setName(r.name().trim());
    u.setEmail(r.email().trim().toLowerCase());
    u.setPasswordHash(encoder.encode(r.password()));
    u.setRole("STUDENT");
    u.setCourse(r.course());
    u.setPhone(r.phone());
    users.save(u);
    return authResponse(u);
  }

  public Views.AuthView refresh(Requests.Refresh r) {
    var rotated = refreshTokens.rotate(r == null ? null : r.refreshToken());
    UserEntity u =
        users
            .findById(rotated.userId())
            .orElseThrow(
                () ->
                    new com.campuscare.security.InvalidTokenException("Account no longer exists."));
    if (!u.isActive()) {
      refreshTokens.revoke(rotated.rawToken());
      throw new com.campuscare.security.InvalidTokenException("Account is inactive.");
    }
    return new Views.AuthView(token(u), rotated.rawToken(), rotated.expiresAt(), view(u));
  }

  public Views.AuthView authResponse(UserEntity u) {
    var issued = refreshTokens.issue(u.getId());
    return new Views.AuthView(token(u), issued.rawToken(), issued.expiresAt(), view(u));
  }

  public Views.UserView me(String id) {
    return view(user(id));
  }

  public Views.UserView patch(String id, Requests.ProfilePatch p) {
    UserEntity u = user(id);
    if (p.name() != null) u.setName(p.name().trim());
    if (p.phone() != null) u.setPhone(p.phone().trim());
    if (p.profilePhoto() != null) {
      if (p.profilePhoto().isBlank()) u.setProfilePhoto(null);
      else if (p.profilePhoto().startsWith("data:image/"))
        u.setProfilePhoto(storage.storeDataUrl(p.profilePhoto(), "campuscare/profiles"));
      else if (!p.profilePhoto().equals(u.getProfilePhoto()))
        throw new IllegalArgumentException("Profile image must be uploaded as JPEG, PNG or WebP.");
    }
    u.setUpdatedAt(Instant.now());
    return view(users.save(u));
  }

  public Views.UserView view(UserEntity u) {
    String dn =
        departments
            .findById(u.getDepartmentId() == null ? "" : u.getDepartmentId())
            .map(DepartmentEntity::getName)
            .orElse("");
    return new Views.UserView(
        u.getId(),
        u.getName(),
        u.getEmail(),
        u.getRole(),
        u.getDepartmentId(),
        dn,
        u.getCourse(),
        u.getStudentId(),
        u.getDesignation(),
        u.getPhone(),
        u.getProfilePhoto(),
        u.isActive(),
        u.getCreatedAt(),
        Map.of(
            "complaintUpdates",
            u.isPrefComplaintUpdates(),
            "assignments",
            u.isPrefAssignments(),
            "comments",
            u.isPrefComments(),
            "slaAlerts",
            u.isPrefSlaAlerts()));
  }

  public UserEntity user(String id) {
    return users.findById(id).orElseThrow(() -> new NoSuchElementException("User not found"));
  }

  private String token(UserEntity u) {
    Instant now = Instant.now();
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .issuer("campuscare-api")
            .issuedAt(now)
            .expiresAt(now.plus(Duration.ofMinutes(30)))
            .subject(u.getId())
            .claim("role", u.getRole())
            .claim("email", u.getEmail())
            .build();
    JwsHeader headers = JwsHeader.with(MacAlgorithm.HS256).build();
    return jwt.encode(JwtEncoderParameters.from(headers, claims)).getTokenValue();
  }

  public void changePassword(String id, Requests.PasswordChange p) {
    UserEntity u = user(id);
    if (!encoder.matches(p.currentPassword(), u.getPasswordHash()))
      throw new IllegalArgumentException("Current password is incorrect.");
    u.setPasswordHash(encoder.encode(p.newPassword()));
    u.setUpdatedAt(Instant.now());
    users.save(u);
  }

  public Views.UserView preferences(String id) {
    return me(id);
  }

  public Views.UserView updatePreferences(String id, Requests.Preferences p) {
    UserEntity u = user(id);
    if (p.complaintUpdates() != null) u.setPrefComplaintUpdates(p.complaintUpdates());
    if (p.assignments() != null) u.setPrefAssignments(p.assignments());
    if (p.comments() != null) u.setPrefComments(p.comments());
    if (p.slaAlerts() != null) u.setPrefSlaAlerts(p.slaAlerts());
    return view(users.save(u));
  }
}
