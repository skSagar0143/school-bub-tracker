package com.bus.modules.livetracking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.bus.modules.livetracking.entity.TripLocationAlertEntity;
import com.bus.modules.livetracking.repository.TripLocationAlertRepository;
import com.bus.modules.trips.entity.TripEntity;
import com.bus.modules.trips.entity.TripStopEntity;
import com.bus.modules.trips.repository.TripRepository;
import com.bus.modules.trips.repository.TripStopRepository;

@ExtendWith(MockitoExtension.class)
class RouteDeviationServiceTest {

    @Mock
    private TripLocationAlertRepository alertRepository;

    @Mock
    private TripStopRepository tripStopRepository;

    @Mock
    private TripRepository tripRepository;

    private RouteDeviationService service;

    @BeforeEach
    void setUp() {
        service = new RouteDeviationService(alertRepository, tripStopRepository, tripRepository);
        ReflectionTestUtils.setField(service, "deviationThresholdMeters", 500.0);
        ReflectionTestUtils.setField(service, "stopGeofenceRadiusMeters", 100.0);
    }

    @Test
    void opensAlertWhenGpsIsOutsideConfiguredRouteThreshold() {
        TripEntity trip = trip();
        when(tripStopRepository.findByTripIdOrderByStopOrderAsc(42L)).thenReturn(routeStops());
        when(alertRepository.findFirstByTripIdAndStatusOrderByCreatedAtDesc(42L, "OPEN"))
                .thenReturn(Optional.empty());

        service.evaluate(trip, 0.01, 0.01);

        ArgumentCaptor<TripLocationAlertEntity> captor = ArgumentCaptor.forClass(TripLocationAlertEntity.class);
        verify(alertRepository).save(captor.capture());
        assertEquals("OPEN", captor.getValue().getStatus());
        assertEquals(42L, captor.getValue().getTripId());
        org.junit.jupiter.api.Assertions.assertTrue(captor.getValue().getDeviationMeters() > 500.0);
    }

    @Test
    void resolvesOpenAlertWhenGpsReturnsToRoute() {
        TripEntity trip = trip();
        TripLocationAlertEntity existing = new TripLocationAlertEntity();
        existing.setTripId(42L);
        existing.setStatus("OPEN");
        existing.setDeviationMeters(800.0);
        when(tripStopRepository.findByTripIdOrderByStopOrderAsc(42L)).thenReturn(routeStops());
        when(alertRepository.findFirstByTripIdAndStatusOrderByCreatedAtDesc(42L, "OPEN"))
                .thenReturn(Optional.of(existing));

        service.evaluate(trip, 0.001, 0.01);

        assertEquals("RESOLVED", existing.getStatus());
        org.junit.jupiter.api.Assertions.assertNotNull(existing.getResolvedAt());
        verify(alertRepository).save(existing);
    }

    @Test
    void doesNotCreateAlertWhenGpsIsWithinRouteThreshold() {
        TripEntity trip = trip();
        when(tripStopRepository.findByTripIdOrderByStopOrderAsc(42L)).thenReturn(routeStops());
        when(alertRepository.findFirstByTripIdAndStatusOrderByCreatedAtDesc(eq(42L), eq("OPEN")))
                .thenReturn(Optional.empty());

        service.evaluate(trip, 0.001, 0.01);

        verify(alertRepository, never()).save(any());
    }

    @Test
    void marksNextStopArrivedWhenBusEntersStopGeofence() {
        TripEntity trip = trip();
        List<TripStopEntity> stops = routeStops();
        when(tripStopRepository.findByTripIdOrderByStopOrderAsc(42L)).thenReturn(stops);
        when(alertRepository.findFirstByTripIdAndStatusOrderByCreatedAtDesc(42L, "OPEN"))
                .thenReturn(Optional.empty());

        service.evaluate(trip, 0.0, 0.0005);

        assertEquals("ARRIVED", stops.get(0).getStatus());
        org.mockito.Mockito.verify(tripStopRepository).save(stops.get(0));
    }

    private TripEntity trip() {
        TripEntity trip = new TripEntity();
        trip.setStatus("IN_PROGRESS");
        trip.setId(42L);
        trip.setSchoolId(7L);
        trip.setBusId(12L);
        trip.setDriverId(15L);
        return trip;
    }

    private List<TripStopEntity> routeStops() {
        TripStopEntity first = new TripStopEntity();
        first.setLatitude(0.0);
        first.setLongitude(0.0);
        first.setStopOrder(1);

        TripStopEntity second = new TripStopEntity();
        second.setLatitude(0.0);
        second.setLongitude(0.02);
        second.setStopOrder(2);
        return List.of(first, second);
    }
}
