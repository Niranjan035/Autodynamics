package com.mottrix.simulation.api;

import com.mottrix.common.ApiPaths;
import com.mottrix.common.PageResponse;
import com.mottrix.simulation.api.dto.SimulationResponse;
import com.mottrix.simulation.api.dto.SimulationSnapshotRequest;
import com.mottrix.simulation.api.dto.SimulationSummaryResponse;
import com.mottrix.simulation.domain.SimulationType;
import com.mottrix.simulation.service.SimulationRunService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SimulationRunController {

    private final SimulationRunService service;

    public SimulationRunController(SimulationRunService service) {
        this.service = service;
    }

    @GetMapping(ApiPaths.SIMULATIONS)
    public PageResponse<SimulationSummaryResponse> list(
            @RequestParam(required = false) UUID vehicleId,
            @RequestParam(required = false) SimulationType type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String direction
    ) {
        return service.list(vehicleId, type, page, size, sort, direction);
    }

    @PostMapping(ApiPaths.SIMULATIONS)
    public ResponseEntity<SimulationResponse> save(
            @Valid @RequestBody SimulationSnapshotRequest request
    ) {
        SimulationResponse saved = service.save(request);
        return ResponseEntity
                .created(URI.create(ApiPaths.SIMULATIONS + "/" + saved.id()))
                .body(saved);
    }

    @GetMapping(ApiPaths.SIMULATIONS + "/{id}")
    public SimulationResponse get(@PathVariable UUID id) {
        return service.get(id);
    }

    @DeleteMapping(ApiPaths.SIMULATIONS + "/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping(ApiPaths.VEHICLES + "/{vehicleId}/simulations")
    public PageResponse<SimulationSummaryResponse> listForVehicle(
            @PathVariable UUID vehicleId,
            @RequestParam(required = false) SimulationType type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String direction
    ) {
        return service.list(vehicleId, type, page, size, sort, direction);
    }
}
