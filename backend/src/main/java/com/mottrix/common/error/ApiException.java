package com.mottrix.common.error;

import java.util.List;

/**
 * Application exception that carries the stable API error code and optional
 * field violations. The global handler is the only place that turns it into a
 * Problem Details response.
 */
public class ApiException extends RuntimeException {

    private final ErrorCode code;
    private final List<FieldViolation> errors;

    public ApiException(ErrorCode code, String detail) {
        this(code, detail, List.of());
    }

    public ApiException(ErrorCode code, String detail, List<FieldViolation> errors) {
        super(detail);
        this.code = code;
        this.errors = errors == null ? List.of() : List.copyOf(errors);
    }

    public ErrorCode code() {
        return code;
    }

    public List<FieldViolation> errors() {
        return errors;
    }

    public static ApiException notFound(String detail) {
        return new ApiException(ErrorCode.NOT_FOUND, detail);
    }

    public static ApiException conflict(String detail) {
        return new ApiException(ErrorCode.CONFLICT, detail);
    }

    public static ApiException validation(String field, String code, String message) {
        return validation(List.of(new FieldViolation(field, code, message)));
    }

    public static ApiException validation(List<FieldViolation> errors) {
        return new ApiException(
                ErrorCode.VALIDATION_FAILED,
                "One or more fields are invalid.",
                errors
        );
    }

    public static ApiException payloadTooLarge(String detail) {
        return new ApiException(ErrorCode.PAYLOAD_TOO_LARGE, detail);
    }

    public static ApiException unsupportedSchema(String detail) {
        return new ApiException(ErrorCode.UNSUPPORTED_SCHEMA, detail);
    }
}
