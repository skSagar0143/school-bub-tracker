package com.bus.modules.parent.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bus.modules.parent.dto.ParentChildResponse;
import com.bus.modules.parent.service.ParentPortalService;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/parent")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PARENT')")
@SecurityRequirement(name = "bearerAuth")
public class ParentPortalController {

    private final ParentPortalService parentPortalService;

    @GetMapping("/children")
    public List<ParentChildResponse> getChildren(Authentication authentication) {
        return parentPortalService.getChildren(UUID.fromString(authentication.getName()));
    }
}
