package com.mottrix.simulation.service;

import com.mottrix.common.Hashes;
import com.mottrix.common.JsonPayloads;
import com.mottrix.common.PageRequests;
import com.mottrix.common.PageResponse;
import com.mottrix.common.UuidV7;
import com.mottrix.common.error.ApiException;
import com.mottrix.simulation.api.dto.SimulationResponse;
import com.mottrix.simulation.api.dto.SimulationSnapshotRequest;
import com.mottrix.simulation.api.dto.SimulationSummaryResponse;
import com.mottrix.simulation.domain.SimulationRun;
import com.mottrix.simulation.domain.SimulationType;
import com.mottrix.simulation.repository.SimulationRunRepository;
import com.mottrix.vehicle.domain.Vehicle;
import com.mottrix.vehicle.repository.VehicleRepository;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

@Service
public class SimulationRunService {

    private static final Set<String> SORT_FIELDS =
            Set.of("createdAt", "vehicleName", "simulationType", "engineVersion");

    private final SimulationRunRepository repository;
    private final VehicleRepository vehicleRepository;
    private final SimulationEnvelopeValidator envelopeValidator;
    private final SimulationRunMapper mapper;
    private final JsonPayloads payloads;
    private final int maxSnapshotBytes;

    public SimulationRunService(
            SimulationRunRepository repository,
            VehicleRepository vehicleRepository,
            SimulationEnvelopeValidator envelopeValidator,
            SimulationRunMapper mapper,
            JsonPayloads payloads,
            @Value("${mottrix.limits.max-snapshot-bytes:2000000}") int maxSnapshotBytes
    ) {
        this.repository = repository;
        this.vehicleRepository = vehicleRepository;
        this.envelopeValidator = envelopeValidator;
        this.mapper = mapper;
        this.payloads = payloads;
        this.maxSnapshotBytes = maxSnapshotBytes;
    }

    @Transactional(readOnly = true)
    public PageResponse<SimulationSummaryResponse> list(
            UUID vehicleId,
            SimulationType type,
            int page,
            int size,
            String sort,
            String direction
    ) {
        Pageable pageable = PageRequests.pageable(
                page,
                size,
                direction,
                sort,
                "createdAt",
                SORT_FIELDS
        );

        if (vehicleId != null && !vehicleRepository.existsById(vehicleId)) {
            throw ApiException.notFound("No vehicle exists with id " + vehicleId + ".");
        }

        Page<SimulationRun> runs;
        if (vehicleId != null && type != null) {
            runs = repository.findByVehicleIdAndSimulationType(vehicleId, type, pageable);
        } else if (vehicleId != null) {
            runs = repository.findByVehicleId(vehicleId, pageable);
        } else if (type != null) {
            runs = repository.findBySimulationType(type, pageable);
        } else {
            runs = repository.findAll(pageable);
        }
        return PageResponse.from(runs.map(mapper::toSummary));
    }

    @Transactional(readOnly = true)
    public SimulationResponse get(UUID id) {
        return mapper.toResponse(require(id));
    }

    @Transactional
    public SimulationResponse save(SimulationSnapshotRequest request) {
        int payloadBytes = payloads.utf8Bytes(request.vehicleSnapshot())
                + payloads.utf8Bytes(request.envelope());
        if (payloadBytes > maxSnapshotBytes) {
            throw ApiException.payloadTooLarge(
                    "The snapshot is larger than the " + maxSnapshotBytes + " byte server limit."
            );
        }

        ValidatedEnvelope envelope = envelopeValidator.validate(
                request.envelope(),
                request.schemaVersion()
        );

        Vehicle vehicle = vehicleRepository.findById(request.vehicleId())
                .orElseThrow(() -> ApiException.notFound(
                        "No vehicle exists with id " + request.vehicleId() + "."
                ));

        if (repository.existsByEngineSimulationId(envelope.simulationId())) {
            throw ApiException.conflict(
                    "A snapshot with simulation id " + envelope.simulationId() + " already exists."
            );
        }

        String vehicleName = snapshotName(request.vehicleSnapshot(), vehicle.getName());
        String inputsJson = payloads.write(envelope.inputs());
        short schemaVersion = request.schemaVersion() == null
                ? SimulationEnvelopeValidator.SUPPORTED_SCHEMA_VERSION
                : request.schemaVersion().shortValue();

        SimulationRun run = new SimulationRun();
        run.setId(UuidV7.generate());
        run.setVehicle(vehicle);
        run.setVehicleName(vehicleName);
        run.setEngineSimulationId(envelope.simulationId());
        run.setSimulationType(envelope.simulationType());
        run.setEngineVersion(envelope.engineVersion());
        run.setModelVersion(envelope.modelVersion());
        run.setOk(envelope.ok());
        run.setInputHash(Hashes.sha256Hex(inputsJson));
        run.setSchemaVersion(schemaVersion);
        run.setVehicleSnapshotJson(payloads.write(request.vehicleSnapshot()));
        run.setInputsJson(inputsJson);
        run.setResultJson(payloads.write(envelope.result()));
        run.setAssumptionsJson(payloads.write(envelope.assumptions()));
        run.setDiagnosticsJson(payloads.write(envelope.diagnostics()));
        run.setWarningsJson(payloads.write(envelope.warnings()));
        run.setUnitsJson(payloads.write(envelope.units()));
        run.setCreatedAt(Instant.now());

        SimulationRun saved = repository.saveAndFlush(run);
        return mapper.toResponse(saved);
    }

    @Transactional
    public void delete(UUID id) {
        SimulationRun run = require(id);
        repository.delete(run);
        repository.flush();
    }

    @Transactional(readOnly = true)
    public SimulationRun require(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> ApiException.notFound("No simulation snapshot exists with id " + id + "."));
    }

    private String snapshotName(JsonNode snapshot, String fallback) {
        JsonNode name = snapshot.get("name");
        if (name != null && name.isTextual() && !name.asText().isBlank()) {
            return name.asText().trim();
        }
        return fallback;
    }
}
