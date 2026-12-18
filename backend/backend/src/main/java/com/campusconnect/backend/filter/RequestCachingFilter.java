package com.campusconnect.backend.filter;

import java.io.IOException;

import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingRequestWrapper;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class RequestCachingFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        // Use a reasonable cache size (16KB) for the request body
        ContentCachingRequestWrapper wrappedRequest = new ContentCachingRequestWrapper(request, 16 * 1024);
        try {
            filterChain.doFilter(wrappedRequest, response);
        } finally {
            // ensure the cached content is available for logging (if needed)
            // do not attempt to read here (may be large)
        }
    }
}
