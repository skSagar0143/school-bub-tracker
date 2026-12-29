package com.bus.modules.parent.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;

public record ParentChildResponse(
        Long studentId,
        String firstName,
        String lastName,
        String admissionNumber,
        String className,
        String section,
        String transportStatus,
        Long activeTripId,
        String tripType,
        String tripStatus,
        LocalDate tripDate,
        LocalDateTime actualStartAt,
        Map<String, Object> liveLocation
) {}
