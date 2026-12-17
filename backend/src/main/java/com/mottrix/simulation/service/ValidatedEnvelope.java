package com.mottrix.simulation.service;

import com.mottrix.simulation.domain.SimulationType;
import tools.jackson.databind.JsonNode;

/**
 * The fields extracted from an engine result envelope. The raw JSON nodes are
 * stored unchanged; only their identities are promoted to queryable columns.
 */
public record ValidatedEnvelope(
        String simulationId,
        SimulationType simulationType,
        String engineVersion,
        String modelVersion,
        boolean ok,
        JsonNode inputs,
        JsonNode result,
        JsonNode assumptions,
        JsonNode diagnostics,
        JsonNode warnings,
        JsonNode units
) {
}
