package com.bus.modules.parent.dto;

import java.time.LocalDateTime;

import com.bus.modules.parent.entity.ParentNotificationEntity;

public record ParentNotificationResponse(
        Long id,
        Long studentId,
        Long tripId,
        String type,
        String title,
        String message,
        boolean read,
        LocalDateTime createdAt
) {
    public static ParentNotificationResponse from(ParentNotificationEntity entity) {
        return new ParentNotificationResponse(entity.getId(), entity.getStudentId(), entity.getTripId(),
                entity.getType(), entity.getTitle(), entity.getMessage(), entity.isRead(), entity.getCreatedAt());
    }
}
