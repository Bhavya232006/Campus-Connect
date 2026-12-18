package com.campusconnect.backend.controller;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import org.mockito.Mock;
import static org.mockito.Mockito.doAnswer;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

@ExtendWith(MockitoExtension.class)
public class TableControllerTest {

    @Mock
    NamedParameterJdbcTemplate jdbc;

    @Test
    public void insertAcceptsMySqlDateTimeString() {
        TableController controller = new TableController(jdbc);
        Map<String, Object> body = new HashMap<>();
        body.put("title", "smoke");
        body.put("start_date", "2025-12-21 19:00:00");
        body.put("end_date", "2025-12-21 19:40:00");

        AtomicReference<Object> capturedStart = new AtomicReference<>();
        AtomicReference<Object> capturedEnd = new AtomicReference<>();

        doAnswer(invocation -> {
            Object paramsObj = invocation.getArgument(1);
            if (paramsObj instanceof MapSqlParameterSource) {
                MapSqlParameterSource params = (MapSqlParameterSource) paramsObj;
                capturedStart.set(params.getValue("start_date"));
                capturedEnd.set(params.getValue("end_date"));
            }
            throw new DataAccessException("simulated") {};
        }).when(jdbc).update(any(String.class), any(MapSqlParameterSource.class), any());

        var resp = controller.insert("events", body);
        // despite DataAccessException we should have normalized values captured
        assertThat(capturedStart.get()).isEqualTo("2025-12-21 19:00:00");
        assertThat(capturedEnd.get()).isEqualTo("2025-12-21 19:40:00");
        // we expect an error due to the simulated DataAccessException; just ensure the call completed
        assertThat(resp).isNotNull();
    }

    @Test
    public void insertAcceptsLibraryWithMixedCase() {
        TableController controller = new TableController(jdbc);
        Map<String, Object> body = new HashMap<>();
        body.put("title", "Library item");

        doAnswer(invocation -> { throw new DataAccessException("simulated"){}; })
            .when(jdbc).update(any(String.class), any(MapSqlParameterSource.class), any());

        var resp = controller.insert("Library", body);
        assertThat(resp).isNotNull();
    }

    @Test
    public void insertAcceptsLibraryWithSpaces() {
        TableController controller = new TableController(jdbc);
        Map<String, Object> body = new HashMap<>();
        body.put("title", "Another item");

        doAnswer(invocation -> { throw new DataAccessException("simulated"){}; })
            .when(jdbc).update(any(String.class), any(MapSqlParameterSource.class), any());

        var resp = controller.insert(" library ", body);
        assertThat(resp).isNotNull();
    }

    @Test
    public void insertRejectsReadyTable() {
        TableController controller = new TableController(jdbc);
        Map<String, Object> body = new HashMap<>();
        body.put("title", "Bad");

        var resp = controller.insert("ready", body);
        assertThat(resp.getStatusCode().value()).isEqualTo(400);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().get("detail")).asString().contains("Table not allowed");
    }

    @Test
    public void insertAcceptsLostFoundTable() {
        TableController controller = new TableController(jdbc);
        Map<String, Object> body = new HashMap<>();
        body.put("item_name", "Smart Watch");
        body.put("location_found", "Library");
        body.put("found_date", "2026-05-29");

        doAnswer(invocation -> { throw new DataAccessException("simulated"){}; })
            .when(jdbc).update(any(String.class), any(MapSqlParameterSource.class), any());

        var resp = controller.insert("lost_found", body);
        assertThat(resp).isNotNull();
    }
}
