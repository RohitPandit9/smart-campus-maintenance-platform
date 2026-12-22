package com.campuscare.config;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

import com.campuscare.domain.UserEntity;
import com.campuscare.repository.*;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Verifies the SEC-002 fix: no account is created unless it is explicitly configured, demo seeding
 * never creates an administrator, and weak bootstrap passwords fail fast.
 */
class DataSeederSecurityTest {

  private UserRepository users;
  private DepartmentRepository departments;
  private CategoryRepository categories;
  private BuildingRepository buildings;
  private LocationRepository locations;
  private SlaRuleRepository sla;
  private PasswordEncoder encoder;

  @BeforeEach
  void setUp() {
    users = mock(UserRepository.class);
    departments = mock(DepartmentRepository.class);
    categories = mock(CategoryRepository.class);
    buildings = mock(BuildingRepository.class);
    locations = mock(LocationRepository.class);
    sla = mock(SlaRuleRepository.class);
    encoder = mock(PasswordEncoder.class);

    when(departments.count()).thenReturn(1L);
    when(categories.count()).thenReturn(1L);
    when(buildings.count()).thenReturn(1L);
    when(locations.count()).thenReturn(1L);
    when(sla.count()).thenReturn(1L);
    when(users.count()).thenReturn(0L);
    when(users.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
    when(encoder.encode(anyString())).thenReturn("bcrypt-hash");
  }

  private ApplicationRunner runner(
      boolean demoUsers,
      String studentPassword,
      String staffPassword,
      String adminEmail,
      String adminPassword) {
    return new DataSeeder()
        .seed(
            users,
            departments,
            categories,
            buildings,
            locations,
            sla,
            encoder,
            demoUsers,
            studentPassword,
            staffPassword,
            adminEmail,
            adminPassword,
            "Facility Administrator");
  }

  @Test
  void createsNoAccountsWhenNothingIsExplicitlyConfigured() throws Exception {
    runner(false, "", "", "", "").run(null);

    verify(users, never()).save(any(UserEntity.class));
  }

  @Test
  void explicitlyConfiguredBootstrapCreatesExactlyOneAdministrator() throws Exception {
    runner(false, "", "", "root.admin@campus.edu", "strong-bootstrap-password").run(null);

    ArgumentCaptor<UserEntity> saved = ArgumentCaptor.forClass(UserEntity.class);
    verify(users, times(1)).save(saved.capture());
    UserEntity admin = saved.getValue();
    assertEquals("ADMIN", admin.getRole());
    assertEquals("root.admin@campus.edu", admin.getEmail());
    assertEquals("bcrypt-hash", admin.getPasswordHash());
  }

  @Test
  void demoSeedingCreatesOnlyStudentAndStaffAccounts() throws Exception {
    runner(true, "student-password", "staff-password", "", "").run(null);

    ArgumentCaptor<UserEntity> saved = ArgumentCaptor.forClass(UserEntity.class);
    verify(users, times(12)).save(saved.capture());
    List<UserEntity> accounts = saved.getAllValues();
    assertTrue(accounts.stream().noneMatch(u -> "ADMIN".equals(u.getRole())));
    assertEquals(8, accounts.stream().filter(u -> "STUDENT".equals(u.getRole())).count());
    assertEquals(4, accounts.stream().filter(u -> "STAFF".equals(u.getRole())).count());
  }

  @Test
  void shortBootstrapPasswordFailsStartup() {
    IllegalStateException error =
        assertThrows(
            IllegalStateException.class,
            () -> runner(false, "", "", "root.admin@campus.edu", "short-pass").run(null));
    assertTrue(error.getMessage().contains("at least 12 characters"));
    verify(users, never()).save(any(UserEntity.class));
  }

  @Test
  void incompleteBootstrapConfigurationFailsStartup() {
    assertThrows(
        IllegalStateException.class,
        () -> runner(false, "", "", "root.admin@campus.edu", "").run(null));
    verify(users, never()).save(any(UserEntity.class));
  }

  @Test
  void demoUsersRequireTheirPasswords() {
    assertThrows(
        IllegalStateException.class, () -> runner(true, "", "staff-password", "", "").run(null));
    assertThrows(
        IllegalStateException.class, () -> runner(true, "student-password", "", "", "").run(null));
  }
}
