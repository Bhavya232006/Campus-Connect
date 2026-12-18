package com.campusconnect.backend.controller;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.campusconnect.backend.entity.Timetable;
import com.campusconnect.backend.repository.TimetableRepository;

@RestController
@RequestMapping("/api/timetable")
public class TimetableController {

    private static final Logger log = LoggerFactory.getLogger(TimetableController.class);

    private final TimetableRepository timetableRepository;
    private final NamedParameterJdbcTemplate jdbc;

    public TimetableController(TimetableRepository timetableRepository, NamedParameterJdbcTemplate jdbc) {
        this.timetableRepository = timetableRepository;
        this.jdbc = jdbc;
    }

    // Get all timetable entries
    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAllTimetable() {
        try {
            String sql = "SELECT t.*, c.name as class_name, s.name as subject_name, " +
                        "COALESCE(pt.full_name, p.full_name) as teacher_name, " +
                        "COALESCE(ut.email, tc.teacher_email) as teacher_email " +
                        "FROM timetable t " +
                        "LEFT JOIN classes c ON t.class_id = c.id " +
                        "LEFT JOIN subjects s ON t.subject_id = s.id " +
                        "LEFT JOIN users ut ON t.teacher_id = ut.id " +
                        "LEFT JOIN profiles pt ON ut.email = pt.email " +
                        "LEFT JOIN (SELECT class_id, subject_id, MIN(teacher_email) as teacher_email FROM teacher_classes GROUP BY class_id, subject_id) tc " +
                        "  ON tc.class_id = t.class_id AND tc.subject_id = t.subject_id " +
                        "LEFT JOIN users u ON tc.teacher_email = u.email " +
                        "LEFT JOIN profiles p ON u.email = p.email " +
                        "ORDER BY t.day_of_week, t.start_time";
            List<Map<String, Object>> result = jdbc.queryForList(sql, Map.of());
            return ResponseEntity.ok(result);
        } catch (DataAccessException e) {
            log.error("Error fetching all timetable", e);
            return ResponseEntity.status(500).body(List.of());
        }
    }

    // Get timetable for a specific class
    @GetMapping("/class/{classId}")
    public ResponseEntity<List<Map<String, Object>>> getTimetableByClass(@PathVariable Long classId) {
        try {
            String sql = "SELECT t.*, c.name as class_name, s.name as subject_name, " +
                        "COALESCE(pt.full_name, p.full_name) as teacher_name, " +
                        "COALESCE(ut.email, tc.teacher_email) as teacher_email " +
                        "FROM timetable t " +
                        "LEFT JOIN classes c ON t.class_id = c.id " +
                        "LEFT JOIN subjects s ON t.subject_id = s.id " +
                        "LEFT JOIN users ut ON t.teacher_id = ut.id " +
                        "LEFT JOIN profiles pt ON ut.email = pt.email " +
                        "LEFT JOIN (SELECT class_id, subject_id, MIN(teacher_email) as teacher_email FROM teacher_classes GROUP BY class_id, subject_id) tc " +
                        "  ON tc.class_id = t.class_id AND tc.subject_id = t.subject_id " +
                        "LEFT JOIN users u ON tc.teacher_email = u.email " +
                        "LEFT JOIN profiles p ON u.email = p.email " +
                        "WHERE t.class_id = :classId " +
                        "ORDER BY t.day_of_week, t.start_time";
            List<Map<String, Object>> result = jdbc.queryForList(sql, Map.of("classId", classId));
            return ResponseEntity.ok(result);
        } catch (DataAccessException e) {
            log.error("Error fetching timetable for class " + classId, e);
            return ResponseEntity.status(500).body(List.of());
        }
    }

    // Get timetable for a specific teacher (by DB user id): resolve their email and find
    // timetable entries where the class+subject mapping is assigned to this teacher via
    // the teacher_classes table.
    @GetMapping("/teacher/{teacherId}")
    public ResponseEntity<List<Map<String, Object>>> getTimetableByTeacher(@PathVariable Long teacherId) {
        try {
            String userSql = "SELECT email FROM users WHERE id = :id";
            List<Map<String, Object>> users = jdbc.queryForList(userSql, Map.of("id", teacherId));
            if (users.isEmpty()) return ResponseEntity.ok(List.of());
            String teacherEmail = String.valueOf(users.get(0).get("email"));

            String sql = "SELECT DISTINCT t.*, c.name as class_name, s.name as subject_name, " +
                        "COALESCE(pt.full_name, p.full_name) as teacher_name, " +
                        "COALESCE(ut.email, tc.teacher_email) as teacher_email " +
                        "FROM timetable t " +
                        "LEFT JOIN classes c ON t.class_id = c.id " +
                        "LEFT JOIN subjects s ON t.subject_id = s.id " +
                        "LEFT JOIN users ut ON t.teacher_id = ut.id " +
                        "LEFT JOIN profiles pt ON ut.email = pt.email " +
                        "LEFT JOIN (SELECT DISTINCT class_id, subject_id, teacher_email FROM teacher_classes WHERE teacher_email = :teacherEmail) tc " +
                        "  ON tc.class_id = t.class_id AND tc.subject_id = t.subject_id " +
                        "LEFT JOIN users u ON tc.teacher_email = u.email " +
                        "LEFT JOIN profiles p ON u.email = p.email " +
                        "WHERE (t.teacher_id = :teacherId OR (t.teacher_id IS NULL AND tc.teacher_email = :teacherEmail)) " +
                        "ORDER BY t.day_of_week, t.start_time";

            List<Map<String, Object>> result = jdbc.queryForList(sql, Map.of(
                "teacherId", teacherId,
                "teacherEmail", teacherEmail
            ));
            return ResponseEntity.ok(result);
        } catch (DataAccessException e) {
            log.error("Error fetching timetable for teacher " + teacherId, e);
            return ResponseEntity.status(500).body(List.of());
        }
    }

    // Get timetable for a student (via their class enrollment)
    @GetMapping("/student/{studentEmail}")
    public ResponseEntity<List<Map<String, Object>>> getTimetableByStudent(@PathVariable String studentEmail) {
        try {
            // First get the student's user ID
            String userSql = "SELECT id FROM users WHERE email = :email";
            List<Map<String, Object>> users = jdbc.queryForList(userSql, Map.of("email", studentEmail));
            
            if (users.isEmpty()) {
                return ResponseEntity.ok(List.of());
            }
            
            Long studentId = ((Number) users.get(0).get("id")).longValue();
            
            // Get all classes the student is enrolled in
            String classSql = "SELECT DISTINCT class_id FROM student_classes WHERE student_id = :studentId";
            List<Map<String, Object>> studentClasses = jdbc.queryForList(classSql, Map.of("studentId", studentId));
            
            if (studentClasses.isEmpty()) {
                return ResponseEntity.ok(List.of());
            }
            
            // Get timetable for all those classes
            List<Long> classIds = studentClasses.stream()
                    .map(m -> ((Number) m.get("class_id")).longValue())
                    .collect(Collectors.toList());
            
            String timetableSql = "SELECT t.*, c.name as class_name, s.name as subject_name, " +
                                 "COALESCE(pt.full_name, p.full_name) as teacher_name, " +
                                 "COALESCE(ut.email, tc.teacher_email) as teacher_email " +
                                 "FROM timetable t " +
                                 "LEFT JOIN classes c ON t.class_id = c.id " +
                                 "LEFT JOIN subjects s ON t.subject_id = s.id " +
                                 "LEFT JOIN users ut ON t.teacher_id = ut.id " +
                                 "LEFT JOIN profiles pt ON ut.email = pt.email " +
                                 "LEFT JOIN (SELECT class_id, subject_id, MIN(teacher_email) as teacher_email FROM teacher_classes GROUP BY class_id, subject_id) tc " +
                                 "  ON tc.class_id = t.class_id AND tc.subject_id = t.subject_id " +
                                 "LEFT JOIN users u ON tc.teacher_email = u.email " +
                                 "LEFT JOIN profiles p ON u.email = p.email " +
                                 "WHERE t.class_id IN (:classIds) " +
                                 "ORDER BY t.day_of_week, t.start_time";
            
            List<Map<String, Object>> result = jdbc.queryForList(timetableSql, Map.of("classIds", classIds));
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("Error fetching timetable for student " + studentEmail, e);
            return ResponseEntity.status(500).body(List.of());
        }
    }

    // Get timetable for current user (auto-detect role)
    @GetMapping("/my-schedule")
    public ResponseEntity<List<Map<String, Object>>> getMySchedule(
            @RequestParam(required = false) String email,
            @RequestParam(required = false) String role) {
        try {
            if (email == null || role == null) {
                return ResponseEntity.badRequest().body(List.of());
            }

            // Get user ID
            String userSql = "SELECT id FROM users WHERE email = :email";
            List<Map<String, Object>> users = jdbc.queryForList(userSql, Map.of("email", email));
            
            if (users.isEmpty()) {
                return ResponseEntity.ok(List.of());
            }
            
            Long userId = ((Number) users.get(0).get("id")).longValue();

            if ("teacher".equalsIgnoreCase(role)) {
                return getTimetableByTeacher(userId);
            } else if ("student".equalsIgnoreCase(role)) {
                return getTimetableByStudent(email);
            } else {
                return ResponseEntity.ok(List.of());
            }
        } catch (Exception e) {
            log.error("Error fetching schedule for user", e);
            return ResponseEntity.status(500).body(List.of());
        }
    }

    // Create new timetable entry (admin only)
    @PostMapping
    public ResponseEntity<Map<String, Object>> createTimetable(@RequestBody(required = false) java.util.Map<String, Object> payload) {
        if (payload == null || payload.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Empty payload"));
        }
        try {
            Object classIdObj = payload.get("class_id");
            Object subjectIdObj = payload.get("subject_id");
            Object dayObj = payload.get("day_of_week");
            Object startTime = payload.get("start_time");
            Object endTime = payload.get("end_time");
            Object room = payload.get("room");
            if (classIdObj == null || subjectIdObj == null || dayObj == null || startTime == null || endTime == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Missing required fields"));
            }

            // Detect which room column exists in the DB and build SQL to match
            boolean hasRoom = false;
            boolean hasRoomNumber = false;
            try {
                hasRoom = !jdbc.queryForList("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'timetable' AND COLUMN_NAME = 'room'", Map.of()).isEmpty();
                hasRoomNumber = !jdbc.queryForList("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'timetable' AND COLUMN_NAME = 'room_number'", Map.of()).isEmpty();
            } catch (Exception e) {
                log.warn("Could not inspect timetable columns: {}", e.getMessage());
            }

            String roomCol = null;
            if (hasRoom) roomCol = "room";
            else if (hasRoomNumber) roomCol = "room_number";

            // Resolve teacher_id from teacher_email if provided
            Object teacherEmailObj = payload.get("teacher_email");
            if (teacherEmailObj == null || String.valueOf(teacherEmailObj).isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Missing teacher", "detail", "Teacher must be selected for timetable entry."));
            }
            String selectedTeacherEmail = String.valueOf(teacherEmailObj).toLowerCase().trim();
            Long teacherId = null;
            try {
                String userSql = "SELECT id FROM users WHERE email = :email";
                List<Map<String, Object>> users = jdbc.queryForList(userSql, Map.of("email", selectedTeacherEmail));
                if (!users.isEmpty()) {
                    teacherId = ((Number) users.get(0).get("id")).longValue();
                } else {
                    return ResponseEntity.badRequest().body(Map.of("error", "Invalid teacher", "detail", "Selected teacher email does not exist."));
                }
            } catch (Exception ex) {
                log.warn("Could not resolve teacher id for email {}: {}", teacherEmailObj, ex.getMessage());
            }

            String sql;
            if (roomCol != null) {
                if (teacherId != null) {
                    sql = String.format("INSERT INTO timetable (class_id, subject_id, day_of_week, start_time, end_time, %s, teacher_id) VALUES (:class_id, :subject_id, :day_of_week, :start_time, :end_time, :%s, :teacher_id)", roomCol, roomCol);
                } else {
                    sql = String.format("INSERT INTO timetable (class_id, subject_id, day_of_week, start_time, end_time, %s) VALUES (:class_id, :subject_id, :day_of_week, :start_time, :end_time, :%s)", roomCol, roomCol);
                }
            } else {
                if (teacherId != null) {
                    sql = "INSERT INTO timetable (class_id, subject_id, day_of_week, start_time, end_time, teacher_id) VALUES (:class_id, :subject_id, :day_of_week, :start_time, :end_time, :teacher_id)";
                } else {
                    sql = "INSERT INTO timetable (class_id, subject_id, day_of_week, start_time, end_time) VALUES (:class_id, :subject_id, :day_of_week, :start_time, :end_time)";
                }
            }

            org.springframework.jdbc.support.GeneratedKeyHolder kh = new org.springframework.jdbc.support.GeneratedKeyHolder();
            org.springframework.jdbc.core.namedparam.MapSqlParameterSource params = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource();
            params.addValue("class_id", Long.parseLong(String.valueOf(classIdObj)));
            params.addValue("subject_id", Long.parseLong(String.valueOf(subjectIdObj)));
            params.addValue("day_of_week", Integer.parseInt(String.valueOf(dayObj)));
            // Normalize times to include seconds if needed (hh:mm -> hh:mm:00)
            String sStart = String.valueOf(startTime);
            String sEnd = String.valueOf(endTime);
            if (sStart.matches("^\\d{1,2}:\\d{2}$")) sStart = sStart + ":00";
            if (sEnd.matches("^\\d{1,2}:\\d{2}$")) sEnd = sEnd + ":00";

            params.addValue("start_time", sStart);
            params.addValue("end_time", sEnd);
            // Add both 'room' and 'room_number' params to be safe depending on DB column
            params.addValue("room", room == null ? null : String.valueOf(room));
            if (payload.containsKey("room_number")) {
                params.addValue("room_number", payload.get("room_number") == null ? null : String.valueOf(payload.get("room_number")));
            } else {
                params.addValue("room_number", room == null ? null : String.valueOf(room));
            }

            if (teacherId != null) {
                // Check for conflicts where teacher is either directly assigned (t.teacher_id)
                // or mapped via teacher_classes for that class+subject (tc.teacher_email).
                String conflictSql = "SELECT COUNT(*) FROM timetable t " +
                                     "LEFT JOIN teacher_classes tc ON tc.class_id = t.class_id AND tc.subject_id = t.subject_id " +
                                     "WHERE (t.teacher_id = :teacherId OR tc.teacher_email = :teacherEmail) " +
                                     "AND CAST(t.day_of_week AS SIGNED) = :day_of_week " +
                                     "AND NOT (t.end_time <= :start_time OR t.start_time >= :end_time)";
                Integer overlapCount = jdbc.queryForObject(conflictSql, Map.of(
                    "teacherId", teacherId,
                    "teacherEmail", selectedTeacherEmail,
                    "day_of_week", Integer.parseInt(String.valueOf(dayObj)),
                    "start_time", sStart,
                    "end_time", sEnd
                ), Integer.class);
                if (overlapCount != null && overlapCount > 0) {
                    return ResponseEntity.badRequest().body(Map.of(
                        "error", "Teacher conflict",
                        "detail", "The selected teacher is already assigned to another class at this time."
                    ));
                }
            }

            // Prevent assigning more than one teacher to the same class at the same time
            String classConflictSql = "SELECT COUNT(*) FROM timetable t " +
                                      "WHERE t.class_id = :classId " +
                                      "AND CAST(t.day_of_week AS SIGNED) = :day_of_week " +
                                      "AND NOT (t.end_time <= :start_time OR t.start_time >= :end_time)";
            Integer classOverlapCount = jdbc.queryForObject(classConflictSql, Map.of(
                "classId", Long.parseLong(String.valueOf(classIdObj)),
                "day_of_week", Integer.parseInt(String.valueOf(dayObj)),
                "start_time", sStart,
                "end_time", sEnd
            ), Integer.class);
            if (classOverlapCount != null && classOverlapCount > 0) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Class time conflict",
                    "detail", "There is already a timetable entry for this class at the selected time."
                ));
            }

            try {
                // add teacher_id param if we resolved it
                if (teacherId != null) params.addValue("teacher_id", teacherId);
                log.info("Executing timetable insert sql={}, params={}", sql, params.getValues());
                jdbc.update(sql, params, kh);
            } catch (org.springframework.dao.DataAccessException dae) {
                // If DB reports unknown column 'room' (older schema uses 'room_number'), retry with room_number
                Throwable root = dae;
                while (root.getCause() != null) root = root.getCause();
                String detail = root.getMessage() != null ? root.getMessage() : dae.getMessage();
                if (detail != null && detail.toLowerCase().contains("unknown column 'room'")) {
                    try {
                        String sql2 = sql.replace("room", "room_number");
                        org.springframework.jdbc.core.namedparam.MapSqlParameterSource params2 = params;
                        // ensure params2 has room_number value
                        if (!params2.hasValue("room_number")) params2.addValue("room_number", room == null ? null : String.valueOf(room));
                        log.info("Retrying timetable insert with room_number sql={}, params={}", sql2, params2.getValues());
                        jdbc.update(sql2, params2, kh);
                    } catch (org.springframework.dao.DataAccessException dae2) {
                        Throwable root2 = dae2;
                        while (root2.getCause() != null) root2 = root2.getCause();
                        String detail2 = root2.getMessage() != null ? root2.getMessage() : dae2.getMessage();
                        log.error("Timetable insert retry failed: {}", detail2, dae2);
                        return ResponseEntity.status(500).body(Map.of("error", "Insert failed", "detail", detail2));
                    }
                } else {
                    log.error("Timetable insert failed: {}", detail, dae);
                    return ResponseEntity.status(500).body(Map.of("error", "Insert failed", "detail", detail));
                }
            }

            Number key = kh.getKey();

            // If teacher_email provided, ensure teacher_classes mapping exists
            Object teacherEmail = payload.get("teacher_email");
            if (teacherEmail != null && key != null) {
                try {
                    String tsql = "INSERT INTO teacher_classes (teacher_email, class_id, subject_id) VALUES (:teacher_email, :class_id, :subject_id)";
                    org.springframework.jdbc.core.namedparam.MapSqlParameterSource tparams = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource();
                    tparams.addValue("teacher_email", String.valueOf(teacherEmail));
                    tparams.addValue("class_id", Long.parseLong(String.valueOf(classIdObj)));
                    tparams.addValue("subject_id", Long.parseLong(String.valueOf(subjectIdObj)));
                    jdbc.update(tsql, tparams);
                } catch (org.springframework.dao.DataAccessException dae) {
                    // ignore duplicate / constraint violations
                    log.debug("Could not insert teacher_classes mapping: {}", dae.getMostSpecificCause() != null ? dae.getMostSpecificCause().getMessage() : dae.getMessage());
                }
            }

            // return the inserted row. Use subselects to pick a single teacher mapping (prefer direct teacher_id)
            String q = "SELECT t.*, c.name as class_name, s.name as subject_name, " +
                       "COALESCE((SELECT u.email FROM users u WHERE u.id = t.teacher_id LIMIT 1), " +
                       "         (SELECT tc.teacher_email FROM teacher_classes tc WHERE tc.class_id = t.class_id AND tc.subject_id = t.subject_id LIMIT 1)) as teacher_email, " +
                       "(SELECT p.full_name FROM profiles p WHERE p.email = COALESCE((SELECT u2.email FROM users u2 WHERE u2.id = t.teacher_id LIMIT 1), " +
                       "                                                                 (SELECT tc2.teacher_email FROM teacher_classes tc2 WHERE tc2.class_id = t.class_id AND tc2.subject_id = t.subject_id LIMIT 1)) LIMIT 1) as teacher_name " +
                       "FROM timetable t " +
                       "LEFT JOIN classes c ON t.class_id = c.id " +
                       "LEFT JOIN subjects s ON t.subject_id = s.id " +
                       "WHERE t.id = :id";
            Map<String, Object> row = jdbc.queryForMap(q, Map.of("id", key.longValue()));
            return ResponseEntity.ok(row);
        } catch (Exception e) {
            log.error("Error creating timetable", e);
            // unwrap root cause for clearer message
            Throwable root = e;
            while (root.getCause() != null) root = root.getCause();
            String detail = root.getMessage() != null ? root.getMessage() : e.getMessage();
            return ResponseEntity.status(500).body(Map.of("error", "Error creating timetable", "detail", detail));
        }
    }

    // Update timetable entry (admin only)
    @PutMapping("/{id}")
    public ResponseEntity<Timetable> updateTimetable(@PathVariable Long id, @RequestBody Timetable timetable) {
        try {
            if (!timetableRepository.existsById(id)) {
                return ResponseEntity.notFound().build();
            }
            timetable.setId(id);
            Timetable updated = timetableRepository.save(timetable);
            log.info("Updated timetable entry: {}", id);
            return ResponseEntity.ok(updated);
        } catch (Exception e) {
            log.error("Error updating timetable " + id, e);
            return ResponseEntity.status(500).build();
        }
    }

    // Delete timetable entry (admin only)
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteTimetable(@PathVariable Long id) {
        try {
            if (!timetableRepository.existsById(id)) {
                return ResponseEntity.notFound().build();
            }
            timetableRepository.deleteById(id);
            log.info("Deleted timetable entry: {}", id);
            return ResponseEntity.ok(Map.of("deleted", true, "id", id));
        } catch (Exception e) {
            log.error("Error deleting timetable " + id, e);
            return ResponseEntity.status(500).build();
        }
    }

    // Get all classes (helper for frontend)
    @GetMapping("/classes")
    public ResponseEntity<List<Map<String, Object>>> getAllClasses() {
        try {
            String sql = "SELECT * FROM classes ORDER BY name";
            List<Map<String, Object>> result = jdbc.queryForList(sql, Map.of());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("Error fetching classes", e);
            return ResponseEntity.status(500).body(List.of());
        }
    }

    // Get all subjects (helper for frontend)
    @GetMapping("/subjects")
    public ResponseEntity<List<Map<String, Object>>> getAllSubjects() {
        try {
            String sql = "SELECT * FROM subjects ORDER BY name";
            List<Map<String, Object>> result = jdbc.queryForList(sql, Map.of());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("Error fetching subjects", e);
            return ResponseEntity.status(500).body(List.of());
        }
    }

    // Get all teachers (helper for frontend)
    @GetMapping("/teachers")
    public ResponseEntity<List<Map<String, Object>>> getAllTeachers() {
        try {
            String sql = "SELECT u.id, u.email, p.full_name " +
                        "FROM users u " +
                        "LEFT JOIN profiles p ON u.email = p.email " +
                        "WHERE u.role = 'teacher' " +
                        "ORDER BY p.full_name";
            List<Map<String, Object>> result = jdbc.queryForList(sql, Map.of());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("Error fetching teachers", e);
            return ResponseEntity.status(500).body(List.of());
        }
    }
}
