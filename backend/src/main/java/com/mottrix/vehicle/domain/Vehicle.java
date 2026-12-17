package com.mottrix.vehicle.domain;

import com.mottrix.common.UuidToBytesConverter;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.ListIndexBase;
import org.hibernate.type.SqlTypes;

/**
 * Vehicle aggregate root. Scalar specs are embedded so the aggregate is loaded
 * atomically; only the genuinely ordered collections are separate rows.
 */
@Entity
@Table(
        name = "vehicles",
        indexes = {
                @Index(name = "idx_vehicles_updated", columnList = "updated_at"),
                @Index(name = "idx_vehicles_name", columnList = "name")
        }
)
public class Vehicle {

    @Id
    @Convert(converter = UuidToBytesConverter.class)
    @JdbcTypeCode(SqlTypes.BINARY)
    @Column(name = "id", nullable = false, columnDefinition = "binary(16)")
    private UUID id;

    @Column(name = "name", nullable = false, length = 80)
    private String name;

    @Column(name = "manufacturer", nullable = false, length = 60)
    private String manufacturer;

    @Column(name = "model", nullable = false, length = 60)
    private String model;

    @Enumerated(EnumType.STRING)
    @Column(name = "drivetrain", nullable = false, length = 8)
    private Drivetrain drivetrain;

    @Column(name = "mass_kg", nullable = false, precision = 8, scale = 2)
    private BigDecimal massKg;

    @Embedded
    private EngineSpec engine = new EngineSpec();

    @Embedded
    private TransmissionSpec transmission = new TransmissionSpec();

    @Embedded
    private WheelSpec wheels = new WheelSpec();

    @Embedded
    private AeroSpec aero = new AeroSpec();

    @Embedded
    private TireSpec tires = new TireSpec();

    @Embedded
    private FuelSpec fuel = new FuelSpec();

    @Embedded
    private DynamicsSpec dynamics = new DynamicsSpec();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
            name = "vehicle_gear_ratios",
            joinColumns = @JoinColumn(name = "vehicle_id", nullable = false)
    )
    @OrderColumn(name = "position", columnDefinition = "tinyint")
    @ListIndexBase(1)
    @Column(name = "ratio", nullable = false, precision = 6, scale = 3)
    @Fetch(FetchMode.SUBSELECT)
    private List<BigDecimal> gearRatios = new ArrayList<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
            name = "vehicle_torque_points",
            joinColumns = @JoinColumn(name = "vehicle_id", nullable = false)
    )
    @OrderColumn(name = "position", columnDefinition = "smallint")
    @ListIndexBase(1)
    @Fetch(FetchMode.SUBSELECT)
    private List<TorquePointValue> torquePoints = new ArrayList<>();

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "created_at", nullable = false, columnDefinition = "datetime(6)")
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false, columnDefinition = "datetime(6)")
    private Instant updatedAt;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getManufacturer() {
        return manufacturer;
    }

    public void setManufacturer(String manufacturer) {
        this.manufacturer = manufacturer;
    }

    public String getModel() {
        return model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public Drivetrain getDrivetrain() {
        return drivetrain;
    }

    public void setDrivetrain(Drivetrain drivetrain) {
        this.drivetrain = drivetrain;
    }

    public BigDecimal getMassKg() {
        return massKg;
    }

    public void setMassKg(BigDecimal massKg) {
        this.massKg = massKg;
    }

    public EngineSpec getEngine() {
        return engine;
    }

    public void setEngine(EngineSpec engine) {
        this.engine = engine;
    }

    public TransmissionSpec getTransmission() {
        return transmission;
    }

    public void setTransmission(TransmissionSpec transmission) {
        this.transmission = transmission;
    }

    public WheelSpec getWheels() {
        return wheels;
    }

    public void setWheels(WheelSpec wheels) {
        this.wheels = wheels;
    }

    public AeroSpec getAero() {
        return aero;
    }

    public void setAero(AeroSpec aero) {
        this.aero = aero;
    }

    public TireSpec getTires() {
        return tires;
    }

    public void setTires(TireSpec tires) {
        this.tires = tires;
    }

    public FuelSpec getFuel() {
        return fuel;
    }

    public void setFuel(FuelSpec fuel) {
        this.fuel = fuel;
    }

    public DynamicsSpec getDynamics() {
        return dynamics;
    }

    public void setDynamics(DynamicsSpec dynamics) {
        this.dynamics = dynamics;
    }

    public List<BigDecimal> getGearRatios() {
        return gearRatios;
    }

    public void setGearRatios(List<BigDecimal> gearRatios) {
        this.gearRatios = gearRatios == null ? new ArrayList<>() : new ArrayList<>(gearRatios);
    }

    public List<TorquePointValue> getTorquePoints() {
        return torquePoints;
    }

    public void setTorquePoints(List<TorquePointValue> torquePoints) {
        this.torquePoints = torquePoints == null ? new ArrayList<>() : new ArrayList<>(torquePoints);
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Vehicle vehicle) || id == null) {
            return false;
        }
        return id.equals(vehicle.id);
    }

    @Override
    public int hashCode() {
        return id == null ? System.identityHashCode(this) : id.hashCode();
    }
}
