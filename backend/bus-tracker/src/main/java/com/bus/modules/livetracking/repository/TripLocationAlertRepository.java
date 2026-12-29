package com.bus.modules.livetracking.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bus.modules.livetracking.entity.TripLocationAlertEntity;

public interface TripLocationAlertRepository extends JpaRepository<TripLocationAlertEntity, Long> {
    List<TripLocationAlertEntity> findByTripIdOrderByCreatedAtDesc(Long tripId);

    Optional<TripLocationAlertEntity> findFirstByTripIdAndStatusOrderByCreatedAtDesc(Long tripId, String status);
}
