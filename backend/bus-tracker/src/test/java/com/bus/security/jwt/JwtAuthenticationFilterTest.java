package com.bus.security.jwt;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import com.bus.modules.user.entity.User;
import com.bus.modules.user.entity.UserRole;
import com.bus.modules.user.repository.UserRepository;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private UserRepository userRepository;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void doesNotAuthenticateDisabledUser() throws Exception {
        UUID userId = UUID.randomUUID();
        Claims claims = mock(Claims.class);
        User user = new User();
        user.setId(userId);
        user.setRole(UserRole.DRIVER);
        user.setEnabled(false);
        when(jwtService.parseAndValidateAccessToken("valid-signature-token")).thenReturn(claims);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        filter().doFilterInternal(request(), new MockHttpServletResponse(), (request, response) -> {});

        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void usesCurrentDatabaseRoleForAuthentication() throws Exception {
        UUID userId = UUID.randomUUID();
        Claims claims = mock(Claims.class);
        User user = new User();
        user.setId(userId);
        user.setRole(UserRole.PARENT);
        user.setEnabled(true);
        when(jwtService.parseAndValidateAccessToken("valid-signature-token")).thenReturn(claims);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        filter().doFilterInternal(request(), new MockHttpServletResponse(), (request, response) -> {});

        assertEquals("ROLE_PARENT", SecurityContextHolder.getContext().getAuthentication()
                .getAuthorities().iterator().next().getAuthority());
    }

    private JwtAuthenticationFilter filter() {
        return new JwtAuthenticationFilter(jwtService, userRepository);
    }

    private MockHttpServletRequest request() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer valid-signature-token");
        return request;
    }
}
