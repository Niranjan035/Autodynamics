package com.mottrix.common.error;

import org.springframework.http.HttpStatus;

/**
 * Stable machine-readable error codes. The HTTP status is part of the contract,
 * but clients should branch on {@link #code()}.
 */
public enum ErrorCode {

    VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "Validation failed"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "Resource not found"),
    CONFLICT(HttpStatus.CONFLICT, "Conflict"),
    PAYLOAD_TOO_LARGE(HttpStatus.PAYLOAD_TOO_LARGE, "Payload too large"),
    UNSUPPORTED_SCHEMA(HttpStatus.UNPROCESSABLE_ENTITY, "Unsupported snapshot schema"),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "Method not allowed"),
    UNSUPPORTED_MEDIA_TYPE(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported media type"),
    INVALID_CONFIGURATION(HttpStatus.INTERNAL_SERVER_ERROR, "Invalid server configuration"),
    DATABASE_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Database operation failed"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Internal server error");

    private final HttpStatus status;
    private final String title;

    ErrorCode(HttpStatus status, String title) {
        this.status = status;
        this.title = title;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }
}
