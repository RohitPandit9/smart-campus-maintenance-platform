package com.campuscare.security;

import com.campuscare.repository.UserRepository;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.*;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {
  private static final int MIN_SECRET_BYTES = 32;
  private static final int MIN_DISTINCT_CHARS = 8;
  private static final Set<String> KNOWN_INSECURE_SECRETS =
      Set.of(
          "MFXBASFoy3rlEMaOrtZowriaOe9d6r69HoAIkAqVXySqpFAgY+DdlPznyfqCiFj4eY9YJ7/6BQOOkvrfk/uN7w==",
          "local-development-secret-change-before-deploy-2026-very-long");
  private final String secret;

  public SecurityConfig(@Value("${campuscare.security.jwt-secret}") String secret) {
    if (secret == null || secret.isBlank())
      throw new IllegalStateException(
          "campuscare.security.jwt-secret (JWT_SECRET) is required and must be supplied by the"
              + " deployment environment.");
    if (!secret.equals(secret.trim()))
      throw new IllegalStateException(
          "campuscare.security.jwt-secret (JWT_SECRET) must not contain leading or trailing"
              + " whitespace.");
    if (secret.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES)
      throw new IllegalStateException(
          "campuscare.security.jwt-secret (JWT_SECRET) must be at least 32 bytes (256 bits) so it"
              + " is compatible with HS256.");
    if (secret.chars().distinct().count() < MIN_DISTINCT_CHARS)
      throw new IllegalStateException(
          "campuscare.security.jwt-secret (JWT_SECRET) does not contain enough character diversity;"
              + " generate a random secret.");
    if (KNOWN_INSECURE_SECRETS.contains(secret))
      throw new IllegalStateException(
          "campuscare.security.jwt-secret (JWT_SECRET) uses a known development/default value."
              + " Generate a new random secret.");
    this.secret = secret;
  }

  @Bean
  SecretKey jwtSecretKey() {
    return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
  }

  @Bean
  JwtEncoder jwtEncoder(SecretKey key) {
    return new NimbusJwtEncoder(new ImmutableSecret<>(key));
  }

  @Bean
  JwtDecoder jwtDecoder(SecretKey key) {
    return NimbusJwtDecoder.withSecretKey(key)
        .macAlgorithm(org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256)
        .build();
  }

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  SecurityFilterChain securityFilterChain(HttpSecurity http, UserRepository users)
      throws Exception {
    JwtGrantedAuthoritiesConverter roles = new JwtGrantedAuthoritiesConverter();
    roles.setAuthoritiesClaimName("role");
    roles.setAuthorityPrefix("ROLE_");
    JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(roles);
    http.csrf(csrf -> csrf.disable())
        .cors(cors -> {})
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        // Swagger/OpenAPI is intentionally NOT permitAll: documentation requires an authenticated
        // user (P7-001), while login/register/refresh/logout/health remain public.
        .authorizeHttpRequests(
            a ->
                a.requestMatchers(
                        "/api/auth/login",
                        "/api/auth/register",
                        "/api/auth/refresh",
                        "/api/auth/logout",
                        "/actuator/health")
                    .permitAll()
                    .anyRequest()
                    .authenticated())
        .oauth2ResourceServer(
            o ->
                o.jwt(j -> j.jwtAuthenticationConverter(converter))
                    .authenticationEntryPoint(
                        (request, response, ex) ->
                            writeError(
                                response,
                                HttpServletResponse.SC_UNAUTHORIZED,
                                "UNAUTHORIZED",
                                "Authentication required or token is invalid or expired."))
                    .accessDeniedHandler(
                        (request, response, ex) ->
                            writeError(
                                response,
                                HttpServletResponse.SC_FORBIDDEN,
                                "FORBIDDEN",
                                "You are not authorized to perform this action.")));
    http.addFilterAfter(new ActiveAccountFilter(users), BearerTokenAuthenticationFilter.class);
    return http.build();
  }

  private static void writeError(
      HttpServletResponse response, int status, String code, String message)
      throws java.io.IOException {
    response.setStatus(status);
    response.setContentType("application/json");
    response.setCharacterEncoding("UTF-8");
    response
        .getWriter()
        .write(
            "{\"success\":false,\"code\":\""
                + code
                + "\",\"message\":\""
                + message
                + "\",\"timestamp\":\""
                + Instant.now()
                + "\"}");
  }

  @Bean
  CorsConfigurationSource corsConfigurationSource(
      @Value("${campuscare.cors.allowed-origins}") String origins) {
    CorsConfiguration c = new CorsConfiguration();
    var allowed = Arrays.stream(origins.split(",", -1)).map(String::trim).toList();
    for (String value : allowed) {
      var uri = java.net.URI.create(value);
      if (uri.getHost() == null
          || uri.getUserInfo() != null
          || value.contains("*")
          || !value.equals(uri.getScheme() + "://" + uri.getRawAuthority())
          || !List.of("https", "http").contains(uri.getScheme())) {
        throw new IllegalArgumentException("Set explicit CORS origins without paths or wildcards.");
      }
    }
    c.setAllowedOrigins(allowed);
    c.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    c.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
    c.setAllowCredentials(false);
    UrlBasedCorsConfigurationSource s = new UrlBasedCorsConfigurationSource();
    s.registerCorsConfiguration("/**", c);
    return s;
  }
}
