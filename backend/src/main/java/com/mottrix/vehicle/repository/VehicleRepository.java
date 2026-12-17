package com.mottrix.vehicle.repository;

import com.mottrix.vehicle.domain.Vehicle;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VehicleRepository extends JpaRepository<Vehicle, UUID> {

    Page<Vehicle> findByNameContainingIgnoreCaseOrManufacturerContainingIgnoreCaseOrModelContainingIgnoreCase(
            String name,
            String manufacturer,
            String model,
            Pageable pageable
    );
}
