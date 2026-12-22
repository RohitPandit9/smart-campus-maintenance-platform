package com.campuscare.security;

import com.campuscare.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

/** Rejects JWTs belonging to users that have since been deactivated. */
public class ActiveAccountFilter extends OncePerRequestFilter {
  private final UserRepository users;

  public ActiveAccountFilter(UserRepository users) {
    this.users = users;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    var authentication = SecurityContextHolder.getContext().getAuthentication();
    if (authentication instanceof JwtAuthenticationToken jwt) {
      boolean active =
          users.findById(jwt.getToken().getSubject()).map(user -> user.isActive()).orElse(false);
      if (!active) {
        SecurityContextHolder.clearContext();
        response.sendError(
            HttpServletResponse.SC_UNAUTHORIZED, "Account is inactive or no longer exists.");
        return;
      }
    }
    chain.doFilter(request, response);
  }
}
