package com.bus.modules.driverabsences.services;

import java.util.List;
import java.time.LocalDate;

import com.bus.modules.driverabsences.entity.DriverAbsenceEntity;

public interface DriverAbsenceService {

    DriverAbsenceEntity markAbsent(Long driverId, Long schoolId, LocalDate startDate,
                                   LocalDate endDate, String reason, Long replacementDriverId);

    List<DriverAbsenceEntity> getDriverAbsences(Long driverId, Long schoolId);

    List<DriverAbsenceEntity> getSchoolAbsences(Long schoolId);
}
