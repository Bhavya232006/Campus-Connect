package com.campusconnect.backend.controller;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@CrossOrigin(origins = "http://localhost:8082")
public class HelloController {

    @GetMapping("/api/hello")
    public String hello() {
        return "Hello from Java Backend 👋";
    }
}
