package com.mottrix.simulation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mottrix.common.Hashes;
import com.mottrix.common.JsonPayloads;
import com.mottrix.common.error.ApiException;
import com.mottrix.common.error.ErrorCode;
import com.mottrix.simulation.api.dto.SimulationResponse;
import com.mottrix.simulation.api.dto.SimulationSnapshotRequest;
import com.mottrix.simulation.domain.SimulationRun;
import com.mottrix.simulation.domain.SimulationType;
import com.mottrix.simulation.repository.SimulationRunRepository;
import com.mottrix.vehicle.domain.Vehicle;
import com.mottrix.vehicle.repository.VehicleRepository;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Service tests without a database. They prove that the backend only stores
 * client-computed envelopes verbatim and enforces the snapshot trust boundary.
 */
class SimulationRunServiceTest {

    private static final UUID VEHICLE_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");

    private final JsonMapper json = JsonMapper.builder().build();
    private final JsonPayloads payloads = new JsonPayloads(json);
    private final SimulationRunRepository runs = mock(SimulationRunRepository.class);
    private final VehicleRepository vehicles = mock(VehicleRepository.class);
    private final SimulationEnvelopeValidator validator = new SimulationEnvelopeValidator();
    private final SimulationRunMapper mapper = new SimulationRunMapper(payloads);
    private Vehicle vehicle;
    private SimulationRunService service;

    @BeforeEach
    void setUp() {
        vehicle = new Vehicle();
        vehicle.setId(VEHICLE_ID);
        vehicle.setName("Reference Sports Coupe");

        when(vehicles.findById(VEHICLE_ID)).thenReturn(Optional.of(vehicle));
        when(runs.existsByEngineSimulationId(anyString())).thenReturn(false);
        when(runs.saveAndFlush(any(SimulationRun.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service = new SimulationRunService(runs, vehicles, validator, mapper, payloads, 2_000_000);
    }

    @Test
    void storesAndReassemblesTheOriginalEnvelopeVerbatim() {
        ObjectNode envelope = validEnvelope("ENGINE_CURVE");
        ObjectNode inputs = (ObjectNode) envelope.get("meta").get("inputs");
        ObjectNode result = (ObjectNode) envelope.get("result");

        SimulationResponse response = service.save(request(VEHICLE_ID, envelope));

        assertThat(response.id()).isNotNull();
        assertThat(response.simulationId()).isEqualTo("sim-engine-001");
        assertThat(response.vehicleId()).isEqualTo(VEHICLE_ID);
        assertThat(response.vehicleName()).isEqualTo("Snapshot Coupe");
        assertThat(response.simulationType()).isEqualTo(SimulationType.ENGINE_CURVE);
        assertThat(response.engineVersion()).isEqualTo("0.3.0");
        assertThat(response.modelVersion()).isEqualTo("1.0.0");
        assertThat(response.ok()).isTrue();
        assertThat(response.schemaVersion()).isEqualTo(1);
        assertThat(response.inputHash()).isEqualTo(Hashes.sha256Hex(payloads.write(inputs)));
        assertThat(response.vehicleSnapshot().get("name").asText()).isEqualTo("Snapshot Coupe");

        assertThat(response.envelope().get("ok").asBoolean()).isTrue();
        assertThat(response.envelope().get("result")).isEqualTo(result);
        assertThat(response.envelope().get("meta").get("model").asText()).isEqualTo("ENGINE_CURVE");
        assertThat(response.envelope().get("meta").get("inputs")).isEqualTo(inputs);
        assertThat(response.envelope().get("meta").get("assumptions"))
                .isEqualTo(envelope.get("meta").get("assumptions"));
        assertThat(response.envelope().get("meta").get("diagnostics"))
                .isEqualTo(envelope.get("meta").get("diagnostics"));
        assertThat(response.envelope().get("meta").get("warnings"))
                .isEqualTo(envelope.get("meta").get("warnings"));
        assertThat(response.envelope().get("meta").get("units"))
                .isEqualTo(envelope.get("meta").get("units"));

        ArgumentCaptor<SimulationRun> captor = ArgumentCaptor.forClass(SimulationRun.class);
        verify(runs).saveAndFlush(captor.capture());
        SimulationRun stored = captor.getValue();
        assertThat(stored.getInputsJson()).isEqualTo(payloads.write(inputs));
        assertThat(stored.getResultJson()).isEqualTo(payloads.write(result));
        assertThat(stored.getVehicleSnapshotJson()).isEqualTo(payloads.write(request(VEHICLE_ID, envelope).vehicleSnapshot()));
        assertThat(stored.getDiagnosticsJson()).isEqualTo(payloads.write(envelope.get("meta").get("diagnostics")));
        assertThat(stored.getCreatedAt()).isNotNull();
    }

    @Test
    void preservesBlockingDiagnosticsForFailedEnvelopes() {
        ObjectNode envelope = validEnvelope("BRAKING");
        envelope.put("ok", false);
        envelope.remove("result");

        SimulationResponse response = service.save(request(VEHICLE_ID, envelope));

        assertThat(response.ok()).isFalse();
        assertThat(response.envelope().has("result")).isFalse();
        assertThat(response.envelope().get("diagnostics"))
                .isEqualTo(envelope.get("meta").get("diagnostics"));
        assertThat(response.envelope().get("meta").get("diagnostics"))
                .isEqualTo(envelope.get("meta").get("diagnostics"));
    }

    @Test
    void rejectsDuplicateSimulationIdsBeforeWriting() {
        when(runs.existsByEngineSimulationId("sim-engine-001")).thenReturn(true);

        ApiException exception = catchThrowableOfType(
                () -> service.save(request(VEHICLE_ID, validEnvelope("GEARBOX"))),
                ApiException.class
        );

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.CONFLICT);
        verify(runs, never()).saveAndFlush(any(SimulationRun.class));
    }

    @Test
    void rejectsSnapshotsForUnknownVehicles() {
        UUID unknown = UUID.fromString("22222222-2222-2222-2222-222222222222");
        when(vehicles.findById(unknown)).thenReturn(Optional.empty());

        ApiException exception = catchThrowableOfType(
                () -> service.save(request(unknown, validEnvelope("FUEL"))),
                ApiException.class
        );

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.NOT_FOUND);
        verify(runs, never()).saveAndFlush(any(SimulationRun.class));
    }

    @Test
    void rejectsVehicleNormalizationEnvelopes() {
        ApiException exception = catchThrowableOfType(
                () -> service.save(request(VEHICLE_ID, validEnvelope("VEHICLE"))),
                ApiException.class
        );

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.VALIDATION_FAILED);
        verify(runs, never()).saveAndFlush(any(SimulationRun.class));
    }

    @Test
    void rejectsSnapshotsLargerThanTheConfiguredLimit() {
        SimulationRunService limited = new SimulationRunService(
                runs, vehicles, validator, mapper, payloads, 16
        );

        ApiException exception = catchThrowableOfType(
                () -> limited.save(request(VEHICLE_ID, validEnvelope("ROAD"))),
                ApiException.class
        );

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.PAYLOAD_TOO_LARGE);
        verify(runs, never()).saveAndFlush(any(SimulationRun.class));
    }

    @Test
    void reportsMissingSnapshotsThroughTheNotFoundContract() {
        UUID unknown = UUID.fromString("33333333-3333-3333-3333-333333333333");
        when(runs.findById(unknown)).thenReturn(Optional.empty());

        ApiException exception = catchThrowableOfType(() -> service.get(unknown), ApiException.class);

        assertThat(exception).isNotNull();
        assertThat(exception.code()).isEqualTo(ErrorCode.NOT_FOUND);
    }

    private SimulationSnapshotRequest request(UUID vehicleId, ObjectNode envelope) {
        ObjectNode snapshot = json.createObjectNode();
        snapshot.put("id", vehicleId.toString());
        snapshot.put("name", "Snapshot Coupe");
        return new SimulationSnapshotRequest(vehicleId, snapshot, envelope, 1);
    }

    private ObjectNode validEnvelope(String model) {
        ObjectNode meta = json.createObjectNode();
        meta.put("simulationId", "sim-engine-001");
        meta.put("model", model);
        meta.put("engineVersion", "0.3.0");
        meta.put("modelVersion", "1.0.0");
        meta.putObject("inputs").put("sampleCount", 41);

        ArrayNode assumptions = meta.putArray("assumptions");
        assumptions.add("Ambient temperature 20 C");
        ArrayNode diagnostics = meta.putArray("diagnostics");
        diagnostics.add("INFO: inputs normalized");
        ArrayNode warnings = meta.putArray("warnings");
        warnings.add("Derived curve used");
        ArrayNode units = meta.putArray("units");
        units.add("rpm");

        ObjectNode envelope = json.createObjectNode();
        envelope.put("ok", true);
        envelope.set("meta", meta);
        envelope.putObject("result").put("peakPowerKw", 180.5);
        return envelope;
    }
}
