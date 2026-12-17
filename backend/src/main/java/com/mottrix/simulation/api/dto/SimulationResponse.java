package com.mottrix.simulation.api.dto;

import com.mottrix.simulation.domain.SimulationType;
import java.time.Instant;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

/**
 * Full immutable snapshot. The structured columns are the authoritative record;
 * {@code envelope} is assembled from them for clients that want the original
 * engine result shape.
 */
public record SimulationResponse(
        UUID id,
        String simulationId,
        UUID vehicleId,
        String vehicleName,
        SimulationType simulationType,
        String engineVersion,
        String modelVersion,
        boolean ok,
        String inputHash,
        int schemaVersion,
        JsonNode vehicleSnapshot,
        JsonNode envelope,
        Instant createdAt
) {
}
