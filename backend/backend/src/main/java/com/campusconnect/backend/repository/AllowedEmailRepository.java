package com.campusconnect.backend.repository;

import com.campusconnect.backend.entity.AllowedEmail;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AllowedEmailRepository extends JpaRepository<AllowedEmail, Long> {

    Optional<AllowedEmail> findByEmail(String email);

    List<AllowedEmail> findByIsUsed(Boolean isUsed);

    List<AllowedEmail> findByRole(String role);
}
