package com.mottrix.simulation.domain;

import com.mottrix.common.UuidToBytesConverter;
import com.mottrix.vehicle.domain.Vehicle;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Immutable snapshot of one client-computed simulation. The backend stores the
 * engine envelope verbatim; it never recalculates or reshapes physics results.
 */
@Entity
@Table(
        name = "simulation_runs",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_runs_engine_simulation",
                columnNames = "engine_simulation_id"
        ),
        indexes = {
                @Index(name = "idx_runs_vehicle_created", columnList = "vehicle_id, created_at"),
                @Index(name = "idx_runs_type_created", columnList = "simulation_type, created_at"),
                @Index(name = "idx_runs_created", columnList = "created_at")
        }
)
public class SimulationRun {

    @Id
    @Convert(converter = UuidToBytesConverter.class)
    @JdbcTypeCode(SqlTypes.BINARY)
    @Column(name = "id", nullable = false, columnDefinition = "binary(16)")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vehicle_id", nullable = false, columnDefinition = "binary(16)")
    private Vehicle vehicle;

    @Column(name = "vehicle_name", nullable = false, length = 80)
    private String vehicleName;

    @Column(name = "engine_simulation_id", nullable = false, length = 64)
    private String engineSimulationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "simulation_type", nullable = false, length = 24)
    private SimulationType simulationType;

    @Column(name = "engine_version", nullable = false, length = 24)
    private String engineVersion;

    @Column(name = "model_version", nullable = false, length = 24)
    private String modelVersion;

    @Column(name = "ok", nullable = false)
    private boolean ok;

    @Column(name = "input_hash", nullable = false, length = 64)
    private String inputHash;

    @Column(name = "schema_version", nullable = false)
    private short schemaVersion;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "vehicle_snapshot_json", nullable = false, columnDefinition = "json")
    private String vehicleSnapshotJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "inputs_json", nullable = false, columnDefinition = "json")
    private String inputsJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "result_json", columnDefinition = "json")
    private String resultJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "assumptions_json", nullable = false, columnDefinition = "json")
    private String assumptionsJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "diagnostics_json", nullable = false, columnDefinition = "json")
    private String diagnosticsJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "warnings_json", nullable = false, columnDefinition = "json")
    private String warningsJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "units_json", nullable = false, columnDefinition = "json")
    private String unitsJson;

    @Column(name = "created_at", nullable = false, columnDefinition = "datetime(6)")
    private Instant createdAt;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Vehicle getVehicle() {
        return vehicle;
    }

    public void setVehicle(Vehicle vehicle) {
        this.vehicle = vehicle;
    }

    public String getVehicleName() {
        return vehicleName;
    }

    public void setVehicleName(String vehicleName) {
        this.vehicleName = vehicleName;
    }

    public String getEngineSimulationId() {
        return engineSimulationId;
    }

    public void setEngineSimulationId(String engineSimulationId) {
        this.engineSimulationId = engineSimulationId;
    }

    public SimulationType getSimulationType() {
        return simulationType;
    }

    public void setSimulationType(SimulationType simulationType) {
        this.simulationType = simulationType;
    }

    public String getEngineVersion() {
        return engineVersion;
    }

    public void setEngineVersion(String engineVersion) {
        this.engineVersion = engineVersion;
    }

    public String getModelVersion() {
        return modelVersion;
    }

    public void setModelVersion(String modelVersion) {
        this.modelVersion = modelVersion;
    }

    public boolean isOk() {
        return ok;
    }

    public void setOk(boolean ok) {
        this.ok = ok;
    }

    public String getInputHash() {
        return inputHash;
    }

    public void setInputHash(String inputHash) {
        this.inputHash = inputHash;
    }

    public short getSchemaVersion() {
        return schemaVersion;
    }

    public void setSchemaVersion(short schemaVersion) {
        this.schemaVersion = schemaVersion;
    }

    public String getVehicleSnapshotJson() {
        return vehicleSnapshotJson;
    }

    public void setVehicleSnapshotJson(String vehicleSnapshotJson) {
        this.vehicleSnapshotJson = vehicleSnapshotJson;
    }

    public String getInputsJson() {
        return inputsJson;
    }

    public void setInputsJson(String inputsJson) {
        this.inputsJson = inputsJson;
    }

    public String getResultJson() {
        return resultJson;
    }

    public void setResultJson(String resultJson) {
        this.resultJson = resultJson;
    }

    public String getAssumptionsJson() {
        return assumptionsJson;
    }

    public void setAssumptionsJson(String assumptionsJson) {
        this.assumptionsJson = assumptionsJson;
    }

    public String getDiagnosticsJson() {
        return diagnosticsJson;
    }

    public void setDiagnosticsJson(String diagnosticsJson) {
        this.diagnosticsJson = diagnosticsJson;
    }

    public String getWarningsJson() {
        return warningsJson;
    }

    public void setWarningsJson(String warningsJson) {
        this.warningsJson = warningsJson;
    }

    public String getUnitsJson() {
        return unitsJson;
    }

    public void setUnitsJson(String unitsJson) {
        this.unitsJson = unitsJson;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof SimulationRun run) || id == null) {
            return false;
        }
        return id.equals(run.id);
    }

    @Override
    public int hashCode() {
        return id == null ? System.identityHashCode(this) : id.hashCode();
    }
}
