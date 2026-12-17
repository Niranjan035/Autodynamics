package com.mottrix.simulation.repository;

import com.mottrix.simulation.domain.SimulationRun;
import com.mottrix.simulation.domain.SimulationType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SimulationRunRepository extends JpaRepository<SimulationRun, UUID> {

    Page<SimulationRun> findByVehicleId(UUID vehicleId, Pageable pageable);

    Page<SimulationRun> findBySimulationType(SimulationType simulationType, Pageable pageable);

    Page<SimulationRun> findByVehicleIdAndSimulationType(
            UUID vehicleId,
            SimulationType simulationType,
            Pageable pageable
    );

    boolean existsByEngineSimulationId(String engineSimulationId);

    Optional<SimulationRun> findByEngineSimulationId(String engineSimulationId);
}
