package com.campusconnect.backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(HealthController.class);
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public HealthController(org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/")
    public String root() {
        return "Backend is running successfully 🚀";
    }

    @GetMapping("/health")
    public java.util.Map<String, Object> health() {
        try {
            Integer v = jdbc.queryForObject("SELECT 1", Integer.class);
            return java.util.Map.of("status", "ok", "db", v == 1 ? "ok" : "unknown");
        } catch (Exception ex) {
            log.warn("Health check DB query failed: {}", ex.getMessage());
            return java.util.Map.of("status", "error", "db", "unreachable", "detail", ex.getMessage());
        }
    }
}
