# Data Model

**Database:** MySQL 8.0+ (verified local server 8.0.46), InnoDB, `utf8mb4`, UTC.
**Migrations:** Flyway, forward-only.
**Scope:** Backend persistence delivered in Phase 04, plus the shape of local persisted data from Phase 03. The local schema mirrors the domain but is independently versioned.

---

## 1. Modelling principles

1. **Vehicle is the aggregate root.** Specs belong to a vehicle; gear ratios and torque points are ordered children.
2. **SI at rest.** Persisted configuration values are canonical SI. Display units never enter the database.
3. **Engine-compatible names.** Column names are a direct mapping of the TypeScript engine's `VehicleConfig`; there is no translation layer between a loaded vehicle and a simulation input.
4. **Immutable snapshots.** A saved simulation captures the exact normalized inputs and outputs it was produced from, even if the vehicle later changes.
5. **No fake verification.** A snapshot records that a client computed it; it does not claim server validation or recomputation.
6. **Explicit schema.** Flyway owns all DDL. Hibernate validates only (`ddl-auto: validate`).
7. **Reproducibility first.** Engine version, model version, simulation id, input hash, schema version, inputs, assumptions, diagnostics, warnings, and units are stored with every run.
8. **No premature multi-tenancy.** Accounts are out of scope for v1; ownership is a designed migration, not a nullable hack.
9. **Hard limits in code, defence in depth in SQL.** The application produces good errors; the database refuses impossible rows.

## 2. Entity relationship diagram

```mermaid
erDiagram
  VEHICLES ||--o{ VEHICLE_GEAR_RATIOS : "has ordered ratios"
  VEHICLES ||--o{ VEHICLE_TORQUE_POINTS : "has optional curve"
  VEHICLES ||--o{ SIMULATION_RUNS : "produces snapshots"

  VEHICLES {
    binary16 id PK
    varchar name
    varchar manufacturer
    varchar model
    decimal mass_kg
    varchar drivetrain
    decimal engine_peak_power_kw
    decimal engine_peak_torque_nm
    int engine_redline_rpm
    decimal final_drive_ratio
    decimal drag_coefficient
    decimal frontal_area_m2
    decimal rolling_resistance_coeff
    decimal longitudinal_mu
    bigint version
    datetime created_at
    datetime updated_at
  }
  VEHICLE_GEAR_RATIOS {
    binary16 vehicle_id PK,FK
    tinyint position PK
    decimal ratio
  }
  VEHICLE_TORQUE_POINTS {
    binary16 vehicle_id PK,FK
    smallint position PK
    int rpm
    decimal torque_nm
  }
  SIMULATION_RUNS {
    binary16 id PK
    binary16 vehicle_id FK
    varchar vehicle_name
    varchar engine_simulation_id UK
    varchar simulation_type
    varchar engine_version
    varchar model_version
    boolean ok
    char input_hash
    smallint schema_version
    json vehicle_snapshot_json
    json inputs_json
    json result_json
    json assumptions_json
    json diagnostics_json
    json warnings_json
    json units_json
    datetime created_at
  }
```

Read-only engineering presets are designed but not part of the Phase 04 schema; see [§13](#13-future-schema-designed-not-built).

## 3. Table: `vehicles`

| Column | Type | Null | Constraint / notes |
|---|---|---|---|
| `id` | `BINARY(16)` | no | PK. UUIDv7 generated app-side; time-ordered. |
| `name` | `VARCHAR(80)` | no | Trimmed, 1–80 chars. |
| `manufacturer` | `VARCHAR(60)` | no | Display metadata from the engine model. |
| `model` | `VARCHAR(60)` | no | Display metadata from the engine model. |
| `mass_kg` | `DECIMAL(8,2)` | no | 50–10,000 kg. |
| `drivetrain` | `VARCHAR(8)` | no | `FWD`, `RWD`, `AWD`. |
| `engine_idle_rpm` | `INT` | no | 400–2,000. |
| `engine_redline_rpm` | `INT` | no | 2,000–20,000; greater than idle. |
| `engine_peak_power_kw` | `DECIMAL(8,2)` | no | 1–2,000. |
| `engine_peak_power_rpm` | `INT` | no | Between idle and redline. |
| `engine_peak_torque_nm` | `DECIMAL(8,2)` | no | 10–3,000. |
| `engine_peak_torque_rpm` | `INT` | no | Between idle and redline. |
| `torque_curve_source` | `VARCHAR(8)` | no | `DERIVED` or `USER`; derived when no child rows exist. |
| `final_drive_ratio` | `DECIMAL(6,3)` | no | 0.5–8.0. |
| `transmission_efficiency` | `DECIMAL(5,4)` | no | 0.3–1.0. |
| `shift_time_ms` | `INT` | no | 0–2,000. |
| `wheel_rolling_radius_m` | `DECIMAL(6,4)` | no | 0.15–0.65. |
| `wheel_inertia_kgm2` | `DECIMAL(7,4)` | no | 0–20; per-wheel rotating inertia. |
| `drag_coefficient` | `DECIMAL(5,3)` | no | 0.05–2.0. |
| `frontal_area_m2` | `DECIMAL(6,3)` | no | 0.3–10.0. |
| `air_density_kgm3` | `DECIMAL(6,4)` | no | 0.5–1.6. |
| `rolling_resistance_coeff` | `DECIMAL(6,5)` | no | 0.002–0.1. |
| `longitudinal_mu` | `DECIMAL(5,3)` | no | 0.05–1.5. |
| `fuel_type` | `VARCHAR(16)` | no | Engine union: `petrol`, `diesel`, `e10`, `e85`, `custom`. |
| `fuel_density_kg_l` | `DECIMAL(6,4)` | no | 0.65–0.90. |
| `fuel_tank_l` | `DECIMAL(6,2)` | no | 5–200. |
| `bsfc_min_g_kwh` | `DECIMAL(7,2)` | no | 150–600. |
| `idle_fuel_lph` | `DECIMAL(5,3)` | no | 0–5. |
| `co2_kg_per_l` | `DECIMAL(6,4)` | no | 0–5. |
| `wheelbase_m` | `DECIMAL(5,3)` | no | 1.5–5.0. |
| `cg_height_m` | `DECIMAL(5,3)` | no | 0.2–1.2. |
| `drive_axle_share` | `DECIMAL(4,3)` | no | > 0, ≤ 1. Static normal-load share. |
| `engine_inertia_kgm2` | `DECIMAL(6,4)` | no | 0–2.0. |
| `launch_rpm` | `INT` | no | Between idle and redline. |
| `clutch_capacity_nm` | `DECIMAL(8,2)` | no | 10–5,000. |
| `version` | `BIGINT` | no | JPA optimistic lock, starts at 0. |
| `created_at` | `DATETIME(6)` | no | UTC. |
| `updated_at` | `DATETIME(6)` | no | UTC. |

Indexes: `idx_vehicles_updated (updated_at)`, `idx_vehicles_name (name)`.

**Why embedded scalar specs instead of six tables:** engine, transmission, wheels, aero, tires, fuel, and dynamics are 1:1 with a vehicle, always loaded together, and never queried independently. `@Embedded` value objects map them to prefixed columns and keep the aggregate atomic. Only genuinely ordered collections (gear ratios, torque points) become child tables.

## 4. Table: `vehicle_gear_ratios`

| Column | Type | Notes |
|---|---|---|
| `vehicle_id` | `BINARY(16)` | PK part, FK → `vehicles.id` `ON DELETE CASCADE`. |
| `position` | `TINYINT` | PK part, 1-based gear index (Hibernate `@OrderColumn`, 1-based). |
| `ratio` | `DECIMAL(6,3)` | 0.2–8.0. Convention: descending; non-monotonic is a warning, not a DB error. |

Primary key `(vehicle_id, position)`. The ordered list is the gear set; there is no separate gear-count column. Constraint `ck_gear_ratio` enforces the range.

## 5. Table: `vehicle_torque_points`

| Column | Type | Notes |
|---|---|---|
| `vehicle_id` | `BINARY(16)` | PK part, FK cascade. |
| `position` | `SMALLINT` | PK part, 1-based. |
| `rpm` | `INT` | 0–25,000; unique per vehicle. |
| `torque_nm` | `DECIMAL(8,2)` | 0–5,000. |

Primary key `(vehicle_id, position)`; `UNIQUE (vehicle_id, rpm)`. Zero rows means “derive curve from nameplate”; the service then records `torque_curve_source = DERIVED`. When rows exist, the service requires ordered, non-duplicate points and marks the source `USER`.

## 6. Table: `simulation_runs`

| Column | Type | Notes |
|---|---|---|
| `id` | `BINARY(16)` | PK, UUIDv7. |
| `vehicle_id` | `BINARY(16)` | FK cascade; indexed with `created_at`. |
| `vehicle_name` | `VARCHAR(80)` | Name captured at save time, so the snapshot is self-describing. |
| `engine_simulation_id` | `VARCHAR(64)` | Caller-supplied id from the engine `meta`; unique across snapshots. |
| `simulation_type` | `VARCHAR(24)` | `ENGINE_CURVE`, `GEARBOX`, `ACCELERATION`, `BRAKING`, `FUEL`, `ROAD`, or `VEHICLE`. The DB check permits `VEHICLE` for enum parity, but the snapshot API rejects it: vehicle normalization is not a simulation. |
| `engine_version` | `VARCHAR(24)` | Semver validated. |
| `model_version` | `VARCHAR(24)` | Model semver from the envelope. |
| `ok` | `BOOLEAN` | Envelope success flag, stored verbatim. |
| `input_hash` | `CHAR(64)` | Lowercase SHA-256 hex of canonical normalized inputs. |
| `schema_version` | `SMALLINT` | Snapshot envelope version, ≥ 1. |
| `vehicle_snapshot_json` | `JSON` | Exact `VehicleConfig` used for the run. |
| `inputs_json` | `JSON` | Normalized SI inputs; authoritative for reproduction. |
| `result_json` | `JSON` | Engine outputs when `ok`; nullable for failed runs. |
| `assumptions_json` | `JSON` | Engine assumptions, verbatim. |
| `diagnostics_json` | `JSON` | Diagnostics, verbatim (non-empty for failed runs). |
| `warnings_json` | `JSON` | Non-fatal warnings, verbatim. |
| `units_json` | `JSON` | Unit map emitted by the engine. |
| `created_at` | `DATETIME(6)` | Server receipt time; UTC. |

Indexes:
- `uk_runs_engine_simulation (engine_simulation_id)` — idempotency / duplicate rejection.
- `idx_runs_vehicle_created (vehicle_id, created_at)` — per-vehicle history.
- `idx_runs_type_created (simulation_type, created_at)` — type filtering.
- `idx_runs_created (created_at)` — global recent-activity list.

App-level limits: serialized snapshot + envelope ≤ **2 MB**; reject larger with `PAYLOAD_TOO_LARGE`. No silent truncation. Series may be downsampled before saving (documented in the snapshot), but summary values are full precision.

**Snapshot integrity:** the hash proves input identity, not authorship or correctness. v1 has no auth and no server verification; the UI must label saved runs as client-computed snapshots. Structured columns are authoritative; the API reassembles the engine `envelope` from them on read.

## 7. DDL sketch

The executable DDL lives in Flyway; this is a readable summary.

```sql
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
  CONSTRAINT ck_vehicle_mass       CHECK (mass_kg >= 50 AND mass_kg <= 10000),
  CONSTRAINT ck_vehicle_drivetrain CHECK (drivetrain IN ('FWD','RWD','AWD')),
  CONSTRAINT ck_vehicle_rpm_range  CHECK (engine_redline_rpm > engine_idle_rpm
                                           AND engine_peak_torque_rpm > engine_idle_rpm
                                           AND engine_peak_torque_rpm < engine_redline_rpm
                                           AND engine_peak_power_rpm > engine_idle_rpm
                                           AND engine_peak_power_rpm < engine_redline_rpm),
  CONSTRAINT ck_vehicle_fuel_type  CHECK (fuel_type IN ('petrol','diesel','e10','e85','custom'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE vehicle_gear_ratios (
  vehicle_id BINARY(16)   NOT NULL,
  position   TINYINT      NOT NULL,
  ratio      DECIMAL(6,3) NOT NULL,
  PRIMARY KEY (vehicle_id, position),
  CONSTRAINT fk_gear_vehicle FOREIGN KEY (vehicle_id)
    REFERENCES vehicles (id) ON DELETE CASCADE,
  CONSTRAINT ck_gear_ratio CHECK (ratio >= 0.2 AND ratio <= 8)
) ENGINE=InnoDB;

CREATE TABLE vehicle_torque_points (
  vehicle_id BINARY(16)   NOT NULL,
  position   SMALLINT     NOT NULL,
  rpm        INT          NOT NULL,
  torque_nm  DECIMAL(8,2) NOT NULL,
  PRIMARY KEY (vehicle_id, position),
  UNIQUE KEY uk_torque_vehicle_rpm (vehicle_id, rpm),
  CONSTRAINT fk_torque_vehicle FOREIGN KEY (vehicle_id)
    REFERENCES vehicles (id) ON DELETE CASCADE
) ENGINE=InnoDB;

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
    REFERENCES vehicles (id) ON DELETE CASCADE
) ENGINE=InnoDB;
```

Notes:
- MySQL 8.0.16+ enforces `CHECK` constraints. Local 8.0.46 is compatible.
- All `DATETIME(6)` values are UTC; the application sets them explicitly. No `ON UPDATE CURRENT_TIMESTAMP`, to keep behaviour portable and testable.
- IDs are rendered as UUID strings in the API. `BINARY(16)` is the deliberate storage choice for index locality.

## 8. Constraints not enforceable cleanly in SQL

These remain service/engine responsibilities, mirrored by a later test phase:

- Peak-power implied torque `P/(ω)` ≤ peak torque × 1.02.
- Torque curve sorted, within idle–redline, includes endpoints when user-supplied.
- Post-shift RPM above idle.
- Peak torque RPM ≤ peak power RPM (warning if not, error if physically inconsistent).
- `wheelbase`/`CG height`/`drive share` jointly plausible.
- Snapshot JSON size, schema-version support, and envelope/vehicle consistency.
- Gear ratio monotonicity (warning, not an error).

## 9. Migrations and seeding

| Migration | Contents |
|---|---|
| `V1__create_vehicles.sql` | `vehicles`, `vehicle_gear_ratios`, `vehicle_torque_points`, checks, indexes |
| `V2__create_simulation_runs.sql` | `simulation_runs`, uniqueness, indexes, cascade FK |
| `V3+` | Feature migrations, never edits to released files |

Rules:
- Migrations run at application start in local; in production, a dedicated release step runs them before the new app version.
- Seed data, when introduced, is versioned and explicit; no runtime “magic” seeding. The engine's reference presets are the canonical source until a preset table exists.
- A failed migration aborts startup; the app never runs against a partially migrated schema.

## 10. Local persistence (Phase 03) versus backend (Phase 04)

The browser stores a **versioned document**, not relational tables:

```ts
interface WorkspaceDocument {
  schemaVersion?: number;
  savedAt?: string;
  vehicles?: VehicleRecord[];   // gear ratios + curve points inline
  runs?: SimulationRun[];       // snapshot shape mirrors the server
  preferences?: unknown;        // UI preferences
  activeVehicleId?: string | null;
}
```

Rules:
- The local schema version is independent of the API schema version.
- Writes are atomic (single key); corrupt documents are surfaced, never overwritten silently.
- The same domain validators run after reading local data.
- Local snapshot hashes use a deterministic non-cryptographic fingerprint so the record shape matches the server; the server always uses SHA-256.
- `VITE_DATA_SOURCE=api` switches vehicles and simulations to the HTTP adapters; preferences and the active-vehicle pointer remain local-first. Local data is not synchronised automatically in this slice.
- Local runs can be capped per vehicle with a visible count and explicit pruning; the backend is not capped beyond storage policy and pagination.

## 11. Data lifecycle

| Event | Behaviour |
|---|---|
| Vehicle deleted | Child ratios/points and simulation runs cascade. UI confirms and states the consequence. |
| Vehicle cloned | New id, new child rows, copied scalar fields; runs are **not** copied. |
| Run saved | Immutable snapshot; edits to the vehicle do not change it. |
| Run deleted | Hard delete. Snapshot contents are never edited after creation. |
| Preset introduced | New Flyway migration; existing vehicles are unaffected. |
| Schema/model upgrade | Old snapshots remain readable; recompute is explicit and creates a new snapshot. |

No soft-delete flags in v1. They add query complexity without a user-facing recovery requirement; export covers portability.

## 12. Future schema (designed, not built)

- `presets (slug, name, category, description, vehicle_json, active, sort_order, timestamps)` — read-only reference baselines seeded by Flyway, no FK to vehicles. Presets are copied into a new vehicle, never shared.
- `users (id, email, display_name, created_at)`.
- `vehicles.owner_id` FK, indexed; all queries scoped by owner.
- `vehicle_shares (vehicle_id, token_hash, expires_at, permission)`.
- `run_comparisons (id, owner_id, name, run_ids_json)`.
- `preset_versions` if presets need historical reproducibility.
- EV/hybrid tables only when the model exists; do not pre-create speculative columns.

## 13. Backup and portability

- Managed MySQL automated backups + point-in-time recovery in production.
- User-facing JSON export per vehicle and per run, plus a full-workspace export in a later phase.
- Import validates schema before writing and always creates new IDs.
- Snapshot JSON is self-describing: engine version, model version, schema version, inputs, outputs, assumptions, diagnostics, warnings, units.
