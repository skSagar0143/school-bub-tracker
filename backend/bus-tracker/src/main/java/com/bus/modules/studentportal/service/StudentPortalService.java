package com.bus.modules.studentportal.service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bus.modules.studentportal.dto.StudentPortalResponse;
import com.bus.modules.studentportal.dto.StudentTripResponse;
import com.bus.modules.students.entity.StudentsEntity;
import com.bus.modules.students.repository.StudentsRepository;
import com.bus.modules.trips.dto.TripStopResponse;
import com.bus.modules.trips.entity.TripEntity;
import com.bus.modules.trips.entity.TripStudentEntity;
import com.bus.modules.trips.repository.TripRepository;
import com.bus.modules.trips.repository.TripStopRepository;
import com.bus.modules.trips.repository.TripStudentRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
@Slf4j
public class StudentPortalService {

    private final StudentsRepository studentsRepository;
    private final TripStudentRepository tripStudentRepository;
    private final TripRepository tripRepository;
    private final TripStopRepository tripStopRepository;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public StudentPortalResponse getMyPortal(UUID userId) {
        StudentsEntity student = studentsRepository.findByUserId(userId)
                .filter(item -> "ACTIVE".equalsIgnoreCase(item.getStatus()))
                .orElseThrow(() -> new AccessDeniedException("An active student profile is not linked to this account."));

        List<StudentTripResponse> trips = tripStudentRepository.findByStudentIdOrderByIdDesc(student.getId())
                .stream()
                .limit(20)
                .map(this::toTripResponse)
                .toList();

        return new StudentPortalResponse(student.getId(), student.getFirstName(), student.getLastName(),
                student.getAdmissionNumber(), student.getClassName(), student.getSection(), student.getSchoolId(), trips);
    }

    private StudentTripResponse toTripResponse(TripStudentEntity studentTrip) {
        TripEntity trip = tripRepository.findById(studentTrip.getTripId())
                .orElseThrow(() -> new IllegalStateException("A student trip record references a missing trip."));
        List<TripStopResponse> stops = tripStopRepository.findByTripIdOrderByStopOrderAsc(trip.getId())
                .stream().map(TripStopResponse::from).toList();

        return new StudentTripResponse(trip.getId(), trip.getTripDate(), trip.getTripType(),
                trip.getScheduledStartTime(), trip.getStatus(), studentTrip.getStatus(),
                studentTrip.getStopName(), studentTrip.getBoardedAt(), studentTrip.getDroppedAt(),
                "IN_PROGRESS".equals(trip.getStatus()) ? readLiveLocation(trip.getId()) : null, stops);
    }

    private Map<String, Object> readLiveLocation(Long tripId) {
        try {
            String json = redisTemplate.opsForValue().get("bus:live:location:trip:" + tripId);
            if (json == null || json.isBlank()) return null;
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception exception) {
            log.warn("Unable to read live location for student trip {}", tripId, exception);
            return null;
        }
    }
}
