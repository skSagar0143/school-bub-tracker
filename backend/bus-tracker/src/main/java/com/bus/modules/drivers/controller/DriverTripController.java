package com.bus.modules.drivers.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.bus.modules.drivers.service.DriverTripService;
import com.bus.modules.trips.dto.TripResponse;
import com.bus.modules.trips.dto.UpdateTripChildStatusRequest;
import com.bus.modules.trips.dto.UpdateTripStatusRequest;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/driver/trips")
@RequiredArgsConstructor
@PreAuthorize("hasRole('DRIVER')")
public class DriverTripController {

    private final DriverTripService driverTripService;

    @GetMapping("/today")
    public List<TripResponse> getTodayTrips(Authentication authentication) {
        return driverTripService.getTodayTrips(UUID.fromString(authentication.getName()));
    }

    @PatchMapping("/{tripId}/status")
    public TripResponse updateTripStatus(@PathVariable Long tripId,
            @Valid @RequestBody UpdateTripStatusRequest request, Authentication authentication) {
        return driverTripService.updateTripStatus(UUID.fromString(authentication.getName()), tripId, request);
    }

    @PatchMapping("/{tripId}/stops/{stopId}/status")
    public TripResponse updateStopStatus(@PathVariable Long tripId, @PathVariable Long stopId,
            @Valid @RequestBody UpdateTripChildStatusRequest request, Authentication authentication) {
        return driverTripService.updateStopStatus(UUID.fromString(authentication.getName()), tripId, stopId, request);
    }

    @PatchMapping("/{tripId}/students/{tripStudentId}/status")
    public TripResponse updateStudentStatus(@PathVariable Long tripId, @PathVariable Long tripStudentId,
            @Valid @RequestBody UpdateTripChildStatusRequest request, Authentication authentication) {
        return driverTripService.updateStudentStatus(
                UUID.fromString(authentication.getName()), tripId, tripStudentId, request);
    }
}
