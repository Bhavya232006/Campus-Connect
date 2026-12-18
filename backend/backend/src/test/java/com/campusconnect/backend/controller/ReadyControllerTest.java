package com.campusconnect.backend.controller;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;

public class ReadyControllerTest {

    @Test
    public void readyReturnsOk() {
        ReadyController rc = new ReadyController();
        Map<String,Object> resp = rc.ready();
        assertThat(resp).containsEntry("status", "ready");
    }
}
