package com.bus.modules.livetracking.controller;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bus.modules.livetracking.dto.TripLocationAlertResponse;
import com.bus.modules.livetracking.service.RouteDeviationService;
import com.bus.modules.school.entity.School;
import com.bus.modules.school.entity.SchoolStatus;
import com.bus.modules.school.repository.SchoolRepository;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/trips/{tripId}/alerts")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SCHOOL_ADMIN')")
public class TripLocationAlertController {

    private final RouteDeviationService routeDeviationService;
    private final SchoolRepository schoolRepository;

    @GetMapping
    public List<TripLocationAlertResponse> getAlerts(@PathVariable Long tripId) {
        return routeDeviationService.getAlerts(tripId, getActiveSchoolId());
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
}
