package com.mottrix.vehicle.api;

import com.mottrix.common.ApiPaths;
import com.mottrix.common.PageResponse;
import com.mottrix.vehicle.api.dto.CloneVehicleRequest;
import com.mottrix.vehicle.api.dto.VehicleRequest;
import com.mottrix.vehicle.api.dto.VehicleResponse;
import com.mottrix.vehicle.api.dto.VehicleSummaryResponse;
import com.mottrix.vehicle.service.VehicleService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.VEHICLES)
public class VehicleController {

    private final VehicleService service;

    public VehicleController(VehicleService service) {
        this.service = service;
    }

    @GetMapping
    public PageResponse<VehicleSummaryResponse> list(
            @RequestParam(name = "q", required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "updatedAt") String sort,
            @RequestParam(defaultValue = "desc") String direction
    ) {
        return service.list(query, page, size, sort, direction);
    }

    @PostMapping
    public ResponseEntity<VehicleResponse> create(@Valid @RequestBody VehicleRequest request) {
        VehicleResponse created = service.create(request);
        return ResponseEntity
                .created(URI.create(ApiPaths.VEHICLES + "/" + created.id()))
                .body(created);
    }

    @GetMapping("/{id}")
    public VehicleResponse get(@PathVariable UUID id) {
        return service.get(id);
    }

    @PutMapping("/{id}")
    public VehicleResponse update(@PathVariable UUID id, @Valid @RequestBody VehicleRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/clone")
    public ResponseEntity<VehicleResponse> clone(
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) CloneVehicleRequest request
    ) {
        VehicleResponse cloned = service.clone(id, request);
        return ResponseEntity
                .created(URI.create(ApiPaths.VEHICLES + "/" + cloned.id()))
                .body(cloned);
    }
}
