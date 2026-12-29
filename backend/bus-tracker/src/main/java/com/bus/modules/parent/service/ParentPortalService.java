package com.bus.modules.parent.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.time.ZoneId;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bus.modules.parent.dto.ParentChildResponse;
import com.bus.modules.students.entity.StudentsEntity;
import com.bus.modules.students.repository.StudentsRepository;
import com.bus.modules.trips.entity.TripEntity;
import com.bus.modules.trips.repository.TripRepository;
import com.bus.modules.trips.repository.TripStopRepository;
import com.bus.modules.user.entity.User;
import com.bus.modules.user.entity.UserRole;
import com.bus.modules.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
@Slf4j
public class ParentPortalService {

    private static final ZoneId SCHOOL_TIME_ZONE = ZoneId.of("Asia/Kolkata");

    private final UserRepository userRepository;
    private final StudentsRepository studentsRepository;
    private final TripRepository tripRepository;
    private final TripStopRepository tripStopRepository;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public List<ParentChildResponse> getChildren(UUID parentUserId) {
        User parent = userRepository.findById(parentUserId)
                .filter(User::isEnabled)
                .filter(user -> user.getRole() == UserRole.PARENT)
                .orElseThrow(() -> new AccessDeniedException("An active parent account is required."));

        if (parent.getEmail() == null || parent.getEmail().isBlank()) {
            throw new AccessDeniedException("The parent account must have a registered email address.");
        }

        return studentsRepository.findByParentEmailIgnoreCaseAndStatus(parent.getEmail().trim(), "ACTIVE")
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private ParentChildResponse toResponse(StudentsEntity student) {
        List<TripEntity> activeTrips = tripRepository.findActiveTripsForStudentOnDate(
                student.getId(), LocalDate.now(SCHOOL_TIME_ZONE));
        TripEntity trip = activeTrips.isEmpty() ? null : activeTrips.get(0);

        Map<String, Object> location = trip == null ? null : readLiveLocation(trip.getId());
        List<com.bus.modules.trips.entity.TripStopEntity> stops = trip == null ? List.of()
                : tripStopRepository.findByTripIdOrderByStopOrderAsc(trip.getId());
        String currentStopName = stops.stream().filter(stop -> "ARRIVED".equals(stop.getStatus()))
                .map(com.bus.modules.trips.entity.TripStopEntity::getStopName).findFirst().orElse(null);
        String nextStopName = stops.stream().filter(stop -> "PENDING".equals(stop.getStatus()))
                .map(com.bus.modules.trips.entity.TripStopEntity::getStopName).findFirst().orElse(null);

        return new ParentChildResponse(
                student.getId(),
                student.getFirstName(),
                student.getLastName(),
                student.getAdmissionNumber(),
                student.getClassName(),
                student.getSection(),
                student.getStatus(),
                trip == null ? null : trip.getId(),
                trip == null ? null : trip.getTripType(),
                trip == null ? null : trip.getStatus(),
                currentStopName,
                nextStopName,
                trip == null ? null : trip.getTripDate(),
                trip == null ? null : trip.getActualStartAt(),
                location);
    }

    private Map<String, Object> readLiveLocation(Long tripId) {
        try {
            String json = redisTemplate.opsForValue().get("bus:live:location:trip:" + tripId);
            if (json == null || json.isBlank()) {
                return null;
            }
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception exception) {
            log.warn("Unable to read live location for parent trip {}", tripId, exception);
            return null;
        }
    }
}
