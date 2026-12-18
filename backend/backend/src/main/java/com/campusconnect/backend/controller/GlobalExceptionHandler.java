package com.campusconnect.backend.controller;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@ControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        log.warn("Malformed JSON request: {}", ex.getMessage());
        // Try to log the raw request body if available (ContentCachingRequestWrapper)
        try {
            org.springframework.web.context.request.ServletRequestAttributes attrs = (org.springframework.web.context.request.ServletRequestAttributes) org.springframework.web.context.request.RequestContextHolder.getRequestAttributes();
            if (attrs != null) {
                jakarta.servlet.http.HttpServletRequest req = attrs.getRequest();
                if (req instanceof org.springframework.web.util.ContentCachingRequestWrapper) {
                    byte[] buf = ((org.springframework.web.util.ContentCachingRequestWrapper) req).getContentAsByteArray();
                    if (buf != null && buf.length > 0) {
                        String payload = new String(buf, req.getCharacterEncoding() != null ? java.nio.charset.Charset.forName(req.getCharacterEncoding()) : java.nio.charset.StandardCharsets.UTF_8);
                        log.warn("Raw request payload: {}", payload);
                    }
                }
            }
        } catch (Exception e) {
            log.debug("Could not read raw request payload: {}", e.getMessage());
        }
        return ResponseEntity.badRequest().body(Map.of("error", "Malformed JSON request", "detail", ex.getMessage()));
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        log.warn("Validation failed: {}", ex.getMessage());
        return ResponseEntity.badRequest().body(Map.of("error", "Validation failed", "detail", ex.getMessage()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> handleAll(Exception ex) {
        log.error("Unhandled exception", ex);
        return ResponseEntity.status(500).body(Map.of("error", "Internal server error", "detail", ex.getMessage()));
    }
}
