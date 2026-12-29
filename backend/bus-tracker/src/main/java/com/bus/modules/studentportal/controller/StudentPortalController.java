package com.bus.modules.studentportal.controller;

import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bus.modules.studentportal.dto.StudentPortalResponse;
import com.bus.modules.studentportal.service.StudentPortalService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/student")
@RequiredArgsConstructor
@PreAuthorize("hasRole('STUDENT')")
public class StudentPortalController {

    private final StudentPortalService studentPortalService;

    @GetMapping("/me")
    public StudentPortalResponse getMyPortal(Authentication authentication) {
        return studentPortalService.getMyPortal(UUID.fromString(authentication.getName()));
    }
}
