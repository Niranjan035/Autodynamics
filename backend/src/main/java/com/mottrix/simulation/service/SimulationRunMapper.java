package com.mottrix.simulation.service;

import com.mottrix.common.JsonPayloads;
import com.mottrix.simulation.api.dto.SimulationResponse;
import com.mottrix.simulation.api.dto.SimulationSummaryResponse;
import com.mottrix.simulation.domain.SimulationRun;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Assembles the original engine envelope from the stored, immutable columns.
 * No value is transformed; JSON payloads are returned exactly as saved.
 */
@Component
public class SimulationRunMapper {

    private final JsonPayloads payloads;

    public SimulationRunMapper(JsonPayloads payloads) {
        this.payloads = payloads;
    }

    public SimulationSummaryResponse toSummary(SimulationRun run) {
        return new SimulationSummaryResponse(
                run.getId(),
                run.getEngineSimulationId(),
                run.getVehicle().getId(),
                run.getVehicleName(),
                run.getSimulationType(),
                run.getEngineVersion(),
                run.getModelVersion(),
                run.isOk(),
                run.getCreatedAt()
        );
    }

    public SimulationResponse toResponse(SimulationRun run) {
        JsonNode inputs = payloads.read(run.getInputsJson());
        JsonNode result = payloads.read(run.getResultJson());
        JsonNode assumptions = payloads.read(run.getAssumptionsJson());
        JsonNode diagnostics = payloads.read(run.getDiagnosticsJson());
        JsonNode warnings = payloads.read(run.getWarningsJson());
        JsonNode units = payloads.read(run.getUnitsJson());

        ObjectNode envelope = payloads.objectNode();
        envelope.put("ok", run.isOk());
        if (result != null && !result.isNull()) {
            envelope.set("result", result);
        } else if (diagnostics != null && diagnostics.isArray()) {
            // ADR-007 puts blocking diagnostics at the top level of a failure.
            envelope.set("diagnostics", diagnostics);
        } else {
            envelope.putArray("diagnostics");
        }
        ObjectNode meta = envelope.putObject("meta");
        meta.put("simulationId", run.getEngineSimulationId());
        meta.put("model", run.getSimulationType().name());
        meta.put("engineVersion", run.getEngineVersion());
        meta.put("modelVersion", run.getModelVersion());
        meta.set("inputs", inputs);
        meta.set("assumptions", assumptions);
        meta.set("diagnostics", diagnostics);
        meta.set("warnings", warnings);
        meta.set("units", units);

        return new SimulationResponse(
                run.getId(),
                run.getEngineSimulationId(),
                run.getVehicle().getId(),
                run.getVehicleName(),
                run.getSimulationType(),
                run.getEngineVersion(),
                run.getModelVersion(),
                run.isOk(),
                run.getInputHash(),
                run.getSchemaVersion(),
                payloads.read(run.getVehicleSnapshotJson()),
                envelope,
                run.getCreatedAt()
        );
    }
}
