package com.campusconnect.backend;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.client.RestTemplate;

import com.campusconnect.backend.entity.User;
import com.campusconnect.backend.repository.UserRepository;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
public class AuthIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate jdbc;

    private final RestTemplate rest = new RestTemplate();

    private String url(String path) { return "http://localhost:" + port + path; }

    @Test
    @SuppressWarnings("unchecked")
    public void registerAndLoginFlow() {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        String uniqueEmail = "itest+user_" + System.currentTimeMillis() + "@example.com";
        String payload = "{\"email\":\"" + uniqueEmail + "\",\"password\":\"pass\",\"role\":\"student\"}";

        ResponseEntity<Map<String, Object>> r1 = rest.postForEntity(url("/api/auth/register"), new HttpEntity<>(payload, h), (Class<Map<String, Object>>) (Class<?>) Map.class);
        assertThat(r1.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r1.getBody()).containsKeys("email","role");

        // Now login with plain password (should match hashed password in DB)
        String login = "{\"email\":\"itest+user@example.com\",\"password\":\"pass\"}";
        ResponseEntity<Map<String, Object>> r2 = rest.postForEntity(url("/api/auth/login"), new HttpEntity<>(login, h), (Class<Map<String, Object>>) (Class<?>) Map.class);
        assertThat(r2.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r2.getBody()).containsKeys("email","role","token");
    }

    @Test
    @SuppressWarnings("unchecked")
    public void deletingAllowedEmailRevokesLogin() {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        String uniqueEmail = "revoked_user_" + System.currentTimeMillis() + "@example.com";
        String registerPayload = "{\"email\":\"" + uniqueEmail + "\",\"password\":\"pass\",\"role\":\"student\"}";

        ResponseEntity<Map<String, Object>> registerResponse = rest.postForEntity(url("/api/auth/register"), new HttpEntity<>(registerPayload, h), (Class<Map<String, Object>>) (Class<?>) Map.class);
        assertThat(registerResponse.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(registerResponse.getBody()).containsEntry("email", uniqueEmail);

        String allowedEmailPayload = "{\"email\":\"" + uniqueEmail + "\",\"role\":\"student\",\"is_used\":true}";
        ResponseEntity<Map<String, Object>> allowedEmailResponse = rest.postForEntity(url("/api/allowed_emails"), new HttpEntity<>(allowedEmailPayload, h), (Class<Map<String, Object>>) (Class<?>) Map.class);
        assertThat(allowedEmailResponse.getStatusCode()).isEqualTo(HttpStatus.OK);

        Object idObj = jdbc.queryForObject(
            "SELECT id FROM allowed_emails WHERE email = :email",
            Map.of("email", uniqueEmail),
            Object.class
        );
        assertThat(idObj).isNotNull();
        String id = String.valueOf(idObj);

        String deleteUrl = url("/api/allowed_emails/" + id);
        ResponseEntity<Map<String, Object>> deleteResponse = rest.exchange(deleteUrl, org.springframework.http.HttpMethod.DELETE, new HttpEntity<>(h), (Class<Map<String, Object>>) (Class<?>) Map.class);
        assertThat(deleteResponse.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(deleteResponse.getBody()).containsEntry("deleted", true);

        String loginPayload = "{\"email\":\"" + uniqueEmail + "\",\"password\":\"pass\"}";
        try {
            rest.postForEntity(url("/api/auth/login"), new HttpEntity<>(loginPayload, h), String.class);
            assertThat(true).as("Expected login to fail with 401, but it succeeded").isFalse();
        } catch (org.springframework.web.client.HttpClientErrorException ex) {
            assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        }
    }


    @Test
    @SuppressWarnings("unchecked")
    public void legacyPasswordIsAcceptedAndUpgraded() {
        // create a user directly in the DB with a legacy plaintext password
        String legacyEmail = "legacy_user_" + System.currentTimeMillis() + "@example.com";
        User u = new User();
        u.setEmail(legacyEmail);
        u.setPassword("plaintextpass");
        u.setRole("admin");
        userRepository.save(u);

        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        String login = "{\"email\":\"" + legacyEmail + "\",\"password\":\"plaintextpass\"}";

        ResponseEntity<Map<String, Object>> r = rest.postForEntity(url("/api/auth/login"), new HttpEntity<>(login, h), (Class<Map<String, Object>>) (Class<?>) Map.class);
        assertThat(r.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r.getBody()).containsKeys("email","role","token");

        // confirm the stored password was upgraded to BCrypt
        User after = userRepository.findByEmail(legacyEmail).get();
        assertThat(after.getPassword()).startsWith("$2");
        assertThat(passwordEncoder.matches("plaintextpass", after.getPassword())).isTrue();
    }
}