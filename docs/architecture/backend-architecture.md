# Backend Architecture

**Stack:** Java 21 LTS bytecode, Spring Boot 4.2.0, Spring MVC, Spring Data JPA, Bean Validation, Flyway, MySQL 8.0+.
**Build:** Maven with a committed wrapper (`mvnw`, `mvnw.cmd`); Maven is not installed on the current machine.
**Scope:** Phase 04 implementation. This document records the delivered contract; presets and meta endpoints remain deferred.

---

## 1. Purpose and boundary

The backend is a **persistence and identity-ready API**, not a second simulation engine.

It owns:
- durable vehicle configurations,
- saved simulation snapshots (vehicle snapshot, engine envelope, versions, hash),
- validation at the trust boundary,
- schema migrations and referential integrity.

Read-only engineering presets and the `/meta` discovery endpoint are designed but not part of the Phase 04 slice; the engine's reference presets remain the canonical source for now.

It does not own, in v1:
- interactive physics calculation,
- chart shaping,
- unit conversion for display,
- user accounts or sharing.

This boundary is intentional. See [ADR-005](../decisions/architecture-decisions.md#adr-005--backend-persists-it-does-not-recompute) and [ADR-001](../decisions/architecture-decisions.md#adr-001--typescript-owns-interactive-simulation).

## 2. Architectural style

Package-by-feature, layered inside each feature:

```mermaid
flowchart LR
  HTTP[REST Controller] --> DTO[Request / Response DTOs]
  DTO --> VAL[Bean Validation]
  VAL --> SVC[Application Service]
  SVC --> DOM[Domain Model + Invariants]
  SVC --> REPO[Spring Data Repository]
  REPO --> DB[(MySQL)]
  SVC --> MAP[Manual Mapper]
  MAP --> DTO
  EX[Global Exception Handler] -. ProblemDetail .- HTTP
```

- Controllers are thin: bind, validate, delegate, map status codes.
- Services define transactions and cross-field rules.
- Entities enforce invariants that must always hold.
- DTOs isolate the API from persistence and prevent mass assignment.
- No calculation logic in any backend layer.

## 3. Package layout

```
backend/
├── mvnw
├── mvnw.cmd
├── pom.xml
├── compose.yml                 # local MySQL 8 service
├── .env.example
└── src/main/
    ├── java/com/mottrix/
    │   ├── MottrixApplication.java
    │   ├── config/WebConfig.java            # CORS allowlist
    │   ├── common/
    │   │   ├── ApiPaths.java
    │   │   ├── CorrelationIdFilter.java
    │   │   ├── Hashes.java                  # SHA-256 input identity
    │   │   ├── JsonPayloads.java            # JSON column boundary
    │   │   ├── PageRequests.java            # pagination/sort allowlist
    │   │   ├── PageResponse.java
    │   │   ├── RequestSizeFilter.java
    │   │   ├── UuidToBytesConverter.java
    │   │   ├── UuidV7.java
    │   │   └── error/                       # ApiException, ErrorCode, FieldViolation, handler
    │   ├── vehicle/
    │   │   ├── api/VehicleController.java
    │   │   ├── api/dto/...                  # VehicleRequest, VehicleResponse, summary, clone
    │   │   ├── domain/                      # Vehicle + embedded specs + enums
    │   │   ├── repository/VehicleRepository.java
    │   │   └── service/                     # VehicleService, VehicleMapper, VehicleValidator
    │   └── simulation/
    │       ├── api/SimulationRunController.java
    │       ├── api/dto/...                  # snapshot request, response, summary
    │       ├── domain/SimulationRun.java
    │       ├── repository/SimulationRunRepository.java
    │       └── service/                     # service, mapper, envelope validator
    └── resources/
        ├── application.yml
        ├── application-local.yml
        ├── application-prod.yml
        └── db/migration/
            ├── V1__create_vehicles.sql
            └── V2__create_simulation_runs.sql
```

## 4. API conventions

| Concern | Convention |
|---|---|
| Base path | `/api/v1` |
| Media type | `application/json`; errors `application/problem+json` |
| Field naming | `camelCase` |
| Units | **SI only** (kg, m, s, N, N·m, W, rad/s, K, m², L). No display units over the wire. |
| IDs | UUIDv7 as canonical string; stored `BINARY(16)` |
| Timestamps | UTC ISO-8601 (`2026-12-12T14:32:00Z`) |
| Pagination | `page` (0-based), `size` (default 20, max 100), `sort=field,dir` |
| Concurrency | `version` integer on mutable resources; mismatched update → `409 Conflict` |
| Idempotency | `POST` creates a new resource; duplicate protection via client-supplied optional idempotency key only if retries become a real need |
| Validation | Bean Validation for shape/range; service for cross-field/domain rules |
| Errors | RFC 9457 Problem Details with stable `code` and field violations |
| Auth | None in v1. Owner scoping is reserved; deployment must not expose writes publicly without access control. |
| Rate limiting | At reverse proxy when deployed; app-level only if abuse is observed |
| API docs | OpenAPI generation deferred; springdoc only if compatible with Boot 4.2. This document is the contract until then. |

### 4.1 Endpoint table

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | `/api/v1/vehicles` | List vehicle summaries (`q`, `page`, `size`, `sort`, `direction`) | 200 |
| POST | `/api/v1/vehicles` | Create vehicle | 201 + `Location` |
| GET | `/api/v1/vehicles/{id}` | Full vehicle | 200 |
| PUT | `/api/v1/vehicles/{id}` | Replace vehicle (with `version`) | 200 |
| DELETE | `/api/v1/vehicles/{id}` | Delete vehicle and its snapshots | 204 |
| POST | `/api/v1/vehicles/{id}/clone` | Clone vehicle with new id/timestamps | 201 + `Location` |
| GET | `/api/v1/vehicles/{id}/simulations` | List saved snapshots for a vehicle (`type`, paging) | 200 |
| GET | `/api/v1/simulations` | List all snapshots (`vehicleId`, `type`, paging) | 200 |
| POST | `/api/v1/simulations` | Persist an immutable snapshot | 201 + `Location` |
| GET | `/api/v1/simulations/{id}` | Full snapshot | 200 |
| DELETE | `/api/v1/simulations/{id}` | Delete snapshot | 204 |

Presets and `/api/v1/meta` are designed but deferred; see [Roadmap](../planning/roadmap.md). `/actuator/health` is enabled by the default Spring Boot setup.

### 4.2 Create vehicle request

```json
{
  "name": "Reference Sports Coupe",
  "manufacturer": "Mottrix",
  "model": "Reference",
  "massKg": 1480,
  "drivetrain": "RWD",
  "engine": {
    "idleRpm": 850,
    "redlineRpm": 7000,
    "peakTorqueNm": 450,
    "peakTorqueRpm": 4500,
    "peakPowerKw": 280,
    "peakPowerRpm": 6500
  },
  "transmission": {
    "gearRatios": [3.82, 2.36, 1.69, 1.31, 1.00, 0.79],
    "finalDrive": 3.46,
    "efficiency": 0.92,
    "shiftTimeMs": 250
  },
  "wheels": {
    "rollingRadiusM": 0.33,
    "wheelInertiaKgm2": 3.6
  },
  "aero": {
    "dragCoefficient": 0.32,
    "frontalAreaM2": 2.15,
    "airDensityKgM3": 1.225
  },
  "tires": {
    "rollingResistanceCoefficient": 0.010,
    "longitudinalMu": 0.90
  },
  "fuel": {
    "type": "petrol",
    "densityKgPerL": 0.745,
    "tankCapacityL": 60,
    "bsfcMinGPerKwh": 300,
    "idleFuelLph": 0.7,
    "co2KgPerL": 2.31
  },
  "dynamics": {
    "wheelbaseM": 2.70,
    "cgHeightM": 0.52,
    "driveAxleShare": 0.50,
    "engineInertiaKgm2": 0.22,
    "launchRpm": 3500,
    "clutchCapacityNm": 585
  }
}
```

**Rules visible in this example:**
- Field names and units match the engine `VehicleConfig` exactly; no display units, no formatted strings.
- `torqueCurve` is optional. Omitted (or empty) means “derive from nameplate data”; when present, points are ordered and cover the idle–redline range.
- `gearRatios` is the ordered list; there is no separate gear count. Valid range 1–10.
- `clutchCapacityNm` default is 1.3 × peak torque unless the user overrides.
- `driveAxleShare` is the static share of normal load on the driven axle (RWD 0.5, FWD 0.6, AWD 1.0 by convention).
- `wheelInertiaKgm2` is the rotating wheel/brake/axle inertia per wheel, not engine inertia.
- `fuel.type` uses the engine's lower-case union: `petrol`, `diesel`, `e10`, `e85`, `custom`.
- `version` is absent on create; it is required on `PUT` and must match the stored value.

### 4.3 Vehicle response

```json
{
  "id": "019b3f2a-7c4e-7c3a-9f10-8c2f7a1d4b55",
  "name": "Reference Sports Coupe",
  "manufacturer": "Mottrix",
  "model": "Reference",
  "massKg": 1480,
  "drivetrain": "RWD",
  "engine": { "...": "..." },
  "transmission": { "...": "..." },
  "wheels": { "...": "..." },
  "aero": { "...": "..." },
  "tires": { "...": "..." },
  "fuel": { "...": "..." },
  "dynamics": { "...": "..." },
  "version": 3,
  "createdAt": "2026-12-12T14:30:00Z",
  "updatedAt": "2026-12-12T14:32:00Z"
}
```

List responses use a `VehicleSummary` projection: `id`, `name`, `manufacturer`, `model`, `drivetrain`, `massKg`, `peakPowerKw`, `peakTorqueNm`, `version`, `createdAt`, `updatedAt`. Peak power/torque are denormalized from the engine spec so a list page stays a single query plus count.

### 4.4 Simulation snapshot request

```json
{
  "vehicleId": "019b3f2a-7c4e-7c3a-9f10-8c2f7a1d4b55",
  "vehicleSnapshot": { "...": "exact VehicleConfig used for the run" },
  "envelope": { "...": "the engine EngineResult<unknown>, verbatim" },
  "schemaVersion": 1
}
```

The `envelope` is the engine result as defined by ADR-007: `ok`, `meta` (`simulationId`, `model`, `engineVersion`, `modelVersion`, `inputs`, `assumptions`, `diagnostics`, `warnings`, `units`) plus `result` on success or top-level `diagnostics` on failure. The server never recomputes it.

Server-side validation:
- `vehicleId` refers to an existing vehicle.
- `vehicleSnapshot` is a structurally valid `VehicleConfig` and matches the engine's field names.
- `envelope.meta.simulationId` is present and unique across snapshots; duplicates → `409 Conflict`.
- `envelope.meta.model` is a known simulation module.
- `envelope.meta.engineVersion` and `modelVersion` are semantic versions.
- `envelope.meta.inputs` is a JSON object; total payload ≤ **2 MB**.
- `schemaVersion` is supported (1–10).
- The client cannot mark a run as “verified”; verification is a separate, explicit server capability if ever added.

Recorded columns also capture `simulationType`, `engineVersion`, `modelVersion`, `ok`, `vehicleName`, the SHA-256 `inputHash`, and `createdAt`. Structured columns are authoritative; `envelope` is reassembled from them on read.

### 4.5 Problem Details

```json
{
  "type": "https://mottrix.app/errors/validation",
  "title": "Validation failed",
  "status": 400,
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/vehicles",
  "code": "VALIDATION_FAILED",
  "traceId": "4f1c9b7e2a",
  "errors": [
    {
      "field": "engine.redlineRpm",
      "code": "RANGE",
      "message": "Redline must be greater than peak-power RPM (6500)."
    }
  ]
}
```

Stable codes: `VALIDATION_FAILED`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_SCHEMA`, `METHOD_NOT_ALLOWED`, `UNSUPPORTED_MEDIA_TYPE`, `INVALID_CONFIGURATION`, `DATABASE_ERROR`, `INTERNAL_ERROR`. No stack traces, SQL, or entity dumps in responses.

### 4.6 Pagination envelope

```json
{
  "items": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0
}
```

## 5. Domain and validation

- Request DTOs are Java `record`s with Bean Validation annotations (`@NotBlank`, `@Positive`, `@DecimalMin`, `@DecimalMax`, `@Size`, `@Min`).
- Cross-field validation lives in the service (and, where invariant, in the aggregate):
  - idle RPM < peak-torque RPM ≤ redline;
  - peak-power RPM < redline and peak-power torque implied by `P = Tω` ≤ peak torque (tolerance 2%);
  - `gearRatios` has 1–10 entries, all > 0;
  - efficiency 0–1;
  - rolling radius and mass positive;
  - μ and Crr in physical ranges;
  - tank capacity, BSFC, and fuel density positive;
  - wheelbase/CG height/axle share coherent;
  - curve points strictly increasing in RPM, within idle–redline.
- The API rejects values outside **hard** limits returned by `/api/v1/meta`; soft warnings are a client/engine concern and are not persisted as errors.
- Validation messages name the field and the violated rule. No generic “bad request”.
- JPA entities use `@Embeddable` value objects for scalar specs and child entities for ordered gear ratios and torque points.
- No `@Data` on entities; explicit equals/hashCode or identity semantics. No bidirectional JSON serialization.

## 6. Persistence

- **Flyway** owns schema. Hibernate runs with `ddl-auto: validate` in all environments. No auto-DDL in production.
- MySQL InnoDB, `utf8mb4`, UTC timestamps.
- `BINARY(16)` UUID keys generated application-side with UUIDv7 for time-ordered inserts.
- `@Version` optimistic locking on `Vehicle` and `SimulationRun`.
- `spring.jpa.open-in-view=false`; fetch plans explicit (entity graph or projections).
- Child rows cascade from vehicle deletion; saved runs cascade as documented.
- JSON columns hold snapshot inputs/results; scalar configuration uses `DECIMAL` for stable round-tripping.
- Check constraints mirror the most important hard limits at the database level (defence in depth, not the primary UX).
- Flyway migrations are forward-only, reviewed, and never edited after release.

Detailed schema: [Data Model](data-model.md).

## 7. Transactions and services

- One transaction per command at the service boundary.
- Read operations are `@Transactional(readOnly = true)`.
- Duplication copies the aggregate and regenerates IDs/timestamps; it does not share child rows.
- Deleting a vehicle is a single transaction; runs cascade; response is 204.
- No lazy loading in controllers or mappers outside the transaction.
- No business logic in repositories beyond query derivation/projections.
- Optimistic lock failure → 409 with a user-actionable message (“This vehicle was updated elsewhere. Reload and retry.”).

## 8. Security posture (v1)

- No authentication in v1. The deployment is single-user and must sit behind access control if internet-facing.
- CORS allowlist only (`http://localhost:5173` in local; explicit production origin).
- DTOs prevent mass assignment; entities are never bound directly.
- Input length and JSON payload size capped (vehicle JSON 64 kB; snapshot 2 MB).
- Bean Validation plus database constraints; no raw SQL string concatenation.
- Error responses omit internals; correlation ID supports support without exposing data.
- Security headers at the reverse proxy: CSP, HSTS, `X-Content-Type-Options`, frame denial.
- Actuator exposes health/info only; no env, heap, or config endpoints.
- Secrets via environment variables; none committed.

**Extension point for accounts:** add a `users` table, `owner_id` on vehicles, Spring Security (JWT or server session), and repository scoping. The current schema deliberately keeps ownership out to avoid pretending auth exists.

## 9. Observability

- Structured JSON logs in production; human-readable in local.
- `CorrelationIdFilter` accepts/generates `X-Request-Id`, puts it in MDC, returns it, and includes it in Problem Details (`traceId`).
- Log API errors with code and path; do not log full vehicle payloads by default.
- Micrometer metrics: request latency, 4xx/5xx counts, persistence health.
- `/actuator/health` includes DB readiness; liveness excludes external dependencies.
- No third-party telemetry in v1.

## 10. Testing strategy

| Level | Tool | Coverage |
|---|---|---|
| Service unit | JUnit 5 + Mockito | Cross-field validation, duplication, delete semantics, conflict handling |
| Web slice | `@WebMvcTest` + MockMvc | JSON shape, validation, status codes, Problem Details |
| Persistence | `@DataJpaTest` + Testcontainers MySQL | Mappings, constraints, cascade, projections, Flyway |
| Integration | `@SpringBootTest` + Testcontainers | Create → read → update → snapshot → delete |
| Contract | JSON fixtures / OpenAPI check | Response compatibility with frontend adapters |

- Testcontainers is preferred over H2 because MySQL JSON, decimal behaviour, and constraints are part of the contract.
- Docker must be available for integration tests; document as a Phase 04 prerequisite. The Phase 04 slice delivers implementation and compilation only; the test suite is deferred to a dedicated testing phase.
- No test asserts implementation details that the API does not promise.
- Migration tests run Flyway from an empty schema and from the previous released schema.

## 11. Build and configuration

- Maven wrapper committed; `./mvnw verify` is the single CI command.
- Java toolchain: `maven.compiler.release=21` (local JDK 26 can compile it). CI uses Temurin 21.
- Profiles: `local` (MySQL on localhost, verbose logs), `prod` (env-driven datasource, JSON logs, strict CORS).
- `.env.example` documents required variables; no real secrets.
- Docker Compose (delivered in `backend/compose.yml`) for local MySQL 8.0 with a named volume and healthcheck.
- Boot fat jar or OCI image built in Phase 13; no WAR deployment.

## 12. Backend Definition of Done (Phase 04)

- All implemented endpoints compile and are documented here with DTO validation and Problem Details.
- Flyway migrations are written for MySQL 8.0 and applied by the app on startup; clean-schema verification awaits DB credentials.
- `./mvnw -DskipTests package` produces the executable jar. The full `verify` suite is a later testing phase.
- Frontend HTTP adapters implement the same repository ports as the local adapters.
- CORS, payload limits, optimistic locking, and correlation IDs are wired; runtime verification awaits a live database.
- API examples live in this document; an OpenAPI artifact is deferred.
- No physics implementation in the backend unless a separate ADR explicitly introduces a parity-tested port.
