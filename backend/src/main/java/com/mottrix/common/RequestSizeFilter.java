package com.mottrix.common;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Rejects obviously oversized request bodies before they reach the application.
 * Endpoint-specific limits (vehicle 64 kB, snapshot 2 MB) are also enforced in
 * the service layer where the JSON has a known meaning.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RequestSizeFilter extends OncePerRequestFilter {

    private final long maxRequestBytes;

    public RequestSizeFilter(@Value("${mottrix.limits.max-request-bytes:2200000}") long maxRequestBytes) {
        this.maxRequestBytes = maxRequestBytes;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        long declaredLength = request.getContentLengthLong();
        if (declaredLength > maxRequestBytes) {
            response.reset();
            response.setStatus(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
            response.setContentType("application/problem+json");
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            String traceId = (String) request.getAttribute(CorrelationIdFilter.REQUEST_ATTRIBUTE);
            String safeTrace = traceId == null ? "" : traceId.replace("\"", "");
            response.getWriter().write("""
                    {"type":"https://mottrix.app/errors/payload-too-large","title":"Payload too large","status":413,"detail":"The request body exceeds the server limit.","code":"PAYLOAD_TOO_LARGE","traceId":"%s"}
                    """.formatted(safeTrace).trim());
            return;
        }
        filterChain.doFilter(request, response);
    }
}
