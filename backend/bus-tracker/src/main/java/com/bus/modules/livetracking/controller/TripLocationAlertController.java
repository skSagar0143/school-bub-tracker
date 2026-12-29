package com.bus.modules.livetracking.controller;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bus.modules.livetracking.dto.TripLocationAlertResponse;
import com.bus.modules.livetracking.service.RouteDeviationService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/trips/{tripId}/alerts")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SCHOOL_ADMIN')")
public class TripLocationAlertController {

    private final RouteDeviationService routeDeviationService;

    @GetMapping
    public List<TripLocationAlertResponse> getAlerts(@PathVariable Long tripId) {
        return routeDeviationService.getAlerts(tripId);
    }
}
