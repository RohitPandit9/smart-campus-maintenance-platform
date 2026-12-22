package com.campuscare.controller;

import com.campuscare.api.*;
import com.campuscare.security.CurrentUser;
import com.campuscare.service.AuthService;
import com.campuscare.service.RefreshTokenService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class AuthController {
  private final AuthService auth;
  private final RefreshTokenService refreshTokens;

  public AuthController(AuthService a, RefreshTokenService t) {
    auth = a;
    refreshTokens = t;
  }

  @PostMapping("/auth/login")
  public ApiEnvelope<Views.AuthView> login(@Valid @RequestBody Requests.Login r) {
    return ApiEnvelope.ok("Login successful", auth.login(r));
  }

  @PostMapping("/auth/register")
  public ApiEnvelope<Views.AuthView> register(@Valid @RequestBody Requests.Register r) {
    return ApiEnvelope.ok("Account created", auth.register(r));
  }

  @PostMapping("/auth/refresh")
  public ApiEnvelope<Views.AuthView> refresh(@Valid @RequestBody Requests.Refresh r) {
    return ApiEnvelope.ok("Token refreshed", auth.refresh(r));
  }

  /**
   * Revokes the presented refresh token so it can never be reused. The JWT access token is
   * stateless: any previously issued access token stays valid until its own 30-minute expiry, which
   * is why short access-token lifetimes are paired with rotating refresh tokens.
   */
  @PostMapping("/auth/logout")
  public ApiEnvelope<Void> logout(@RequestBody(required = false) Requests.Refresh body) {
    refreshTokens.revoke(body == null ? null : body.refreshToken());
    return ApiEnvelope.ok("Logged out", null);
  }

  @GetMapping("/users/me")
  public ApiEnvelope<Views.UserView> me() {
    return ApiEnvelope.ok(auth.me(CurrentUser.id()));
  }

  @PatchMapping("/users/me")
  public ApiEnvelope<Views.UserView> patch(@RequestBody Requests.ProfilePatch p) {
    return ApiEnvelope.ok(auth.patch(CurrentUser.id(), p));
  }

  @PutMapping("/users/me/password")
  public ApiEnvelope<Void> password(@Valid @RequestBody Requests.PasswordChange p) {
    auth.changePassword(CurrentUser.id(), p);
    return ApiEnvelope.ok("Password updated", null);
  }

  @GetMapping("/users/me/notification-preferences")
  public ApiEnvelope<Map<String, Boolean>> prefs() {
    return ApiEnvelope.ok(auth.me(CurrentUser.id()).notificationPreferences());
  }

  @PutMapping("/users/me/notification-preferences")
  public ApiEnvelope<Map<String, Boolean>> updatePrefs(@RequestBody Requests.Preferences p) {
    return ApiEnvelope.ok(auth.updatePreferences(CurrentUser.id(), p).notificationPreferences());
  }
}
