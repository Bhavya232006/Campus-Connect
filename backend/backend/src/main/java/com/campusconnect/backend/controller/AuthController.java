package com.campusconnect.backend.controller;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.campusconnect.backend.entity.Profile;
import com.campusconnect.backend.entity.User;
import com.campusconnect.backend.repository.ProfileRepository;
import com.campusconnect.backend.repository.UserRepository;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    private final org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate jdbc;

    public AuthController(UserRepository userRepository, ProfileRepository profileRepository, org.springframework.security.crypto.password.PasswordEncoder passwordEncoder, org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate jdbc) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.passwordEncoder = passwordEncoder;
        this.jdbc = jdbc;
    }

    private boolean validateStudentLogin(String email) {
        List<Profile> profiles = profileRepository.findByEmail(email);
        if (profiles.isEmpty()) {
            log.warn("Student login failed: no profile found for {}", email);
            return false;
        }

        Profile profile = profiles.get(0);
        String profileYear = profile.getYear();

        String sql = "SELECT c.year, c.section FROM classes c " +
                     "JOIN student_classes sc ON sc.class_id = c.id " +
                     "JOIN profiles p ON p.id = sc.student_id " +
                     "WHERE p.email = :email LIMIT 1";
        org.springframework.jdbc.core.namedparam.MapSqlParameterSource params = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource();
        params.addValue("email", email);
        List<Map<String, Object>> results = jdbc.queryForList(sql, params);

        if (results.isEmpty()) {
            log.warn("Student login failed: no class assignment found for {}", email);
            return false;
        }

        Map<String, Object> classInfo = results.get(0);
        String classYear = classInfo.get("year") != null ? String.valueOf(classInfo.get("year")) : null;

        if (profileYear != null && !profileYear.isBlank() && classYear != null && !classYear.isBlank() && !profileYear.equalsIgnoreCase(classYear)) {
            log.warn("Student login failed: profile year {} does not match class year {} for {}", profileYear, classYear, email);
            return false;
        }

        return true;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody(required = false) java.util.Map<String, Object> payload) {
        if (payload == null || payload.isEmpty()) {
            log.warn("Register called with empty body");
            return ResponseEntity.badRequest().body(java.util.Map.of("error", "Empty request body"));
        }
        String email = (String) payload.get("email");
        String password = (String) payload.get("password");
        String role = (String) payload.get("role");
        log.info("Register attempt for email={} role={}", email, role);

        if (email == null || email.isBlank() || password == null || password.isBlank() || role == null || role.isBlank()) {
            return ResponseEntity.badRequest().body(java.util.Map.of("error", "email, password and role are required"));
        }

        try {
            User user = new User();
            user.setEmail(email);
            user.setRole(role);
            user.setPassword(passwordEncoder.encode(password));
            User saved = userRepository.save(user);

            // create profile using provided profile fields (if any)
            try {
                Profile p = new Profile();
                p.setEmail(saved.getEmail());
                Object profileObj = payload.get("profile");
                if (profileObj instanceof java.util.Map) {
                    @SuppressWarnings("unchecked") java.util.Map<String, Object> pm = (java.util.Map<String, Object>) profileObj;
                    if (pm.get("full_name") != null) p.setFullName(String.valueOf(pm.get("full_name")));
                    if (pm.get("phone") != null) p.setPhone(String.valueOf(pm.get("phone")));
                    if (pm.get("department") != null) p.setDepartment(String.valueOf(pm.get("department")));
                    if (pm.get("year") != null) p.setYear(String.valueOf(pm.get("year")));
                    if (pm.get("student_id") != null) p.setStudentId(String.valueOf(pm.get("student_id")));
                    if (pm.get("registration_id") != null) p.setRegistrationId(String.valueOf(pm.get("registration_id")));
                } else {
                    // fallback: accept top-level fields
                    if (payload.get("full_name") != null) p.setFullName(String.valueOf(payload.get("full_name")));
                    if (payload.get("phone") != null) p.setPhone(String.valueOf(payload.get("phone")));
                    if (payload.get("department") != null) p.setDepartment(String.valueOf(payload.get("department")));
                    if (payload.get("year") != null) p.setYear(String.valueOf(payload.get("year")));
                    if (payload.get("student_id") != null) p.setStudentId(String.valueOf(payload.get("student_id")));
                }

                Profile savedProfile = profileRepository.save(p);

                // If student and class_id provided, link to student_classes
                if ("student".equalsIgnoreCase(role)) {
                    Object classIdObj = null;
                    if (profileObj instanceof java.util.Map) {
                        @SuppressWarnings("unchecked") java.util.Map<String, Object> pm = (java.util.Map<String, Object>) profileObj;
                        classIdObj = pm.get("class_id");
                    }
                    if (classIdObj == null && payload.get("class_id") != null) classIdObj = payload.get("class_id");
                    if (classIdObj != null) {
                        try {
                            long classId = Long.parseLong(String.valueOf(classIdObj));
                            String sql = "INSERT INTO student_classes (student_id, class_id) VALUES (:student_id, :class_id)";
                            org.springframework.jdbc.core.namedparam.MapSqlParameterSource params = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource();
                            params.addValue("student_id", savedProfile.getId());
                            params.addValue("class_id", classId);
                            jdbc.update(sql, params);
                        } catch (Exception ex) {
                            log.warn("Could not insert student_classes for student_id={} class_id={}: {}", savedProfile.getId(), payload.get("class_id"), ex.getMessage());
                        }
                    }
                }

            } catch (Exception e) {
                log.warn("Failed to create profile for {}: {}", saved.getEmail(), e.getMessage());
            }

            return ResponseEntity.ok(java.util.Map.of("email", saved.getEmail(), "role", saved.getRole()));
        } catch (DataIntegrityViolationException ex) {
            log.warn("Data integrity violation during register for {}: {}", email, ex.getMessage());
            return ResponseEntity.status(409).body(java.util.Map.of("error", "EMAIL_EXISTS", "message", "Email already registered"));
        } catch (Exception ex) {
            log.error("Unhandled error during register", ex);
            return ResponseEntity.status(500).body(java.util.Map.of("error", "Internal server error", "detail", ex.getMessage()));
        }
    }

    @PostMapping("/register/raw")
    public ResponseEntity<?> registerRaw(@RequestBody(required = false) String body) {
        log.info("Raw register payload received: {}", body);
        if (body == null || body.isBlank()) {
            return ResponseEntity.badRequest().body(java.util.Map.of("error", "Empty request body"));
        }
        com.fasterxml.jackson.databind.ObjectMapper om = new com.fasterxml.jackson.databind.ObjectMapper();
        try {
            User parsed = om.readValue(body, User.class);
            // return parsed fields (do not return password in real responses)
            return ResponseEntity.ok(java.util.Map.of("email", parsed.getEmail(), "role", parsed.getRole()));
        } catch (Exception e) {
            log.warn("Failed to parse body to User: {}", e.getMessage());
            return ResponseEntity.badRequest().body(java.util.Map.of("error", "parse_failed", "detail", e.getMessage(), "body", body));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody(required = false) User user) {
        if (user == null || user.getEmail() == null || user.getPassword() == null) {
            return ResponseEntity.badRequest().body(java.util.Map.of("error", "email and password are required"));
        }
        Optional<User> dbUserOpt = userRepository.findByEmailAndIsActive(user.getEmail(), true);
        if (dbUserOpt.isPresent()) {
            User dbUser = dbUserOpt.get();
            String stored = dbUser.getPassword();
            String raw = user.getPassword();
            try {
                // If password looks like BCrypt, validate with passwordEncoder
                if (stored != null && stored.startsWith("$2")) {
                    if (passwordEncoder.matches(raw, stored)) {
                        if ("student".equalsIgnoreCase(dbUser.getRole()) && !validateStudentLogin(dbUser.getEmail())) {
                            return ResponseEntity.status(401).body(java.util.Map.of(
                                "error", "INVALID_STUDENT_LOGIN",
                                "message", "Student must be assigned to a matching year and section before signing in."
                            ));
                        }
                        String token = java.util.UUID.randomUUID().toString();
                        return ResponseEntity.ok(java.util.Map.of(
                            "email", dbUser.getEmail(),
                            "role", dbUser.getRole(),
                            "token", token
                        ));
                    }
                } else {
                    // Legacy password format (likely plaintext). Allow login if raw equals stored, and upgrade to BCrypt.
                    if (stored != null && stored.equals(raw)) {
                        dbUser.setPassword(passwordEncoder.encode(raw));
                        userRepository.save(dbUser);
                        log.info("Upgraded legacy password for user {}", dbUser.getEmail());
                        if ("student".equalsIgnoreCase(dbUser.getRole()) && !validateStudentLogin(dbUser.getEmail())) {
                            return ResponseEntity.status(401).body(java.util.Map.of(
                                "error", "INVALID_STUDENT_LOGIN",
                                "message", "Student must be assigned to a matching year and section before signing in."
                            ));
                        }
                        String token = java.util.UUID.randomUUID().toString();
                        return ResponseEntity.ok(java.util.Map.of(
                            "email", dbUser.getEmail(),
                            "role", dbUser.getRole(),
                            "token", token
                        ));
                    }
                }
            } catch (Exception ex) {
                log.error("Error during password verification for {}: {}", user.getEmail(), ex.getMessage());
            }
        }
        return ResponseEntity.status(401).body(java.util.Map.of("error", "INVALID_CREDENTIALS"));
    }
}
