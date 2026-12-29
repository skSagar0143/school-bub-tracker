package com.bus.modules.parent.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.bus.modules.parent.dto.ParentNotificationResponse;
import com.bus.modules.parent.service.ParentNotificationService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/parent/notifications")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PARENT')")
public class ParentNotificationController {

    private final ParentNotificationService notificationService;

    @GetMapping
    public List<ParentNotificationResponse> getNotifications(Authentication authentication) {
        return notificationService.getNotifications(UUID.fromString(authentication.getName()));
    }

    @PatchMapping("/{notificationId}/read")
    public ParentNotificationResponse markAsRead(@PathVariable Long notificationId, Authentication authentication) {
        return notificationService.markAsRead(UUID.fromString(authentication.getName()), notificationId);
    }
}
