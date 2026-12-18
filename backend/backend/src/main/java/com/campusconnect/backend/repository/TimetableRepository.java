package com.campusconnect.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.campusconnect.backend.entity.Timetable;

@Repository
public interface TimetableRepository extends JpaRepository<Timetable, Long> {
    
    // Find all timetable entries for a specific class
    List<Timetable> findByClassId(Long classId);
    
    // Find all timetable entries for a specific teacher
    List<Timetable> findByTeacherId(Long teacherId);
    
    // Find timetable entries by class and day
    List<Timetable> findByClassIdAndDayOfWeek(Long classId, String dayOfWeek);
    
    // Find timetable entries by teacher and day
    List<Timetable> findByTeacherIdAndDayOfWeek(Long teacherId, String dayOfWeek);
}
