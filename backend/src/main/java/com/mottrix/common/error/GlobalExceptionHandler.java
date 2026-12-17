package com.mottrix.common.error;

import com.mottrix.common.CorrelationIdFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Converts every failure into RFC 9457 Problem Details. Internal details, stack
 * traces, SQL, and entity state are logged server-side but never returned.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ProblemDetail> handleApiException(ApiException exception, HttpServletRequest request) {
        return problem(
                exception.code(),
                exception.getMessage(),
                exception.errors(),
                request
        );
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleBodyValidation(
            MethodArgumentNotValidException exception,
            HttpServletRequest request
    ) {
        List<FieldViolation> errors = new ArrayList<>();
        for (FieldError error : exception.getBindingResult().getFieldErrors()) {
            errors.add(new FieldViolation(error.getField(), "INVALID", error.getDefaultMessage()));
        }
        exception.getBindingResult().getGlobalErrors().forEach(error ->
                errors.add(new FieldViolation("_global", "INVALID", error.getDefaultMessage()))
        );
        return problem(
                ErrorCode.VALIDATION_FAILED,
                "One or more fields are invalid.",
                errors,
                request
        );
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ProblemDetail> handleConstraintViolation(
            ConstraintViolationException exception,
            HttpServletRequest request
    ) {
        List<FieldViolation> errors = exception.getConstraintViolations().stream()
                .map(this::toViolation)
                .toList();
        return problem(
                ErrorCode.VALIDATION_FAILED,
                "One or more fields are invalid.",
                errors,
                request
        );
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetail> handleUnreadableBody(
            HttpMessageNotReadableException exception,
            HttpServletRequest request
    ) {
        log.debug("Rejected unreadable JSON body", exception);
        return problem(
                ErrorCode.VALIDATION_FAILED,
                "The request body is not valid JSON or has an unexpected shape.",
                List.of(new FieldViolation("body", "MALFORMED_JSON", "Provide a valid JSON request body.")),
                request
        );
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ProblemDetail> handleTypeMismatch(
            MethodArgumentTypeMismatchException exception,
            HttpServletRequest request
    ) {
        String field = exception.getName();
        String expected = exception.getRequiredType() == null
                ? "the expected type"
                : exception.getRequiredType().getSimpleName();
        return problem(
                ErrorCode.VALIDATION_FAILED,
                "A query or path parameter has the wrong type.",
                List.of(new FieldViolation(field, "TYPE", "Expected " + expected + ".")),
                request
        );
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ProblemDetail> handleMissingParameter(
            MissingServletRequestParameterException exception,
            HttpServletRequest request
    ) {
        return problem(
                ErrorCode.VALIDATION_FAILED,
                "A required query parameter is missing.",
                List.of(new FieldViolation(exception.getParameterName(), "REQUIRED", "This parameter is required.")),
                request
        );
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<ProblemDetail> handleOptimisticLock(
            ObjectOptimisticLockingFailureException exception,
            HttpServletRequest request
    ) {
        log.info("Optimistic locking conflict on {} {}", request.getMethod(), request.getRequestURI());
        return problem(
                ErrorCode.CONFLICT,
                "This record was updated elsewhere. Reload and retry.",
                List.of(),
                request
        );
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ProblemDetail> handleDataIntegrity(
            DataIntegrityViolationException exception,
            HttpServletRequest request
    ) {
        log.warn("Database constraint violation on {} {}", request.getMethod(), request.getRequestURI(), exception);
        String detail = exception.getMessage() != null
                && exception.getMessage().toLowerCase(Locale.ROOT).contains("duplicate")
                ? "A record with the same identifier already exists."
                : "The request conflicts with an existing record or database constraint.";
        return problem(ErrorCode.CONFLICT, detail, List.of(), request);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ProblemDetail> handleNoResource(NoResourceFoundException exception, HttpServletRequest request) {
        return problem(ErrorCode.NOT_FOUND, "The requested resource does not exist.", List.of(), request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ProblemDetail> handleMethodNotAllowed(
            HttpRequestMethodNotSupportedException exception,
            HttpServletRequest request
    ) {
        return problem(
                ErrorCode.METHOD_NOT_ALLOWED,
                "The HTTP method is not supported for this endpoint.",
                List.of(),
                request
        );
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ProblemDetail> handleUnsupportedMediaType(
            HttpMediaTypeNotSupportedException exception,
            HttpServletRequest request
    ) {
        return problem(
                ErrorCode.UNSUPPORTED_MEDIA_TYPE,
                "Use application/json for request bodies.",
                List.of(),
                request
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleUnexpected(Exception exception, HttpServletRequest request) {
        log.error("Unhandled error on {} {}", request.getMethod(), request.getRequestURI(), exception);
        return problem(
                ErrorCode.INTERNAL_ERROR,
                "An unexpected error occurred. Use the trace ID when reporting the issue.",
                List.of(),
                request
        );
    }

    private FieldViolation toViolation(ConstraintViolation<?> violation) {
        String path = violation.getPropertyPath().toString();
        int lastDot = path.lastIndexOf('.');
        String field = lastDot >= 0 ? path.substring(lastDot + 1) : path;
        return new FieldViolation(field, "INVALID", violation.getMessage());
    }

    private ResponseEntity<ProblemDetail> problem(
            ErrorCode code,
            String detail,
            List<FieldViolation> errors,
            HttpServletRequest request
    ) {
        HttpStatus status = code.status();
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(code.title());
        problem.setType(URI.create("https://mottrix.app/errors/" + typeSlug(code)));
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty("code", code.name());
        String traceId = (String) request.getAttribute(CorrelationIdFilter.REQUEST_ATTRIBUTE);
        if (traceId != null && !traceId.isBlank()) {
            problem.setProperty("traceId", traceId);
        }
        if (!errors.isEmpty()) {
            problem.setProperty("errors", errors);
        }
        return ResponseEntity.status(status)
                .contentType(org.springframework.http.MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    private String typeSlug(ErrorCode code) {
        return code.name().toLowerCase(Locale.ROOT).replace('_', '-');
    }
}
