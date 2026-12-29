package com.bus.modules.user.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import io.jsonwebtoken.Claims;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;

import com.bus.modules.user.dto.LoginRequest;
import com.bus.modules.user.dto.RefreshTokenRequest;
import com.bus.modules.user.dto.ChangePasswordRequest;
import com.bus.modules.user.dto.LoginResponse;
import com.bus.modules.user.dto.UserResponse;
import com.bus.modules.user.entity.User;
import com.bus.modules.user.repository.UserRepository;
import com.bus.security.jwt.JwtService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication")
public class AuthController {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @PostMapping("/change-password")
    @PreAuthorize("isAuthenticated()")
    public void changePassword(@Valid @RequestBody ChangePasswordRequest request, Authentication authentication) {
        UUID userId = UUID.fromString(authentication.getName());
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User account not found."));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setPasswordDisplayEncrypted(null);
        user.setRefreshTokenId(null);
        userRepository.save(user);
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.OK)
    @Operation(summary = "Login using Login ID (or legacy email) and password")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        String identifier = request.loginId() != null && !request.loginId().isBlank()
                ? request.loginId().trim()
                : request.email() == null ? "" : request.email().trim();
        if (identifier.isBlank()) {
            throw new IllegalArgumentException("Login ID is required.");
        }

        User user = userRepository.findByLoginIdIgnoreCase(identifier)
                .or(() -> userRepository.findByEmailIgnoreCase(identifier))
                .orElseThrow(() -> new IllegalArgumentException("Invalid login ID or password."));

        if (!user.isEnabled() || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid login ID or password.");
        }

        String subject = user.getId().toString();
        String authority = "ROLE_" + user.getRole().name();
        String refreshToken = jwtService.generateRefreshToken(subject);
        user.setRefreshTokenId(jwtService.parseAndValidateRefreshToken(refreshToken).getId());
        userRepository.save(user);
        return new LoginResponse("Bearer", jwtService.generateAccessToken(subject, List.of(authority)),
                refreshToken, jwtService.getAccessTokenExpirationSeconds(), UserResponse.from(user));
    }

    @PostMapping("/refresh")
    @ResponseStatus(HttpStatus.OK)
    @Transactional
    @Operation(summary = "Rotate a refresh token and issue a new access token")
    public LoginResponse refresh(@Valid @RequestBody RefreshTokenRequest request) {
        try {
            Claims claims = jwtService.parseAndValidateRefreshToken(request.refreshToken());
            UUID userId = UUID.fromString(claims.getSubject());
            User user = userRepository.findByIdForUpdate(userId)
                    .filter(User::isEnabled)
                    .orElseThrow(() -> new IllegalArgumentException("Account is unavailable."));
            if (user.getRefreshTokenId() == null || !user.getRefreshTokenId().equals(claims.getId())) {
                throw new IllegalArgumentException("Refresh token has already been used or revoked.");
            }

            String subject = user.getId().toString();
            String authority = "ROLE_" + user.getRole().name();
            String nextRefreshToken = jwtService.generateRefreshToken(subject);
            user.setRefreshTokenId(jwtService.parseAndValidateRefreshToken(nextRefreshToken).getId());
            userRepository.save(user);
            return new LoginResponse("Bearer", jwtService.generateAccessToken(subject, List.of(authority)),
                    nextRefreshToken, jwtService.getAccessTokenExpirationSeconds(), UserResponse.from(user));
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token is invalid, expired or revoked.");
        }
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    @Operation(summary = "Revoke the current refresh token")
    public void logout(@Valid @RequestBody RefreshTokenRequest request) {
        try {
            Claims claims = jwtService.parseAndValidateRefreshToken(request.refreshToken());
            UUID userId = UUID.fromString(claims.getSubject());
            userRepository.findByIdForUpdate(userId).ifPresent(user -> {
                if (claims.getId().equals(user.getRefreshTokenId())) {
                    user.setRefreshTokenId(null);
                    userRepository.save(user);
                }
            });
        } catch (Exception ignored) {
            // Logout is intentionally idempotent and does not reveal token validity.
        }
    }
}
