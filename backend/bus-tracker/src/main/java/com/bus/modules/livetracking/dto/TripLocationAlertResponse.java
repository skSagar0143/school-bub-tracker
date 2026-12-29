package com.bus.modules.livetracking.dto;

import java.time.LocalDateTime;

import com.bus.modules.livetracking.entity.TripLocationAlertEntity;

public record TripLocationAlertResponse(
        Long id,
        Long tripId,
        Long busId,
        Long driverId,
        Double latitude,
        Double longitude,
        Double deviationMeters,
        String status,
        LocalDateTime createdAt,
        LocalDateTime resolvedAt
) {
    public static TripLocationAlertResponse from(TripLocationAlertEntity entity) {
        return new TripLocationAlertResponse(entity.getId(), entity.getTripId(), entity.getBusId(),
                entity.getDriverId(), entity.getLatitude(), entity.getLongitude(), entity.getDeviationMeters(),
                entity.getStatus(), entity.getCreatedAt(), entity.getResolvedAt());
    }
}
