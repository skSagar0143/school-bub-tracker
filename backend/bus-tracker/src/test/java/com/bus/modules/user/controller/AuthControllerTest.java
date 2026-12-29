package com.bus.modules.user.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import com.bus.modules.user.dto.LoginResponse;
import com.bus.modules.user.dto.RefreshTokenRequest;
import com.bus.modules.user.entity.User;
import com.bus.modules.user.entity.UserRole;
import com.bus.modules.user.repository.UserRepository;
import com.bus.security.jwt.JwtService;

import io.jsonwebtoken.Claims;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthController authController;

    @Test
    void refreshRotatesRefreshTokenIdentifier() {
        UUID userId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        user.setFullName("School Admin");
        user.setRole(UserRole.SCHOOL_ADMIN);
        user.setEnabled(true);
        user.setRefreshTokenId("old-jti");

        Claims oldClaims = org.mockito.Mockito.mock(Claims.class);
        Claims newClaims = org.mockito.Mockito.mock(Claims.class);
        when(jwtService.parseAndValidateRefreshToken("old-refresh")).thenReturn(oldClaims);
        when(oldClaims.getSubject()).thenReturn(userId.toString());
        when(oldClaims.getId()).thenReturn("old-jti");
        when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
        when(jwtService.generateRefreshToken(userId.toString())).thenReturn("new-refresh");
        when(jwtService.parseAndValidateRefreshToken("new-refresh")).thenReturn(newClaims);
        when(newClaims.getId()).thenReturn("new-jti");
        when(jwtService.generateAccessToken(userId.toString(), List.of("ROLE_SCHOOL_ADMIN")))
                .thenReturn("new-access");

        LoginResponse response = authController.refresh(new RefreshTokenRequest("old-refresh"));

        assertEquals("new-access", response.accessToken());
        assertEquals("new-refresh", response.refreshToken());
        assertEquals("new-jti", user.getRefreshTokenId());
        verify(userRepository).save(user);
    }

    @Test
    void rejectsARefreshTokenThatHasAlreadyBeenRotated() {
        UUID userId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        user.setRole(UserRole.SCHOOL_ADMIN);
        user.setEnabled(true);
        user.setRefreshTokenId("current-jti");

        Claims claims = org.mockito.Mockito.mock(Claims.class);
        when(jwtService.parseAndValidateRefreshToken("replayed-refresh")).thenReturn(claims);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(claims.getId()).thenReturn("old-jti");
        when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

        assertThrows(ResponseStatusException.class,
                () -> authController.refresh(new RefreshTokenRequest("replayed-refresh")));

        verify(userRepository, never()).save(user);
    }
}
