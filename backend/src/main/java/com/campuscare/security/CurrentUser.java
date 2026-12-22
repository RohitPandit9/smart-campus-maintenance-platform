package com.campuscare.security;

import java.util.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

public final class CurrentUser {
  private CurrentUser() {}

  public static String id() {
    var a = SecurityContextHolder.getContext().getAuthentication();
    if (a instanceof JwtAuthenticationToken j) return j.getToken().getSubject();
    throw new IllegalStateException("Not authenticated");
  }

  public static String role() {
    var a = SecurityContextHolder.getContext().getAuthentication();
    if (a instanceof JwtAuthenticationToken j) return j.getToken().getClaimAsString("role");
    throw new IllegalStateException("Not authenticated");
  }
}
