package com.bus.modules.studentportal.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

import com.bus.modules.trips.dto.TripStopResponse;

public record StudentTripResponse(
        Long tripId,
        LocalDate tripDate,
        String tripType,
        LocalTime scheduledStartTime,
        String tripStatus,
        String studentStatus,
        String stopName,
        LocalDateTime boardedAt,
        LocalDateTime droppedAt,
        Map<String, Object> liveLocation,
        List<TripStopResponse> routeStops
) {}
