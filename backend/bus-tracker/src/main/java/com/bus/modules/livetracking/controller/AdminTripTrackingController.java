package com.bus.modules.livetracking.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.bus.modules.school.entity.School;
import com.bus.modules.school.entity.SchoolStatus;
import com.bus.modules.school.repository.SchoolRepository;
import com.bus.modules.trips.entity.TripEntity;
import com.bus.modules.trips.repository.TripRepository;

import lombok.RequiredArgsConstructor;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/trips/{tripId}/location")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SCHOOL_ADMIN')")
public class AdminTripTrackingController {

    private final TripRepository tripRepository;
    private final SchoolRepository schoolRepository;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    @GetMapping
    public Map<String, Object> getLatestLocation(@PathVariable Long tripId) {
        Long schoolId = getSchoolAdminSchoolId();
        TripEntity trip = tripRepository.findByIdAndSchoolId(tripId, schoolId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found."));

        String json = redisTemplate.opsForValue().get("bus:live:location:trip:" + trip.getId());
        if (json == null || json.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Live bus location is not available.");
        }
        try {
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Live bus location could not be read.");
        }
    }

    private Long getSchoolAdminSchoolId() {
        List<School> activeSchools = schoolRepository.findAll().stream()
                .filter(school -> school.getStatus() == SchoolStatus.ACTIVE)
                .toList();
        if (activeSchools.size() != 1) {
            throw new IllegalStateException("Exactly one active school must be configured for the School Admin account.");
        }
        return activeSchools.get(0).getId();
    }
}
