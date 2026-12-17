package com.mottrix.simulation.api.dto;

import com.mottrix.simulation.domain.SimulationType;
import java.time.Instant;
import java.util.UUID;

/**
 * Lightweight projection for snapshot lists. The full JSON envelope is only
 * returned by the detail endpoint.
 */
public record SimulationSummaryResponse(
        UUID id,
        String simulationId,
        UUID vehicleId,
        String vehicleName,
        SimulationType simulationType,
        String engineVersion,
        String modelVersion,
        boolean ok,
        Instant createdAt
) {
}
