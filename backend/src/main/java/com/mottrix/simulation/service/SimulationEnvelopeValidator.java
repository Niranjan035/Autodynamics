package com.mottrix.simulation.service;

import com.mottrix.common.error.ApiException;
import com.mottrix.common.error.FieldViolation;
import com.mottrix.simulation.domain.SimulationType;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * Validates the shape of the engine result envelope at the trust boundary. It
 * never evaluates physics and never rewrites the payload; it only ensures the
 * immutable snapshot has the fields ADR-005 and ADR-007 require.
 */
@Component
public class SimulationEnvelopeValidator {

    public static final short SUPPORTED_SCHEMA_VERSION = 1;

    private static final Pattern SEMVER =
            Pattern.compile("^\\d+\\.\\d+\\.\\d+(?:[-+][0-9A-Za-z.-]+)?$");
    private static final int MAX_SIMULATION_ID_LENGTH = 64;

    public ValidatedEnvelope validate(JsonNode envelope, Integer schemaVersion) {
        if (schemaVersion != null && schemaVersion != SUPPORTED_SCHEMA_VERSION) {
            throw ApiException.unsupportedSchema(
                    "Snapshot schema version " + schemaVersion + " is not supported by this server."
            );
        }
        if (envelope == null || !envelope.isObject()) {
            throw ApiException.validation("envelope", "TYPE", "The engine result envelope must be a JSON object.");
        }

        List<FieldViolation> errors = new ArrayList<>();

        JsonNode okNode = envelope.get("ok");
        if (okNode == null || !okNode.isBoolean()) {
            errors.add(new FieldViolation("envelope.ok", "REQUIRED", "The result must declare ok as a boolean."));
        }

        JsonNode meta = envelope.get("meta");
        if (meta == null || !meta.isObject()) {
            errors.add(new FieldViolation("envelope.meta", "REQUIRED", "The result must include a meta object."));
            throw ApiException.validation(errors);
        }

        String simulationId = readText(errors, meta, "simulationId", "envelope.meta.simulationId");
        if (simulationId != null && simulationId.length() > MAX_SIMULATION_ID_LENGTH) {
            errors.add(new FieldViolation(
                    "envelope.meta.simulationId",
                    "SIZE",
                    "Simulation id must be at most " + MAX_SIMULATION_ID_LENGTH + " characters."
            ));
        }

        SimulationType simulationType = null;
        String model = readText(errors, meta, "model", "envelope.meta.model");
        if (model != null) {
            try {
                simulationType = SimulationType.valueOf(model.toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException exception) {
                errors.add(new FieldViolation(
                        "envelope.meta.model",
                        "UNSUPPORTED",
                        "Unknown simulation type '" + model + "'."
                ));
            }
            if (simulationType == SimulationType.VEHICLE) {
                // Vehicle normalization is an engine model, not a simulation snapshot.
                errors.add(new FieldViolation(
                        "envelope.meta.model",
                        "UNSUPPORTED",
                        "Vehicle normalization results cannot be stored as simulation snapshots."
                ));
                simulationType = null;
            }
        }

        String engineVersion = readText(errors, meta, "engineVersion", "envelope.meta.engineVersion");
        if (engineVersion != null && !SEMVER.matcher(engineVersion).matches()) {
            errors.add(new FieldViolation(
                    "envelope.meta.engineVersion",
                    "FORMAT",
                    "Engine version must be a semantic version such as 0.3.0."
            ));
        }

        String modelVersion = readText(errors, meta, "modelVersion", "envelope.meta.modelVersion");
        if (modelVersion != null && !SEMVER.matcher(modelVersion).matches()) {
            errors.add(new FieldViolation(
                    "envelope.meta.modelVersion",
                    "FORMAT",
                    "Model version must be a semantic version such as 1.0.0."
            ));
        }

        JsonNode inputs = meta.get("inputs");
        if (inputs == null || !inputs.isObject()) {
            errors.add(new FieldViolation("envelope.meta.inputs", "TYPE", "Inputs must be a JSON object."));
        }
        JsonNode assumptions = readArray(errors, meta, "assumptions", "envelope.meta.assumptions");
        JsonNode diagnostics = readArray(errors, meta, "diagnostics", "envelope.meta.diagnostics");
        JsonNode warnings = readArray(errors, meta, "warnings", "envelope.meta.warnings");
        JsonNode units = readArray(errors, meta, "units", "envelope.meta.units");

        boolean ok = okNode != null && okNode.isBoolean() && okNode.asBoolean();
        JsonNode result = envelope.get("result");
        if (ok && (result == null || result.isNull())) {
            errors.add(new FieldViolation(
                    "envelope.result",
                    "REQUIRED",
                    "A successful result must include the result payload."
            ));
        }
        if (!ok && result != null && result.isNull()) {
            result = null;
        }

        if (!errors.isEmpty()) {
            throw ApiException.validation(errors);
        }

        return new ValidatedEnvelope(
                simulationId,
                simulationType,
                engineVersion,
                modelVersion,
                ok,
                inputs,
                result,
                assumptions,
                diagnostics,
                warnings,
                units
        );
    }

    private String readText(List<FieldViolation> errors, JsonNode node, String field, String path) {
        JsonNode value = node.get(field);
        if (value == null || !value.isTextual() || value.asText().isBlank()) {
            errors.add(new FieldViolation(path, "REQUIRED", "This value is required."));
            return null;
        }
        return value.asText().trim();
    }

    private JsonNode readArray(List<FieldViolation> errors, JsonNode node, String field, String path) {
        JsonNode value = node.get(field);
        if (value == null || !value.isArray()) {
            errors.add(new FieldViolation(path, "TYPE", "This value must be a JSON array."));
            return null;
        }
        return value;
    }
}
