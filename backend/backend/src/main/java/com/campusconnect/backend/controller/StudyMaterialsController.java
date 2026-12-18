package com.campusconnect.backend.controller;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/study-materials")
public class StudyMaterialsController {

    private final NamedParameterJdbcTemplate jdbc;

    public StudyMaterialsController(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    public List<Map<String, Object>> getStudyMaterials() {
        String sql = """
            SELECT
                sm.id,
                sm.title,
                sm.description,
                sm.file_url,
                sm.file_type,
                sm.created_at,
                s.name as subject_name,
                s.code as subject_code,
                p.full_name as uploader_name
            FROM study_materials sm
            LEFT JOIN subjects s ON sm.subject_id = s.id
            LEFT JOIN profiles p ON sm.uploaded_by = p.id
            ORDER BY sm.created_at DESC
            """;

        return jdbc.queryForList(sql, Map.of());
    }
}
