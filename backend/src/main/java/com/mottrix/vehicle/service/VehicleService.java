package com.mottrix.vehicle.service;

import com.mottrix.common.PageRequests;
import com.mottrix.common.PageResponse;
import com.mottrix.common.UuidV7;
import com.mottrix.common.error.ApiException;
import com.mottrix.vehicle.api.dto.CloneVehicleRequest;
import com.mottrix.vehicle.api.dto.VehicleRequest;
import com.mottrix.vehicle.api.dto.VehicleResponse;
import com.mottrix.vehicle.api.dto.VehicleSummaryResponse;
import com.mottrix.vehicle.domain.Vehicle;
import com.mottrix.vehicle.repository.VehicleRepository;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VehicleService {

    private static final Set<String> SORT_FIELDS =
            Set.of("name", "manufacturer", "model", "createdAt", "updatedAt");

    private final VehicleRepository repository;
    private final VehicleValidator validator;
    private final VehicleMapper mapper;

    public VehicleService(VehicleRepository repository, VehicleValidator validator, VehicleMapper mapper) {
        this.repository = repository;
        this.validator = validator;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public PageResponse<VehicleSummaryResponse> list(
            String query,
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
                "updatedAt",
                SORT_FIELDS
        );
        String trimmed = query == null ? "" : query.trim();
        Page<Vehicle> vehicles = trimmed.isEmpty()
                ? repository.findAll(pageable)
                : repository
                        .findByNameContainingIgnoreCaseOrManufacturerContainingIgnoreCaseOrModelContainingIgnoreCase(
                                trimmed,
                                trimmed,
                                trimmed,
                                pageable
                        );
        return PageResponse.from(vehicles.map(mapper::toSummary));
    }

    @Transactional(readOnly = true)
    public VehicleResponse get(UUID id) {
        return mapper.toResponse(require(id));
    }

    @Transactional
    public VehicleResponse create(VehicleRequest request) {
        validator.validate(request, false);
        Instant now = Instant.now();
        Vehicle vehicle = mapper.toEntity(request);
        vehicle.setId(UuidV7.generate());
        vehicle.setCreatedAt(now);
        vehicle.setUpdatedAt(now);
        Vehicle saved = repository.saveAndFlush(vehicle);
        return mapper.toResponse(saved);
    }

    @Transactional
    public VehicleResponse update(UUID id, VehicleRequest request) {
        validator.validate(request, true);
        Vehicle vehicle = require(id);

        if (request.version() == null) {
            throw ApiException.validation(
                    "version",
                    "REQUIRED",
                    "Version is required for updates so concurrent edits are detected."
            );
        }
        long currentVersion = vehicle.getVersion() == null ? 0L : vehicle.getVersion();
        if (currentVersion != request.version()) {
            throw ApiException.conflict(
                    "This vehicle was updated elsewhere. Reload the latest version and retry."
            );
        }

        mapper.apply(request, vehicle);
        vehicle.setUpdatedAt(Instant.now());
        Vehicle saved = repository.saveAndFlush(vehicle);
        return mapper.toResponse(saved);
    }

    @Transactional
    public void delete(UUID id) {
        Vehicle vehicle = require(id);
        repository.delete(vehicle);
        repository.flush();
    }

    @Transactional
    public VehicleResponse clone(UUID id, CloneVehicleRequest request) {
        Vehicle source = require(id);
        String name = request == null || request.name() == null || request.name().isBlank()
                ? source.getName() + " copy"
                : request.name().trim();
        Vehicle copy = mapper.clone(source, name, Instant.now());
        Vehicle saved = repository.saveAndFlush(copy);
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public Vehicle require(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> ApiException.notFound("No vehicle exists with id " + id + "."));
    }

    @Transactional(readOnly = true)
    public boolean exists(UUID id) {
        return repository.existsById(id);
    }
}
