package com.mottrix.config;

import java.util.Arrays;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS is an allowlist, never a wildcard. Local development permits the Vite
 * origin; production must set an explicit origin through the environment.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final String[] allowedOrigins;

    public WebConfig(@Value("${mottrix.cors.allowed-origins:http://localhost:5173}") String allowedOrigins) {
        this.allowedOrigins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .map(origin -> origin.endsWith("/") ? origin.substring(0, origin.length() - 1) : origin)
                .filter(origin -> !origin.isBlank())
                .toArray(String[]::new);

        if (this.allowedOrigins.length == 0) {
            throw new IllegalStateException(
                    "mottrix.cors.allowed-origins must contain at least one browser origin."
            );
        }
        if (Arrays.stream(this.allowedOrigins).anyMatch("*"::equals)) {
            throw new IllegalStateException(
                    "mottrix.cors.allowed-origins must be an explicit allowlist, not a wildcard."
            );
        }
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("Content-Type", "Accept", "X-Request-Id", "If-Match")
                .exposedHeaders("X-Request-Id", "Location")
                .maxAge(3600);
        registry.addMapping("/actuator/health")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET")
                .allowedHeaders("Accept", "X-Request-Id")
                .exposedHeaders("X-Request-Id")
                .maxAge(3600);
    }
}
