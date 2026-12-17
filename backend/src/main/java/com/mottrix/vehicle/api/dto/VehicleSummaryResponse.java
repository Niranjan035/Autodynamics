package com.mottrix.vehicle.api.dto;

import com.mottrix.vehicle.domain.Drivetrain;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Projection used by list endpoints. It omits child collections and heavy
 * details so a page of vehicles remains a single query plus a count.
 */
public record VehicleSummaryResponse(
        UUID id,
        String name,
        String manufacturer,
        String model,
        Drivetrain drivetrain,
        BigDecimal massKg,
        BigDecimal peakPowerKw,
        BigDecimal peakTorqueNm,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
}
