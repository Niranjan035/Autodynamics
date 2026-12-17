package com.mottrix.simulation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.mottrix.common.error.ApiException;
import com.mottrix.common.error.ErrorCode;
import com.mottrix.common.error.FieldViolation;
import com.mottrix.simulation.domain.SimulationType;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/** Boundary tests for the immutable simulation envelope contract (ADR-005 / ADR-007). */
class SimulationEnvelopeValidatorTest {

    private final JsonMapper json = JsonMapper.builder().build();
    private final SimulationEnvelopeValidator validator = new SimulationEnvelopeValidator();

    @Test
    void acceptsAPersistableEngineEnvelopeWithoutChangingItsPayloads() {
        ObjectNode inputs = json.createObjectNode().put("rpmStart", 1000).put("rpmEnd", 7000);
        ObjectNode result = json.createObjectNode().put("peakPowerKw", 180.5);
        ObjectNode envelope = validEnvelope("ENGINE_CURVE");
        ((ObjectNode) envelope.get("meta")).set("inputs", inputs);
        envelope.set("result", result);

        ValidatedEnvelope validated = validator.validate(envelope, 1);

        assertThat(validated.simulationId()).isEqualTo("sim-engine-001");
        assertThat(validated.simulationType()).isEqualTo(SimulationType.ENGINE_CURVE);
        assertThat(validated.engineVersion()).isEqualTo("0.3.0");
        assertThat(validated.modelVersion()).isEqualTo("1.0.0");
        assertThat(validated.ok()).isTrue();
        assertThat(validated.inputs()).isEqualTo(inputs);
        assertThat(validated.result()).isEqualTo(result);
        assertThat(validated.assumptions()).isEqualTo(envelope.get("meta").get("assumptions"));
        assertThat(validated.diagnostics()).isEqualTo(envelope.get("meta").get("diagnostics"));
        assertThat(validated.warnings()).isEqualTo(envelope.get("meta").get("warnings"));
        assertThat(validated.units()).isEqualTo(envelope.get("meta").get("units"));
    }

    @Test
    void rejectsAnUnsupportedSchemaVersion() {
        ApiException exception = catchThrowableOfType(
                () -> validator.validate(validEnvelope("BRAKING"), 2),
                ApiException.class
        );

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.UNSUPPORTED_SCHEMA);
    }

    @Test
    void rejectsVehicleNormalizationAsASimulationSnapshot() {
        ApiException exception = catchThrowableOfType(
                () -> validator.validate(validEnvelope("VEHICLE"), 1),
                ApiException.class
        );

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.VALIDATION_FAILED);
        assertThat(exception.errors()).anySatisfy(violation -> {
            assertThat(violation.field()).isEqualTo("envelope.meta.model");
            assertThat(violation.code()).isEqualTo("UNSUPPORTED");
        });
    }

    @Test
    void rejectsSuccessfulEnvelopesWithoutAResult() {
        ObjectNode envelope = validEnvelope("ACCELERATION");
        envelope.remove("result");

        ApiException exception = catchThrowableOfType(
                () -> validator.validate(envelope, 1),
                ApiException.class
        );

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.VALIDATION_FAILED);
        assertThat(exception.errors()).anySatisfy(violation ->
                assertThat(violation.field()).isEqualTo("envelope.result")
        );
    }

    @Test
    void reportsEveryMissingRequiredMetaField() {
        ObjectNode envelope = json.createObjectNode();
        envelope.put("ok", true);
        envelope.putObject("meta");
        envelope.putObject("result");

        ApiException exception = catchThrowableOfType(
                () -> validator.validate(envelope, 1),
                ApiException.class
        );

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.VALIDATION_FAILED);
        assertThat(exception.errors()).extracting(FieldViolation::field).contains(
                "envelope.meta.simulationId",
                "envelope.meta.model",
                "envelope.meta.engineVersion",
                "envelope.meta.modelVersion",
                "envelope.meta.inputs",
                "envelope.meta.assumptions",
                "envelope.meta.diagnostics",
                "envelope.meta.warnings",
                "envelope.meta.units"
        );
    }

    private ObjectNode validEnvelope(String model) {
        ObjectNode meta = json.createObjectNode();
        meta.put("simulationId", "sim-engine-001");
        meta.put("model", model);
        meta.put("engineVersion", "0.3.0");
        meta.put("modelVersion", "1.0.0");
        meta.putObject("inputs").put("rpmStart", 1000);

        ArrayNode assumptions = meta.putArray("assumptions");
        assumptions.add("Steady-state curve at wide-open throttle");
        ArrayNode diagnostics = meta.putArray("diagnostics");
        diagnostics.add("INFO: curve sampled at 41 points");
        ArrayNode warnings = meta.putArray("warnings");
        warnings.add("Torque curve is derived from peak torque");
        ArrayNode units = meta.putArray("units");
        units.add("rpm");

        ObjectNode envelope = json.createObjectNode();
        envelope.put("ok", true);
        envelope.set("meta", meta);
        envelope.putObject("result").put("peakTorqueNm", 320);
        return envelope;
    }
}
