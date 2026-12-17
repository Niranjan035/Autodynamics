-- Immutable client-computed simulation snapshots. The backend stores the
-- engine result envelope verbatim; it does not recompute physics.

CREATE TABLE simulation_runs (
  id                    BINARY(16)   NOT NULL,
  vehicle_id            BINARY(16)   NOT NULL,
  vehicle_name          VARCHAR(80)  NOT NULL,
  engine_simulation_id  VARCHAR(64)  NOT NULL,
  simulation_type       VARCHAR(24)  NOT NULL,
  engine_version        VARCHAR(24)  NOT NULL,
  model_version         VARCHAR(24)  NOT NULL,
  ok                    BOOLEAN      NOT NULL,
  input_hash            CHAR(64)     NOT NULL,
  schema_version        SMALLINT     NOT NULL,
  vehicle_snapshot_json JSON         NOT NULL,
  inputs_json           JSON         NOT NULL,
  result_json           JSON         NULL,
  assumptions_json      JSON         NOT NULL,
  diagnostics_json      JSON         NOT NULL,
  warnings_json         JSON         NOT NULL,
  units_json            JSON         NOT NULL,
  created_at            DATETIME(6)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_runs_engine_simulation (engine_simulation_id),
  KEY idx_runs_vehicle_created (vehicle_id, created_at),
  KEY idx_runs_type_created (simulation_type, created_at),
  KEY idx_runs_created (created_at),
  CONSTRAINT fk_run_vehicle FOREIGN KEY (vehicle_id)
    REFERENCES vehicles (id) ON DELETE CASCADE,
  CONSTRAINT ck_run_type
    CHECK (simulation_type IN ('ENGINE_CURVE', 'GEARBOX', 'ACCELERATION', 'BRAKING', 'FUEL', 'ROAD', 'VEHICLE')),
  CONSTRAINT ck_run_schema_version
    CHECK (schema_version >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
