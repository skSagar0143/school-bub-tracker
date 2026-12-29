package com.bus.modules.livetracking.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import com.bus.modules.livetracking.dto.TripLocationAlertResponse;
import com.bus.modules.livetracking.entity.TripLocationAlertEntity;
import com.bus.modules.livetracking.repository.TripLocationAlertRepository;
import com.bus.modules.trips.entity.TripEntity;
import com.bus.modules.trips.entity.TripStopEntity;
import com.bus.modules.trips.repository.TripRepository;
import com.bus.modules.trips.repository.TripStopRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional
public class RouteDeviationService {

    private static final double EARTH_RADIUS_METERS = 6_371_000.0;

    private final TripLocationAlertRepository alertRepository;
    private final TripStopRepository tripStopRepository;
    private final TripRepository tripRepository;

    @Value("${app.tracking.route-deviation-threshold-meters:500}")
    private double deviationThresholdMeters;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void evaluate(TripEntity trip, double latitude, double longitude) {
        List<TripStopEntity> stops = tripStopRepository.findByTripIdOrderByStopOrderAsc(trip.getId())
                .stream()
                .filter(stop -> stop.getLatitude() != null && stop.getLongitude() != null)
                .toList();
        if (stops.size() < 2) return;

        double nearestDistance = Double.MAX_VALUE;
        for (int index = 0; index < stops.size() - 1; index++) {
            TripStopEntity start = stops.get(index);
            TripStopEntity end = stops.get(index + 1);
            nearestDistance = Math.min(nearestDistance, distanceToSegmentMeters(
                    latitude, longitude, start.getLatitude(), start.getLongitude(),
                    end.getLatitude(), end.getLongitude()));
        }

        var openAlert = alertRepository.findFirstByTripIdAndStatusOrderByCreatedAtDesc(trip.getId(), "OPEN");
        if (nearestDistance > deviationThresholdMeters) {
            TripLocationAlertEntity alert = openAlert.orElseGet(TripLocationAlertEntity::new);
            if (alert.getId() == null) {
                alert.setSchoolId(trip.getSchoolId());
                alert.setTripId(trip.getId());
                alert.setBusId(trip.getBusId());
                alert.setDriverId(trip.getDriverId());
                alert.setStatus("OPEN");
            }
            double roundedDistance = Math.round(nearestDistance * 10.0) / 10.0;
            if (alert.getDeviationMeters() == null || roundedDistance > alert.getDeviationMeters()) {
                alert.setLatitude(latitude);
                alert.setLongitude(longitude);
                alert.setDeviationMeters(roundedDistance);
                alertRepository.save(alert);
            }
        } else {
            openAlert.ifPresent(alert -> {
                alert.setStatus("RESOLVED");
                alert.setResolvedAt(LocalDateTime.now());
                alertRepository.save(alert);
            });
        }
    }

    @Transactional(readOnly = true)
    public List<TripLocationAlertResponse> getAlerts(Long tripId) {
        if (!tripRepository.existsById(tripId)) {
            throw new IllegalArgumentException("Trip not found.");
        }
        return alertRepository.findByTripIdOrderByCreatedAtDesc(tripId)
                .stream().map(TripLocationAlertResponse::from).toList();
    }

    private double distanceToSegmentMeters(double pointLat, double pointLon,
            double startLat, double startLon, double endLat, double endLon) {
        double meanLatitude = Math.toRadians((startLat + endLat + pointLat) / 3.0);
        double scaleX = Math.cos(meanLatitude) * EARTH_RADIUS_METERS * Math.PI / 180.0;
        double scaleY = EARTH_RADIUS_METERS * Math.PI / 180.0;

        double px = pointLon * scaleX;
        double py = pointLat * scaleY;
        double ax = startLon * scaleX;
        double ay = startLat * scaleY;
        double bx = endLon * scaleX;
        double by = endLat * scaleY;

        double dx = bx - ax;
        double dy = by - ay;
        double lengthSquared = dx * dx + dy * dy;
        if (lengthSquared == 0) return Math.hypot(px - ax, py - ay);

        double projection = ((px - ax) * dx + (py - ay) * dy) / lengthSquared;
        double clamped = Math.max(0.0, Math.min(1.0, projection));
        return Math.hypot(px - (ax + clamped * dx), py - (ay + clamped * dy));
    }
}
