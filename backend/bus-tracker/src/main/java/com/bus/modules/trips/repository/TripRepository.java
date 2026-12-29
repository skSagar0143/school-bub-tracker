package com.bus.modules.trips.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.bus.modules.trips.entity.TripEntity;

public interface TripRepository extends JpaRepository<TripEntity, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT t
            FROM TripEntity t
            WHERE t.busAssignmentId = :busAssignmentId
              AND t.tripDate = :tripDate
              AND t.tripType = :tripType
            """)
    List<TripEntity> findExistingTripForUpdate(
            @Param("busAssignmentId") Long busAssignmentId,
            @Param("tripDate") LocalDate tripDate,
            @Param("tripType") String tripType);

    @Query("""
            SELECT t
            FROM TripEntity t
            JOIN TripStudentEntity ts ON ts.tripId = t.id
            WHERE ts.studentId = :studentId
              AND t.tripDate = :tripDate
              AND t.status = 'IN_PROGRESS'
            ORDER BY t.actualStartAt DESC
            """)
    List<TripEntity> findActiveTripsForStudentOnDate(
            @Param("studentId") Long studentId,
            @Param("tripDate") LocalDate tripDate);

    List<TripEntity> findBySchoolIdAndTripDateOrderByScheduledStartTimeAsc(Long schoolId, LocalDate tripDate);

    List<TripEntity> findBySchoolIdAndDriverIdAndTripDateOrderByScheduledStartTimeAsc(
            Long schoolId, Long driverId, LocalDate tripDate);

    List<TripEntity> findBySchoolIdOrderByTripDateDescScheduledStartTimeAsc(Long schoolId);

    Optional<TripEntity> findByIdAndSchoolId(Long id, Long schoolId);

    Optional<TripEntity> findByIdAndSchoolIdAndDriverIdAndStatus(Long id, Long schoolId, Long driverId, String status);

    List<TripEntity> findBySchoolIdAndDriverIdAndTripDateBetweenAndStatus(Long schoolId, Long driverId,
            LocalDate startDate, LocalDate endDate, String status);

    Optional<TripEntity> findByIdAndSchoolIdAndDriverId(Long id, Long schoolId, Long driverId);
}
