package com.campusconnect.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.campusconnect.backend.entity.Profile;

public interface ProfileRepository extends JpaRepository<Profile, Long> {
    List<Profile> findByEmail(String email);
}
