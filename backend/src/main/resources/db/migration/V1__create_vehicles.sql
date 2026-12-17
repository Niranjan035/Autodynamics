-- Vehicle aggregate and its ordered child collections.
-- Field names mirror the TypeScript engine's VehicleConfig contract.

CREATE TABLE vehicles (
  id                        BINARY(16)    NOT NULL,
  name                      VARCHAR(80)   NOT NULL,
  manufacturer              VARCHAR(60)   NOT NULL,
  model                     VARCHAR(60)   NOT NULL,
  drivetrain                VARCHAR(8)    NOT NULL,
  mass_kg                   DECIMAL(8,2)  NOT NULL,
  engine_idle_rpm           INT           NOT NULL,
  engine_redline_rpm        INT           NOT NULL,
  engine_peak_power_kw      DECIMAL(8,2)  NOT NULL,
  engine_peak_power_rpm     INT           NOT NULL,
  engine_peak_torque_nm     DECIMAL(8,2)  NOT NULL,
  engine_peak_torque_rpm    INT           NOT NULL,
  torque_curve_source       VARCHAR(8)    NOT NULL DEFAULT 'DERIVED',
  final_drive_ratio         DECIMAL(6,3)  NOT NULL,
  transmission_efficiency   DECIMAL(5,4)  NOT NULL,
  shift_time_ms             INT           NOT NULL,
  wheel_rolling_radius_m    DECIMAL(6,4)  NOT NULL,
  wheel_inertia_kgm2        DECIMAL(7,4)  NOT NULL,
  drag_coefficient          DECIMAL(5,3)  NOT NULL,
  frontal_area_m2           DECIMAL(6,3)  NOT NULL,
  air_density_kgm3          DECIMAL(6,4)  NOT NULL,
  rolling_resistance_coeff  DECIMAL(6,5)  NOT NULL,
  longitudinal_mu           DECIMAL(5,3)  NOT NULL,
  fuel_type                 VARCHAR(16)   NOT NULL,
  fuel_density_kg_l         DECIMAL(6,4)  NOT NULL,
  fuel_tank_l               DECIMAL(6,2)  NOT NULL,
  bsfc_min_g_kwh            DECIMAL(7,2)  NOT NULL,
  idle_fuel_lph             DECIMAL(5,3)  NOT NULL,
  co2_kg_per_l              DECIMAL(6,4)  NOT NULL,
  wheelbase_m               DECIMAL(5,3)  NOT NULL,
  cg_height_m               DECIMAL(5,3)  NOT NULL,
  drive_axle_share          DECIMAL(4,3)  NOT NULL,
  engine_inertia_kgm2       DECIMAL(6,4)  NOT NULL,
  launch_rpm                INT           NOT NULL,
  clutch_capacity_nm        DECIMAL(8,2)  NOT NULL,
  version                   BIGINT        NOT NULL DEFAULT 0,
  created_at                DATETIME(6)   NOT NULL,
  updated_at                DATETIME(6)   NOT NULL,
  PRIMARY KEY (id),
  KEY idx_vehicles_updated (updated_at),
  KEY idx_vehicles_name (name),
  CONSTRAINT ck_vehicle_mass
    CHECK (mass_kg >= 50 AND mass_kg <= 10000),
  CONSTRAINT ck_vehicle_drivetrain
    CHECK (drivetrain IN ('FWD', 'RWD', 'AWD')),
  CONSTRAINT ck_vehicle_rpm_range
    CHECK (engine_redline_rpm > engine_idle_rpm
       AND engine_peak_torque_rpm > engine_idle_rpm
       AND engine_peak_torque_rpm < engine_redline_rpm
       AND engine_peak_power_rpm > engine_idle_rpm
       AND engine_peak_power_rpm < engine_redline_rpm),
  CONSTRAINT ck_vehicle_power
    CHECK (engine_peak_power_kw >= 1 AND engine_peak_power_kw <= 2000),
  CONSTRAINT ck_vehicle_torque
    CHECK (engine_peak_torque_nm >= 10 AND engine_peak_torque_nm <= 3000),
  CONSTRAINT ck_vehicle_curve_source
    CHECK (torque_curve_source IN ('DERIVED', 'USER')),
  CONSTRAINT ck_vehicle_final_drive
    CHECK (final_drive_ratio >= 0.5 AND final_drive_ratio <= 8),
  CONSTRAINT ck_vehicle_efficiency
    CHECK (transmission_efficiency >= 0.3 AND transmission_efficiency <= 1),
  CONSTRAINT ck_vehicle_shift_time
    CHECK (shift_time_ms >= 0 AND shift_time_ms <= 2000),
  CONSTRAINT ck_vehicle_rolling_radius
    CHECK (wheel_rolling_radius_m >= 0.15 AND wheel_rolling_radius_m <= 0.65),
  CONSTRAINT ck_vehicle_wheel_inertia
    CHECK (wheel_inertia_kgm2 >= 0 AND wheel_inertia_kgm2 <= 20),
  CONSTRAINT ck_vehicle_drag
    CHECK (drag_coefficient >= 0.05 AND drag_coefficient <= 2),
  CONSTRAINT ck_vehicle_area
    CHECK (frontal_area_m2 >= 0.3 AND frontal_area_m2 <= 10),
  CONSTRAINT ck_vehicle_air_density
    CHECK (air_density_kgm3 >= 0.5 AND air_density_kgm3 <= 1.6),
  CONSTRAINT ck_vehicle_crr
    CHECK (rolling_resistance_coeff >= 0.002 AND rolling_resistance_coeff <= 0.1),
  CONSTRAINT ck_vehicle_mu
    CHECK (longitudinal_mu >= 0.05 AND longitudinal_mu <= 1.5),
  CONSTRAINT ck_vehicle_fuel_type
    CHECK (fuel_type IN ('petrol', 'diesel', 'e10', 'e85', 'custom')),
  CONSTRAINT ck_vehicle_fuel_density
    CHECK (fuel_density_kg_l >= 0.65 AND fuel_density_kg_l <= 0.9),
  CONSTRAINT ck_vehicle_tank
    CHECK (fuel_tank_l >= 5 AND fuel_tank_l <= 200),
  CONSTRAINT ck_vehicle_bsfc
    CHECK (bsfc_min_g_kwh >= 150 AND bsfc_min_g_kwh <= 600),
  CONSTRAINT ck_vehicle_idle_fuel
    CHECK (idle_fuel_lph >= 0 AND idle_fuel_lph <= 5),
  CONSTRAINT ck_vehicle_co2
    CHECK (co2_kg_per_l >= 0 AND co2_kg_per_l <= 5),
  CONSTRAINT ck_vehicle_wheelbase
    CHECK (wheelbase_m >= 1.5 AND wheelbase_m <= 5),
  CONSTRAINT ck_vehicle_cg_height
    CHECK (cg_height_m >= 0.2 AND cg_height_m <= 1.2),
  CONSTRAINT ck_vehicle_drive_share
    CHECK (drive_axle_share > 0 AND drive_axle_share <= 1),
  CONSTRAINT ck_vehicle_engine_inertia
    CHECK (engine_inertia_kgm2 >= 0 AND engine_inertia_kgm2 <= 2),
  CONSTRAINT ck_vehicle_launch_rpm
    CHECK (launch_rpm >= engine_idle_rpm AND launch_rpm < engine_redline_rpm),
  CONSTRAINT ck_vehicle_clutch
    CHECK (clutch_capacity_nm >= 10 AND clutch_capacity_nm <= 5000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE vehicle_gear_ratios (
  vehicle_id BINARY(16)   NOT NULL,
  position   TINYINT      NOT NULL,
  ratio      DECIMAL(6,3) NOT NULL,
  PRIMARY KEY (vehicle_id, position),
  CONSTRAINT fk_gear_vehicle FOREIGN KEY (vehicle_id)
    REFERENCES vehicles (id) ON DELETE CASCADE,
  CONSTRAINT ck_gear_ratio
    CHECK (ratio >= 0.2 AND ratio <= 8)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE vehicle_torque_points (
  vehicle_id BINARY(16)   NOT NULL,
  position   SMALLINT     NOT NULL,
  rpm        INT          NOT NULL,
  torque_nm  DECIMAL(8,2) NOT NULL,
  PRIMARY KEY (vehicle_id, position),
  UNIQUE KEY uk_torque_vehicle_rpm (vehicle_id, rpm),
  CONSTRAINT fk_torque_vehicle FOREIGN KEY (vehicle_id)
    REFERENCES vehicles (id) ON DELETE CASCADE,
  CONSTRAINT ck_torque_rpm
    CHECK (rpm >= 0 AND rpm <= 25000),
  CONSTRAINT ck_torque_value
    CHECK (torque_nm >= 0 AND torque_nm <= 5000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
