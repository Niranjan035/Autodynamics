package com.mottrix.common;

import com.mottrix.common.error.ApiException;
import com.mottrix.common.error.FieldViolation;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/**
 * Validates and normalizes pagination and sort parameters. Sort fields are an
 * explicit allowlist so a query string can never reach an arbitrary entity
 * property.
 */
public final class PageRequests {

    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 100;

    private PageRequests() {
    }

    public static Pageable pageable(
            int page,
            int size,
            String direction,
            String requestedSort,
            String defaultSortField,
            Set<String> allowedSortFields
    ) {
        if (page < 0) {
            throw ApiException.validation("page", "RANGE", "Page must be zero or greater.");
        }
        if (size < 1 || size > MAX_SIZE) {
            throw ApiException.validation(
                    "size",
                    "RANGE",
                    "Page size must be between 1 and " + MAX_SIZE + "."
            );
        }

        String sortField = requestedSort == null || requestedSort.isBlank()
                ? defaultSortField
                : requestedSort.trim();
        if (!allowedSortFields.contains(sortField)) {
            throw new ApiException(
                    com.mottrix.common.error.ErrorCode.VALIDATION_FAILED,
                    "One or more fields are invalid.",
                    List.of(new FieldViolation(
                            "sort",
                            "UNSUPPORTED",
                            "Supported sort fields are: "
                                    + String.join(", ", allowedSortFields.stream().sorted().toList())
                    ))
            );
        }

        return PageRequest.of(page, size, Sort.by(parseDirection(direction), sortField));
    }

    private static Sort.Direction parseDirection(String direction) {
        if (direction == null || direction.isBlank()) {
            return Sort.Direction.DESC;
        }
        return switch (direction.trim().toLowerCase()) {
            case "asc" -> Sort.Direction.ASC;
            case "desc" -> Sort.Direction.DESC;
            default -> throw ApiException.validation(
                    "direction",
                    "UNSUPPORTED",
                    "Direction must be asc or desc."
            );
        };
    }
}
