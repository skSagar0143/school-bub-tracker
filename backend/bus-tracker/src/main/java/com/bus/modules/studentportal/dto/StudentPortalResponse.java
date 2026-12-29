package com.bus.modules.studentportal.dto;

import java.util.List;

public record StudentPortalResponse(
        Long studentId,
        String firstName,
        String lastName,
        String admissionNumber,
        String className,
        String section,
        Long schoolId,
        List<StudentTripResponse> trips
) {}
