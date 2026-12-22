package com.campuscare.config;

import com.campuscare.domain.*;
import com.campuscare.repository.*;
import java.util.*;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataSeeder {
  @org.springframework.beans.factory.annotation.Autowired
  private org.springframework.core.env.Environment environment;

  private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
  private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

  @Bean
  ApplicationRunner seed(
      UserRepository users,
      DepartmentRepository departments,
      CategoryRepository categories,
      BuildingRepository buildings,
      LocationRepository locations,
      SlaRuleRepository sla,
      PasswordEncoder encoder,
      @Value("${campuscare.seed.demo-users:false}") boolean demoUsersEnabled,
      @Value("${campuscare.seed.demo-student-password:}") String demoStudentPassword,
      @Value("${campuscare.seed.demo-staff-password:}") String demoStaffPassword,
      @Value("${campuscare.bootstrap.admin-email:}") String bootstrapAdminEmail,
      @Value("${campuscare.bootstrap.admin-password:}") String bootstrapAdminPassword,
      @Value("${campuscare.bootstrap.admin-name:Facility Administrator}")
          String bootstrapAdminName) {
    return args -> {
      if (environment != null && environment.matchesProfiles("production", "prod", "public")) {
        if (demoUsersEnabled)
          throw new IllegalStateException("Disable demo seeding before public use.");
        String origins = environment.getProperty("campuscare.cors.allowed-origins", "");
        if (origins.isBlank()
            || java.util.Arrays.stream(origins.split(","))
                .map(String::trim)
                .anyMatch(origin -> !origin.startsWith("https://") || origin.contains("*"))) {
          throw new IllegalStateException(
              "Configure explicit HTTPS frontend origins for public use.");
        }
      }
      String adminEmail = bootstrapAdminEmail == null ? "" : bootstrapAdminEmail.trim();
      String adminPassword = bootstrapAdminPassword == null ? "" : bootstrapAdminPassword;
      String adminName =
          bootstrapAdminName == null || bootstrapAdminName.isBlank()
              ? "Facility Administrator"
              : bootstrapAdminName.trim();

      validateBootstrapAdmin(adminEmail, adminPassword, adminName);
      if (demoUsersEnabled) {
        validatePassword(
            "campuscare.seed.demo-student-password (DEMO_STUDENT_PASSWORD)",
            demoStudentPassword,
            8);
        validatePassword(
            "campuscare.seed.demo-staff-password (DEMO_STAFF_PASSWORD)", demoStaffPassword, 8);
      }

      if (departments.count() == 0) {
        String[][] ds = {
          {
            "dept-electrical",
            "Electrical Maintenance",
            "Power supply, lighting, fans, sockets and HVAC systems across campus."
          },
          {
            "dept-plumbing",
            "Plumbing & Water",
            "Water supply, leakage, drainage, taps and washroom plumbing."
          },
          {
            "dept-civil",
            "Civil & Housekeeping",
            "Furniture, infrastructure repairs, painting and campus cleanliness."
          },
          {
            "dept-it",
            "IT & Network Services",
            "Wi-Fi, LAN, lab computers, projectors and AV equipment."
          }
        };
        for (String[] x : ds) {
          DepartmentEntity d = new DepartmentEntity();
          d.setId(x[0]);
          d.setName(x[1]);
          d.setDescription(x[2]);
          departments.save(d);
        }
      }
      if (categories.count() == 0) {
        String[][] cs = {
          {"cat-electrical", "Electrical", "dept-electrical"},
          {"cat-plumbing", "Plumbing", "dept-plumbing"},
          {"cat-furniture", "Furniture", "dept-civil"},
          {"cat-housekeeping", "Housekeeping", "dept-civil"},
          {"cat-network-and-it", "Network & IT", "dept-it"},
          {"cat-lab-equipment", "Lab Equipment", "dept-it"},
          {"cat-infrastructure", "Infrastructure", "dept-civil"},
          {"cat-hvac", "HVAC", "dept-electrical"}
        };
        for (String[] x : cs) {
          CategoryEntity c = new CategoryEntity();
          c.setId(x[0]);
          c.setName(x[1]);
          c.setDepartmentId(x[2]);
          categories.save(c);
        }
      }
      if (buildings.count() == 0) {
        String[][] bs = {
          {"bld-academic", "Main Academic Block", "A,B", "4", "Classrooms & Seminar Halls"},
          {"bld-science", "Science & Labs Complex", "S", "3", "Laboratories & Research Labs"},
          {"bld-library", "Library & Admin Building", "L", "3", "Library, Offices & Exam Hall"},
          {"bld-hostel-a", "Hostel Block A", "HA", "5", "Boys Hostel"},
          {"bld-hostel-b", "Hostel Block B", "HB", "5", "Girls Hostel"}
        };
        for (String[] x : bs) {
          BuildingEntity b = new BuildingEntity();
          b.setId(x[0]);
          b.setName(x[1]);
          b.setBlocksCsv(x[2]);
          b.setFloors(Integer.valueOf(x[3]));
          b.setUsageDescription(x[4]);
          buildings.save(b);
        }
      }
      if (locations.count() == 0) {
        String[][] ls = {
          {"loc-1", "bld-academic", "A", "2", "204"},
          {"loc-2", "bld-academic", "A", "3", "Seminar Hall 3"},
          {"loc-3", "bld-academic", "B", "1", "108"},
          {"loc-4", "bld-academic", "B", "3", "312"},
          {"loc-5", "bld-academic", "A", "4", "Exam Hall"},
          {"loc-6", "bld-science", "S", "1", "Physics Lab 2"},
          {"loc-7", "bld-science", "S", "2", "CS Lab 1"},
          {"loc-8", "bld-science", "S", "1", "Biology Lab"},
          {"loc-9", "bld-science", "S", "0", "Rear Parking"},
          {"loc-10", "bld-library", "L", "2", "Washroom (M)"},
          {"loc-11", "bld-library", "L", "0", "Canteen Entrance"},
          {"loc-12", "bld-library", "L", "3", "Reading Hall"},
          {"loc-13", "bld-hostel-a", "HA", "2", "Washroom (2F)"},
          {"loc-14", "bld-hostel-a", "HA", "1", "Room 112"},
          {"loc-15", "bld-hostel-a", "HA", "0", "Lobby / Wi-Fi Rack"},
          {"loc-16", "bld-hostel-b", "HB", "1", "Common Room"},
          {"loc-17", "bld-hostel-b", "HB", "0", "Main Gate"}
        };
        for (String[] x : ls) {
          LocationEntity l = new LocationEntity();
          l.setId(x[0]);
          l.setBuildingId(x[1]);
          l.setBlockName(x[2]);
          l.setFloor(x[3]);
          l.setRoom(x[4]);
          l.setLabel(
              "Block "
                  + x[2]
                  + " · "
                  + (x[3].equals("0") ? "Ground" : "Floor " + x[3])
                  + " · "
                  + (x[4].matches("[0-9]+") ? "Room " + x[4] : x[4]));
          locations.save(l);
        }
      }
      if (sla.count() == 0) {
        int[][] rules = {{1, 8}, {2, 24}, {8, 72}, {24, 120}};
        String[] ps = {"CRITICAL", "HIGH", "MEDIUM", "LOW"};
        for (int i = 0; i < ps.length; i++) {
          SlaRuleEntity s = new SlaRuleEntity();
          s.setPriority(ps[i]);
          s.setAcknowledgeHours(rules[i][0]);
          s.setResolveHours(rules[i][1]);
          sla.save(s);
        }
      }
      if (users.count() == 0) {
        if (!adminEmail.isEmpty()) {
          UserEntity admin = new UserEntity();
          admin.setName(adminName);
          admin.setEmail(adminEmail.toLowerCase(Locale.ROOT));
          admin.setPasswordHash(encoder.encode(adminPassword));
          admin.setRole("ADMIN");
          admin.setDesignation("Administrator");
          users.save(admin);
          log.info("Bootstrap administrator account created for {}.", adminEmail);
        }
        if (demoUsersEnabled) {
          seedDemoUsers(users, encoder, demoStudentPassword, demoStaffPassword);
          log.info("Development demo user accounts were seeded because DEMO_USERS_ENABLED=true.");
        }
        if (adminEmail.isEmpty()) {
          log.warn(
              "No bootstrap administrator was configured. Set BOOTSTRAP_ADMIN_EMAIL and"
                  + " BOOTSTRAP_ADMIN_PASSWORD if this deployment needs an administrator.");
        }
      } else if (!adminEmail.isEmpty()) {
        log.info("User accounts already exist; bootstrap administrator creation was skipped.");
      }
    };
  }

  private static void validateBootstrapAdmin(String email, String password, String name) {
    boolean hasEmail = !email.isEmpty();
    boolean hasPassword = password != null && !password.isBlank();
    if (hasEmail != hasPassword) {
      throw new IllegalStateException(
          "BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must be configured together.");
    }
    if (!hasEmail) {
      return;
    }
    if (!EMAIL.matcher(email).matches() || email.length() > 190) {
      throw new IllegalStateException(
          "BOOTSTRAP_ADMIN_EMAIL must be a valid email address of at most 190 characters.");
    }
    if (name.length() > 100) {
      throw new IllegalStateException("BOOTSTRAP_ADMIN_NAME must be at most 100 characters.");
    }
    validatePassword(
        "campuscare.bootstrap.admin-password (BOOTSTRAP_ADMIN_PASSWORD)", password, 12);
  }

  private static void validatePassword(String property, String password, int minLength) {
    if (password == null || password.isBlank()) {
      throw new IllegalStateException(
          property + " must be configured when the related seeding option is enabled.");
    }
    if (password.length() < minLength) {
      throw new IllegalStateException(property + " must be at least " + minLength + " characters.");
    }
    if (password.length() > 72) {
      // BCrypt only uses the first 72 bytes, so longer values would be silently truncated.
      throw new IllegalStateException(property + " must be at most 72 characters.");
    }
  }

  private void seedDemoUsers(
      UserRepository users, PasswordEncoder enc, String studentPassword, String staffPassword) {
    seedUser(
        users,
        enc,
        "u-st-1",
        "Aarav Sharma",
        "student@campus.edu",
        studentPassword,
        "STUDENT",
        null,
        "B.Tech CSE — Final Year",
        null,
        "+91 98220 11223");
    seedUser(
        users,
        enc,
        "u-st-2",
        "Priya Verma",
        "priya.verma@campus.edu",
        studentPassword,
        "STUDENT",
        null,
        "B.Tech ECE — Year 3",
        null,
        "+91 98220 22334");
    seedUser(
        users,
        enc,
        "u-st-3",
        "Rohan Kulkarni",
        "rohan.kulkarni@campus.edu",
        studentPassword,
        "STUDENT",
        null,
        "B.Tech Mechanical — Year 2",
        null,
        "+91 98220 33445");
    seedUser(
        users,
        enc,
        "u-st-4",
        "Sneha Patil",
        "sneha.patil@campus.edu",
        studentPassword,
        "STUDENT",
        null,
        "MBA — Year 1",
        null,
        "+91 98220 44556");
    seedUser(
        users,
        enc,
        "u-st-5",
        "Aditya Joshi",
        "aditya.joshi@campus.edu",
        studentPassword,
        "STUDENT",
        null,
        "B.Tech IT — Year 4",
        null,
        "+91 98220 55667");
    seedUser(
        users,
        enc,
        "u-st-6",
        "Kavya Nair",
        "kavya.nair@campus.edu",
        studentPassword,
        "STUDENT",
        null,
        "B.Sc Physics — Year 2",
        null,
        "+91 98220 66778");
    seedUser(
        users,
        enc,
        "u-st-7",
        "Vikram Singh",
        "vikram.singh@campus.edu",
        studentPassword,
        "STUDENT",
        null,
        "B.Tech Civil — Year 3",
        null,
        "+91 98220 77889");
    seedUser(
        users,
        enc,
        "u-st-8",
        "Ananya Iyer",
        "ananya.iyer@campus.edu",
        studentPassword,
        "STUDENT",
        null,
        "B.Tech CSE — Year 2",
        null,
        "+91 98220 88990");
    users
        .findById("u-st-8")
        .ifPresent(
            inactive -> {
              inactive.setActive(false);
              users.save(inactive);
            });
    seedUser(
        users,
        enc,
        "u-stf-1",
        "Suresh Pawar",
        "staff@campus.edu",
        staffPassword,
        "STAFF",
        "dept-electrical",
        null,
        "Electrician — Senior",
        "+91 98500 10001");
    seedUser(
        users,
        enc,
        "u-stf-2",
        "Mahesh Kumar",
        "mahesh.kumar@campus.edu",
        staffPassword,
        "STAFF",
        "dept-plumbing",
        null,
        "Plumbing Technician",
        "+91 98500 10002");
    seedUser(
        users,
        enc,
        "u-stf-3",
        "Sunita Rathod",
        "sunita.rathod@campus.edu",
        staffPassword,
        "STAFF",
        "dept-civil",
        null,
        "Housekeeping Supervisor",
        "+91 98500 10003");
    seedUser(
        users,
        enc,
        "u-stf-4",
        "Deepak Bhosale",
        "deepak.bhosale@campus.edu",
        staffPassword,
        "STAFF",
        "dept-it",
        null,
        "Network Engineer",
        "+91 98500 10004");
  }

  private void seedUser(
      UserRepository repo,
      PasswordEncoder enc,
      String id,
      String name,
      String email,
      String password,
      String role,
      String dep,
      String course,
      String designation,
      String phone) {
    if (repo.findByEmailIgnoreCase(email).isPresent()) {
      log.warn("Demo user account {} already exists; leaving it unchanged.", email);
      return;
    }
    UserEntity u = new UserEntity();
    u.setId(id);
    u.setName(name);
    u.setEmail(email);
    u.setPasswordHash(enc.encode(password));
    u.setRole(role);
    u.setDepartmentId(dep);
    u.setCourse(course);
    u.setDesignation(designation);
    u.setPhone(phone);
    repo.save(u);
  }
}
