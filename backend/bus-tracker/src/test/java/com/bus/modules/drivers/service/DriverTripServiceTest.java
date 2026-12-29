package com.bus.modules.drivers.service;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import com.bus.modules.drivers.entity.DriversEntity;
import com.bus.modules.drivers.repository.DriversRepository;
import com.bus.modules.trips.dto.UpdateTripStatusRequest;
import com.bus.modules.trips.repository.TripRepository;
import com.bus.modules.trips.service.TripService;

@ExtendWith(MockitoExtension.class)
class DriverTripServiceTest {

    @Mock
    private DriversRepository driversRepository;

    @Mock
    private TripRepository tripRepository;

    @Mock
    private TripService tripService;

    @InjectMocks
    private DriverTripService driverTripService;

    @Test
    void rejectsTripNotAssignedToAuthenticatedDriver() {
        UUID userId = UUID.randomUUID();
        DriversEntity driver = new DriversEntity();
        driver.setId(15L);
        driver.setSchoolId(7L);
        driver.setStatus("ACTIVE");
        when(driversRepository.findByUserId(userId)).thenReturn(Optional.of(driver));
        when(tripRepository.findByIdAndSchoolIdAndDriverId(42L, 7L, 15L)).thenReturn(Optional.empty());

        assertThrows(AccessDeniedException.class,
                () -> driverTripService.updateTripStatus(userId, 42L, new UpdateTripStatusRequest("IN_PROGRESS", null)));

        verify(tripService, never()).updateTripStatus(org.mockito.ArgumentMatchers.eq(42L),
                org.mockito.ArgumentMatchers.any());
    }
}
