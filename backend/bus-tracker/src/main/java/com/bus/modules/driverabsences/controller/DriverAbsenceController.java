package com.bus.modules.driverabsences.controller;

import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.bus.modules.driverabsences.entity.DriverAbsenceEntity;
import com.bus.modules.driverabsences.services.DriverAbsenceService;
import com.bus.modules.school.entity.School;
import com.bus.modules.school.entity.SchoolStatus;
import com.bus.modules.school.repository.SchoolRepository;

import jakarta.validation.Valid;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/driver-absences")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SCHOOL_ADMIN')")
public class DriverAbsenceController {

    private final DriverAbsenceService absenceService;
    private final SchoolRepository schoolRepository;

    @PostMapping("/driver/{driverId}")
    public ResponseEntity<DriverAbsenceEntity> markAbsent(
            @PathVariable Long driverId, @Valid @RequestBody MarkAbsenceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(absenceService.markAbsent(
                driverId, getActiveSchoolId(), request.getStartDate(), request.getEndDate(), request.getReason(),
                request.getReplacementDriverId()));
    }

    @GetMapping
    public ResponseEntity<List<DriverAbsenceEntity>> getSchoolAbsences() {
        return ResponseEntity.ok(absenceService.getSchoolAbsences(getActiveSchoolId()));
    }

    @GetMapping("/driver/{driverId}")
    public ResponseEntity<List<DriverAbsenceEntity>> getDriverAbsences(@PathVariable Long driverId) {
        return ResponseEntity.ok(absenceService.getDriverAbsences(driverId, getActiveSchoolId()));
    }

    private Long getActiveSchoolId() {
        List<School> activeSchools = schoolRepository.findAll().stream()
                .filter(school -> school.getStatus() == SchoolStatus.ACTIVE)
                .toList();
        if (activeSchools.size() != 1) {
            throw new IllegalStateException("Exactly one active school must be configured.");
        }
        return activeSchools.get(0).getId();
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class MarkAbsenceRequest {
        private LocalDate startDate;
        private LocalDate endDate;
        private String reason;
        private Long replacementDriverId;
    }
}
