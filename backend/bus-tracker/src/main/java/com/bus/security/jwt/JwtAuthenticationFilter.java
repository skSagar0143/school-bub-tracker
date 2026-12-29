package com.bus.security.jwt;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import com.bus.modules.user.entity.User;
import com.bus.modules.user.repository.UserRepository;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);

        if (StringUtils.hasText(authorization)
                && authorization.startsWith("Bearer ")
                && SecurityContextHolder.getContext().getAuthentication() == null) {
            String token = authorization.substring(7).trim();

            if (StringUtils.hasText(token)) {
                try {
                    Claims claims = jwtService.parseAndValidateAccessToken(token);
                    String subject = claims.getSubject();

                    if (StringUtils.hasText(subject)) {
                        userRepository.findById(UUID.fromString(subject))
                                .filter(User::isEnabled)
                                .ifPresent(user -> {
                                    var authentication = new UsernamePasswordAuthenticationToken(
                                            subject, null,
                                            List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())));
                                    authentication.setDetails(
                                            new org.springframework.security.web.authentication.WebAuthenticationDetailsSource()
                                                    .buildDetails(request));
                                    SecurityContextHolder.getContext().setAuthentication(authentication);
                                });
                    }
                } catch (JwtException | IllegalArgumentException exception) {
                    SecurityContextHolder.clearContext();
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
