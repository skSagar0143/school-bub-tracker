package com.bus.modules.drivers.service;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.time.ZoneId;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bus.modules.drivers.entity.DriversEntity;
import com.bus.modules.drivers.repository.DriversRepository;
import com.bus.modules.trips.dto.TripResponse;
import com.bus.modules.trips.dto.UpdateTripChildStatusRequest;
import com.bus.modules.trips.dto.UpdateTripStatusRequest;
import com.bus.modules.trips.entity.TripEntity;
import com.bus.modules.trips.repository.TripRepository;
import com.bus.modules.trips.service.TripService;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional
public class DriverTripService {

    private static final ZoneId SCHOOL_TIME_ZONE = ZoneId.of("Asia/Kolkata");

    private final DriversRepository driversRepository;
    private final TripRepository tripRepository;
    private final TripService tripService;

    @Transactional(readOnly = true)
    public List<TripResponse> getTodayTrips(UUID userId) {
        DriversEntity driver = getDriver(userId);
        return tripRepository.findBySchoolIdAndDriverIdAndTripDateOrderByScheduledStartTimeAsc(
                        driver.getSchoolId(), driver.getId(), LocalDate.now(SCHOOL_TIME_ZONE))
                .stream()
                .map(trip -> tripService.getTrip(trip.getId()))
                .toList();
    }

    public TripResponse updateTripStatus(UUID userId, Long tripId, UpdateTripStatusRequest request) {
        requireAssignedTrip(userId, tripId);
        return tripService.updateTripStatus(tripId, request);
    }

    public TripResponse updateStopStatus(UUID userId, Long tripId, Long stopId,
            UpdateTripChildStatusRequest request) {
        requireAssignedTrip(userId, tripId);
        return tripService.updateStopStatus(tripId, stopId, request);
    }

    public TripResponse updateStudentStatus(UUID userId, Long tripId, Long tripStudentId,
            UpdateTripChildStatusRequest request) {
        requireAssignedTrip(userId, tripId);
        return tripService.updateStudentStatus(tripId, tripStudentId, request);
    }

    private void requireAssignedTrip(UUID userId, Long tripId) {
        DriversEntity driver = getDriver(userId);
        TripEntity trip = tripRepository.findByIdAndSchoolIdAndDriverId(
                        tripId, driver.getSchoolId(), driver.getId())
                .orElseThrow(() -> new AccessDeniedException("This trip is not assigned to your driver account."));
        if (!trip.getTripDate().equals(LocalDate.now(SCHOOL_TIME_ZONE))) {
            throw new AccessDeniedException("You can only operate trips scheduled for today.");
        }
    }

    private DriversEntity getDriver(UUID userId) {
        return driversRepository.findByUserId(userId)
                .filter(driver -> "ACTIVE".equalsIgnoreCase(driver.getStatus()))
                .orElseThrow(() -> new AccessDeniedException("An active driver profile is required."));
    }
}
