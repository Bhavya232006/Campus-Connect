package com.campusconnect.backend.controller;

import java.util.List;
import java.util.Optional;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.campusconnect.backend.entity.Profile;
import com.campusconnect.backend.repository.ProfileRepository;

@RestController
@RequestMapping("/api/profiles")
public class ProfileController {

    private final ProfileRepository repository;

    public ProfileController(ProfileRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Profile> list(@RequestParam(required = false) String email) {
        if (email != null && !email.isBlank()) return repository.findByEmail(email);
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Profile> get(@PathVariable Long id) {
        Optional<Profile> p = repository.findById(id);
        return p.map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<Profile> create(@RequestBody Profile body) {
        if (body.getEmail() == null || body.getEmail().isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        Profile saved = repository.save(body);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Profile> update(@PathVariable Long id, @RequestBody Profile body) {
        Optional<Profile> p = repository.findById(id);
        if (!p.isPresent()) return ResponseEntity.notFound().build();
        Profile existing = p.get();
        // simple merge of allowed fields
        existing.setFullName(body.getFullName());
        existing.setAvatarUrl(body.getAvatarUrl());
        existing.setPhone(body.getPhone());
        existing.setAddress(body.getAddress());
        existing.setDepartment(body.getDepartment());
        existing.setYear(body.getYear());
        existing.setStudentId(body.getStudentId());
        existing.setParentOf(body.getParentOf());
        Profile saved = repository.save(existing);
        return ResponseEntity.ok(saved);
    }
}
