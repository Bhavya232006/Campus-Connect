package com.campusconnect.backend.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class TableController {

    private static final Logger log = LoggerFactory.getLogger(TableController.class);

    private final NamedParameterJdbcTemplate jdbc;

    // List of tables we allow the generic controller to operate on (from migrations)
    // IMPORTANT: Keep this list in sync with schema.sql and only add tables that
    // are safe for generic CRUD access from the frontend.
    private static final Set<String> ALLOWED_TABLES = Set.of(
            "users", "profiles", "subjects", "classes", "student_classes", "attendance", "announcements",
            "study_materials", "timetable", "grades", "assignments", "assignment_submissions",
            "fees", "events", "allowed_emails", "teacher_classes", "library", "grievances", "lost_found"
    );

    public TableController(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private boolean isSafeName(String name) {
        return name != null && name.matches("[A-Za-z0-9_]+");
    }

    /**
     * Normalize table name (trim + lowercase + replace hyphens with underscores) and verify it's allowed.
     * Returns normalized table name for use in SQL construction.
     */
    private String normalizeTable(String table) {
        if (table == null) throw new IllegalArgumentException("Table not allowed: null");
        String t = table.trim().toLowerCase().replace("-", "_");
        if (!ALLOWED_TABLES.contains(t)) {
            log.warn("Attempt to access disallowed table '{}'. Allowed tables: {}", table, ALLOWED_TABLES);
            throw new IllegalArgumentException("Table not allowed: " + table);
        }
        return t;
    }

    @GetMapping("/{table}")
    public List<Map<String, Object>> list(@PathVariable String table, @RequestParam Map<String, String> all) {
        String t = normalizeTable(table);
        // Support Supabase-style 'select' query param for selecting specific columns.
        // If 'select' is provided, validate column names and apply to SELECT clause,
        // otherwise fall back to SELECT * and use remaining params as WHERE filters.
        Map<String, String> filters = new HashMap<>(all);
        String selectClause = "*";
        if (filters.containsKey("select")) {
            String sel = filters.remove("select");
            if (sel != null && !sel.isBlank()) {
                sel = sel.trim();
                if (!"*".equals(sel)) {
                    String[] cols = sel.split(",");
                    StringBuilder sb = new StringBuilder();
                    boolean firstCol = true;
                    for (String c : cols) {
                        String col = c.trim();
                        if (!isSafeName(col)) throw new IllegalArgumentException("Invalid select column: " + col);
                        if (!firstCol) sb.append(", ");
                        sb.append(col);
                        firstCol = false;
                    }
                    selectClause = sb.toString();
                }
            }
        }

        StringBuilder sql = new StringBuilder("SELECT ").append(selectClause).append(" FROM ").append(t);
        MapSqlParameterSource params = new MapSqlParameterSource();
        if (!filters.isEmpty()) {
            sql.append(" WHERE ");
            boolean first = true;
            for (Map.Entry<String, String> e : filters.entrySet()) {
                String key = e.getKey();
                if (!isSafeName(key)) throw new IllegalArgumentException("Invalid parameter: " + key);
                if (!first) sql.append(" AND ");
                sql.append(key).append(" = :").append(key);
                params.addValue(key, e.getValue());
                first = false;
            }
        }
        return jdbc.queryForList(sql.toString(), params);
    }

    @GetMapping("/{table}/{id}")
    public Map<String, Object> get(@PathVariable String table, @PathVariable String id) {
        String t = normalizeTable(table);
        String sql = "SELECT * FROM " + t + " WHERE id = :id";
        try {
            return jdbc.queryForMap(sql, Map.of("id", id));
        } catch (EmptyResultDataAccessException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Row not found");
        }
    }

    @PostMapping("/{table}")
    public org.springframework.http.ResponseEntity<Map<String, Object>> insert(@PathVariable String table, @RequestBody Map<String, Object> body) {
        try {
            String t = normalizeTable(table);
            if (body == null || body.isEmpty()) {
                return org.springframework.http.ResponseEntity.badRequest().body(Map.of("error", "Empty body"));
            }
            Map<String, Object> res = insertInternal(t, new HashMap<>(body));
            return org.springframework.http.ResponseEntity.ok(res);
        } catch (org.springframework.dao.DataAccessException dae) {
            // Unwrap root cause for clearer messaging (MySQL errors are often nested)
            Throwable root = dae;
            while (root.getCause() != null) root = root.getCause();
            String msg = root.getMessage() != null ? root.getMessage() : dae.getMessage();
            log.warn("Insert failed for {}: {}", table, msg, dae);
            return org.springframework.http.ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Insert failed", "detail", msg));
        } catch (IllegalArgumentException iae) {
            return org.springframework.http.ResponseEntity.badRequest().body(Map.of("error", "Invalid input", "detail", iae.getMessage()));
        } catch (Exception ex) {
            log.error("Unexpected error inserting into {}: {}", table, ex.getMessage(), ex);
            Throwable root = ex;
            while (root.getCause() != null) root = root.getCause();
            return org.springframework.http.ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", "Internal server error", "detail", root.getMessage() != null ? root.getMessage() : ex.getMessage()));
        }
    }

    private Map<String, Object> insertInternal(String table, Map<String, Object> payload) {
        log.info("Insert request into {} payload={}", table, payload);
        StringBuilder cols = new StringBuilder();
        StringBuilder vals = new StringBuilder();
        MapSqlParameterSource params = new MapSqlParameterSource();
        boolean first = true;
        for (Map.Entry<String, Object> e : payload.entrySet()) {
            String key = e.getKey();
            if (!isSafeName(key)) throw new IllegalArgumentException("Invalid column: " + key);
            Object val = e.getValue();
            if (("start_time".equals(key) || "end_time".equals(key)) && val instanceof String) {
                String s = (String) val;
                if (s.matches("^\\d{1,2}:\\d{2}$")) val = s + ":00";
            }
            // Normalize ISO datetime strings for start_date/end_date to MySQL DATETIME format
            if (("start_date".equals(key) || "end_date".equals(key)) && val instanceof String) {
                String s = (String) val;
                try {
                    java.time.OffsetDateTime odt = java.time.OffsetDateTime.parse(s);
                    java.time.LocalDateTime ldt = odt.toLocalDateTime();
                    val = java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss").format(ldt);
                } catch (java.time.format.DateTimeParseException e1) {
                    try {
                        java.time.Instant inst = java.time.Instant.parse(s);
                        java.time.LocalDateTime ldt = java.time.LocalDateTime.ofInstant(inst, java.time.ZoneId.systemDefault());
                        val = java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss").format(ldt);
                    } catch (Exception e2) {
                        // Try to accept MySQL DATETIME strings like "2025-12-21 19:40:00" or "2025-12-21 19:40"
                        try {
                            java.time.format.DateTimeFormatter fmt = java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
                            java.time.LocalDateTime ldt2 = java.time.LocalDateTime.parse(s, fmt);
                            val = fmt.format(ldt2);
                        } catch (java.time.format.DateTimeParseException e3) {
                            if (s.matches("^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}$")) {
                                // append seconds if missing
                                val = s + ":00";
                            } else {
                                // If we cannot parse the value, surface a client error
                                throw new IllegalArgumentException("Invalid datetime format for " + key + ": " + s);
                            }
                        }
                    }
                }
            }
            if (!first) { cols.append(", "); vals.append(", "); }
            cols.append(key);
            vals.append(":").append(key);
            params.addValue(key, val);
            first = false;
        }
        String sql = String.format("INSERT INTO %s (%s) VALUES (%s)", table, cols.toString(), vals.toString());
        KeyHolder keyHolder = new GeneratedKeyHolder();
        try {
            jdbc.update(sql, params, keyHolder);
        } catch (DataAccessException dae) {
            Throwable cause = dae.getMostSpecificCause();
            String msg = cause != null ? cause.getMessage() : dae.getMessage();
            log.warn("Failed to insert into {}: {}", table, msg);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insert failed: " + msg, dae);
        }
        Number key = keyHolder.getKey();
        // Extra constraints for timetable to avoid accidental duplicates and wrong teacher mappings.
        if ("timetable".equalsIgnoreCase(table)) {
            Object classIdObj = payload.get("class_id");
            Object subjectIdObj = payload.get("subject_id");
            Object dayObj = payload.get("day_of_week");
            Object startTimeObj = payload.get("start_time");
            Object endTimeObj = payload.get("end_time");
            Object teacherEmail = payload.get("teacher_email");

            // 1) Block duplicate timetable slots for the same class + subject + day + time.
            if (classIdObj != null && subjectIdObj != null && dayObj != null && startTimeObj != null && endTimeObj != null) {
                try {
                    String dupsql = "SELECT id FROM timetable WHERE class_id = :class_id AND subject_id = :subject_id AND day_of_week = :day_of_week AND start_time = :start_time AND end_time = :end_time LIMIT 1";
                    MapSqlParameterSource dparams = new MapSqlParameterSource();
                    dparams.addValue("class_id", Long.parseLong((String) classIdObj));
                    dparams.addValue("subject_id", Long.parseLong((String) subjectIdObj));
                    dparams.addValue("day_of_week", Integer.parseInt(String.valueOf(dayObj)));
                    dparams.addValue("start_time", String.valueOf(startTimeObj));
                    dparams.addValue("end_time", String.valueOf(endTimeObj));
                    List<Map<String, Object>> existing = jdbc.queryForList(dupsql, dparams);
                    if (!existing.isEmpty()) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate timetable slot for this class/subject/day/time");
                    }
                } catch (ResponseStatusException ignored) {
                    throw ignored;
                } catch (Exception e) {
                    // If we cannot validate (format differences), do not break other insert flows.
                    log.debug("Could not validate timetable duplicates: {}", e.getMessage());
                }
            }

            // 2) Ensure only the selected teacher is mapped for this class+subject.
            if (teacherEmail != null && classIdObj != null && subjectIdObj != null) {
                try {
                    String delSql = "DELETE FROM teacher_classes WHERE class_id = :class_id AND subject_id = :subject_id";
                    MapSqlParameterSource delParams = new MapSqlParameterSource();
                    delParams.addValue("class_id", Long.parseLong((String) classIdObj));
                    delParams.addValue("subject_id", Long.parseLong((String) subjectIdObj));
                    jdbc.update(delSql, delParams);

                    String tsql = "INSERT INTO teacher_classes (teacher_email, class_id, subject_id) VALUES (:teacher_email, :class_id, :subject_id)";
                    MapSqlParameterSource tparams = new MapSqlParameterSource();
                    tparams.addValue("teacher_email", String.valueOf(teacherEmail));
                    tparams.addValue("class_id", Long.parseLong((String) classIdObj));
                    tparams.addValue("subject_id", Long.parseLong((String) subjectIdObj));
                    jdbc.update(tsql, tparams);
                } catch (DataAccessException dae) {
                    // ignore duplicate / constraint violations
                    Throwable cause = dae.getMostSpecificCause();
                    String msg = cause != null ? cause.getMessage() : dae.getMessage();
                    log.debug("Could not update teacher_classes mapping: {}", msg);
                }
            }
        }

        if (key != null) {
            String q = "SELECT * FROM " + table + " WHERE id = :id";
            try {
                return jdbc.queryForMap(q, Map.of("id", key.longValue()));
            } catch (EmptyResultDataAccessException e) {
                // fall through and return provided body
            }
        }
        Map<String, Object> result = new HashMap<>(payload);
        result.put("_status", "inserted");
        return result;
    }

    @PutMapping("/{table}/{id}")
    public Map<String, Object> update(@PathVariable String table, @PathVariable String id, @RequestBody Map<String, Object> body) {
        String t = normalizeTable(table);
        if (body.isEmpty()) throw new IllegalArgumentException("Empty body");
        StringBuilder set = new StringBuilder();
        MapSqlParameterSource params = new MapSqlParameterSource();
        boolean first = true;
        for (Map.Entry<String, Object> e : body.entrySet()) {
            String key = e.getKey();
            if (!isSafeName(key)) throw new IllegalArgumentException("Invalid column: " + key);
            Object val = e.getValue();
            if (("start_time".equals(key) || "end_time".equals(key)) && val instanceof String) {
                String s = (String) val;
                if (s.matches("^\\d{1,2}:\\d{2}$")) val = s + ":00";
            }
            // Normalize ISO datetime strings for start_date/end_date to MySQL DATETIME format
            if (("start_date".equals(key) || "end_date".equals(key)) && val instanceof String) {
                String s = (String) val;
                try {
                    java.time.OffsetDateTime odt = java.time.OffsetDateTime.parse(s);
                    java.time.LocalDateTime ldt = odt.toLocalDateTime();
                    val = java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss").format(ldt);
                } catch (java.time.format.DateTimeParseException e1) {
                    try {
                        java.time.Instant inst = java.time.Instant.parse(s);
                        java.time.LocalDateTime ldt = java.time.LocalDateTime.ofInstant(inst, java.time.ZoneId.systemDefault());
                        val = java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss").format(ldt);
                    } catch (Exception e2) {
                        // Try to accept MySQL DATETIME strings like "2025-12-21 19:40:00" or "2025-12-21 19:40"
                        try {
                            java.time.format.DateTimeFormatter fmt = java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
                            java.time.LocalDateTime ldt2 = java.time.LocalDateTime.parse(s, fmt);
                            val = fmt.format(ldt2);
                        } catch (java.time.format.DateTimeParseException e3) {
                            if (s.matches("^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}$")) {
                                // append seconds if missing
                                val = s + ":00";
                            } else {
                                // If we cannot parse the value, surface a client error
                                throw new IllegalArgumentException("Invalid datetime format for " + key + ": " + s);
                            }
                        }
                    }
                }
            }
            if (!first) set.append(", ");
            set.append(key).append(" = :").append(key);
            params.addValue(key, val);
            first = false;
        }
        params.addValue("id", id);
        String sql = "UPDATE " + t + " SET " + set.toString() + " WHERE id = :id";
        try {
            int updated = jdbc.update(sql, params);
            if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Row not found");
        } catch (DataAccessException dae) {
            Throwable cause = dae.getMostSpecificCause();
            String msg = cause != null ? cause.getMessage() : dae.getMessage();
            log.warn("Failed to update {} id={}: {}", table, id, msg);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Update failed: " + msg, dae);
        }
        try {
            return jdbc.queryForMap("SELECT * FROM " + table + " WHERE id = :id", Map.of("id", id));
        } catch (EmptyResultDataAccessException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Row not found");
        }
    }

@DeleteMapping("/{table}/{id}")
    public Map<String, Object> delete(@PathVariable String table, @PathVariable String id) {
        String t = normalizeTable(table);
        String email = null;
        if ("allowed_emails".equals(t)) {
            // Get email before delete to deactivate user
            try {
                Map<String, Object> emailRow = jdbc.queryForMap("SELECT email FROM " + t + " WHERE id = :id", Map.of("id", id));
                email = (String) emailRow.get("email");
            } catch (EmptyResultDataAccessException e) {
                // no row
            }
        }
        try {
            int rows = jdbc.update("DELETE FROM " + t + " WHERE id = :id", Map.of("id", id));
            if (rows == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Row not found");
        } catch (DataAccessException dae) {
            Throwable cause = dae.getMostSpecificCause();
            String msg = cause != null ? cause.getMessage() : dae.getMessage();
            log.warn("Failed to delete {} id={}: {}", t, id, msg);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Delete failed: " + msg, dae);
        }
        if (email != null) {
            // Deactivate any user with that email
            int updated = jdbc.update("UPDATE users SET is_active = false WHERE email = :email", Map.of("email", email));
            log.info("Deactivated {} user(s) with email {} on allowed_email delete", updated, email);
        }
        return Map.of("deleted", true, "id", id);
    }

}
