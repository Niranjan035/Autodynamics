package com.mottrix.simulation.api.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

/**
 * A client-computed engine result plus the exact vehicle snapshot it used. The
 * backend treats both JSON payloads as opaque, validated data.
 */
public record SimulationSnapshotRequest(
        @NotNull UUID vehicleId,
        @NotNull JsonNode vehicleSnapshot,
        @NotNull JsonNode envelope,
        @Min(1) @Max(10) Integer schemaVersion
) {
}
