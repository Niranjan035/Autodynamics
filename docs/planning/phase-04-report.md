# Phase 04 Completion Report

**Phase:** 04 — Backend API, MySQL persistence, and frontend HTTP adapters
**Date:** 2026-12-13
**Status:** Implemented and compiled; runtime database verification pending credentials
**Scope source:** User instruction for Phase 04 plus the sequencing reconciliation in [Roadmap §1.1](roadmap.md#11-documented-sequencing-deviations)

---

## 1. Outcome

Phase 04 delivered the durable persistence layer for MOTTRIX without moving any physics into Java:

- a Spring Boot 4.2 REST API targeting Java 21 bytecode, built with a committed Maven Wrapper;
- a Flyway-managed MySQL 8 schema for vehicles, ordered gear ratios, torque points, and immutable simulation snapshots;
- vehicle create/read/list/update/delete/clone endpoints and snapshot save/get/list/delete endpoints with pagination, filtering, and sorting;
- centralized validation and RFC 9457 Problem Details with stable error codes and no internal leakage;
- frontend repository ports extended for paged access, plus local and HTTP adapters selected by `VITE_DATA_SOURCE`.

The TypeScript engine remains the only physics implementation. The backend stores the engine's result envelope and the exact vehicle snapshot verbatim; it does not recompute, reshape, or “verify” engineering values.

## 2. Verification performed

From `frontend/` (Node 22.14.0 / npm 10.9.2):

| Command | Result |
|---|---|
| `npm run typecheck` | **Pass** — app and tooling configs, strict TypeScript |
| `npm run lint` | **Pass** — ESLint flat config |
| `npm run build` | **Pass** — `index-C2Agfdp0.js` 392.43 kB / 120.02 kB gzip; CSS 60.86 kB / 10.39 kB gzip |
| `npm run test` | **Not run** — tests are deferred by instruction |

The bundle grew from 349.29 kB to 392.43 kB because the repository bundle now imports both local and HTTP adapters. Gzip remains under the Phase 02 180 kB budget.

From `backend/`:

| Command | Result |
|---|---|
| `.\mvnw.cmd -q -DskipTests compile` | **Pass** |
| `.\mvnw.cmd -q -DskipTests package` | **Pass** — executable jar produced under `target/` |
| Flyway migration against MySQL | **Not run** — local `root` credentials unknown; Docker daemon unavailable |
| `.\mvnw.cmd verify` | **Not run** — no test suite in this implementation-only phase |

## 3. Backend structure

```
backend/
├── pom.xml                     # Spring Boot 4.2, Java 21 release target
├── mvnw / mvnw.cmd             # Maven 3.9.11 wrapper
├── .mvn/wrapper/…
├── .env.example                # DB URL/user/password, port, CORS, profile
├── compose.yml                 # MySQL 8 service with healthcheck and volume
├── .gitignore
└── src/main/
    ├── java/com/mottrix/
    │   ├── MottrixApplication.java
    │   ├── config/WebConfig.java
    │   ├── common/             # ApiPaths, PageResponse, PageRequests, Hashes,
    │   │                       # JsonPayloads, UUIDv7, converter, filters, errors
    │   ├── vehicle/
    │   │   ├── api/            # controller + request/response DTOs
    │   │   ├── domain/         # Vehicle, embedded specs, enums
    │   │   ├── repository/
    │   │   └── service/        # service, mapper, cross-field validator
    │   └── simulation/
    │       ├── api/            # controller + snapshot/summary DTOs
    │       ├── domain/
    │       ├── repository/
    │       └── service/        # service, mapper, envelope validator
    └── resources/
        ├── application.yml
        ├── application-local.yml
        ├── application-prod.yml
        └── db/migration/
            ├── V1__create_vehicles.sql
            └── V2__create_simulation_runs.sql
```

Layering follows the documented contract: controllers translate HTTP to service calls, services own transactions and business rules, repositories own queries, DTOs sit at the boundary, and entities never serialize directly. No business logic lives in controllers.

## 4. API delivered

Base path `/api/v1`; JSON in/out; errors as `application/problem+json`.

| Method | Path | Behaviour |
|---|---|---|
| GET | `/vehicles` | Paged summaries; `q`, `page`, `size`, `sort`, `direction` |
| POST | `/vehicles` | Create; `201` + `Location` |
| GET | `/vehicles/{id}` | Full vehicle or `404` |
| PUT | `/vehicles/{id}` | Replace with `version`; stale version → `409` |
| DELETE | `/vehicles/{id}` | Delete vehicle and snapshots; `204` |
| POST | `/vehicles/{id}/clone` | Copy with new id/timestamps; optional name; `201` |
| GET | `/vehicles/{id}/simulations` | Paged snapshots for a vehicle |
| GET | `/simulations` | Paged snapshots; `vehicleId`, `type`, `sort`, `direction` |
| POST | `/simulations` | Persist an immutable snapshot; `201` + `Location` |
| GET | `/simulations/{id}` | Full snapshot or `404` |
| DELETE | `/simulations/{id}` | Delete snapshot; `204` |

Field names and units match the engine `VehicleConfig` exactly: `manufacturer`, `model`, `transmission.gearRatios`/`finalDrive`/`efficiency`/`shiftTimeMs`, `wheels.wheelInertiaKgm2`, `tires.rollingResistanceCoefficient`, lower-case `fuel.type`, and `fuel.co2KgPerL`. Empty torque curves are omitted, matching engine-optional semantics.

### Snapshot contract

```json
{
  "vehicleId": "uuid",
  "vehicleSnapshot": { "…": "exact VehicleConfig" },
  "envelope": { "…": "engine EngineResult<unknown>, verbatim" },
  "schemaVersion": 1
}
```

The server persists the simulation id, model type, engine/model versions, success flag, SHA-256 input hash, snapshot, inputs, outputs, assumptions, diagnostics, warnings, and units. Snapshots are immutable; only deletion is supported. Duplicate `simulationId` is rejected with `409 Conflict`.

## 5. Persistence

- Flyway owns all DDL; Hibernate runs with `ddl-auto: validate`.
- UUIDs are UUIDv7 generated application-side and stored as `BINARY(16)`.
- `vehicles` stores 1:1 specs as embedded columns and ordered gear ratios/torque points as child tables with cascade delete.
- `simulation_runs` stores structured metadata plus JSON payloads for snapshot, inputs, outputs, assumptions, diagnostics, warnings, and units.
- Indexes cover per-vehicle history, type filtering, global recency, and snapshot-id uniqueness.
- Check constraints mirror the service's hard limits as defence in depth.

See [Data Model](../architecture/data-model.md) for the full schema.

## 6. Validation and error handling

- Bean Validation covers shape, required fields, lengths, and numeric ranges.
- `VehicleValidator` covers cross-field physics-adjacent rules the engine also enforces: RPM ordering, peak-power/peak-torque consistency, ratio count, curve ordering/endpoints, and coherent dynamics.
- `SimulationEnvelopeValidator` checks the envelope shape, known module, semantic versions, supported schema version, and payload size. Vehicle-normalization envelopes (`meta.model = VEHICLE`) are rejected because normalization is not a simulation snapshot.
- `GlobalExceptionHandler` maps validation, not-found, conflict, oversized payloads, unsupported media/schema, database failures, and unexpected errors to Problem Details with stable codes.
- Stack traces, SQL, and entity dumps are never exposed; correlation IDs are echoed and included as `traceId`.
- Request-size and correlation-ID filters run before controllers.

Stable codes: `VALIDATION_FAILED`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_SCHEMA`, `METHOD_NOT_ALLOWED`, `UNSUPPORTED_MEDIA_TYPE`, `INVALID_CONFIGURATION`, `DATABASE_ERROR`, `INTERNAL_ERROR`.

## 7. Frontend integration

New service-layer files:

| Path | Purpose |
|---|---|
| `frontend/src/services/api/config.ts` | Central API base URL, timeout, data source, pagination defaults |
| `frontend/src/services/api/errors.ts` | `ApiError` plus network/validation/not-found guards |
| `frontend/src/services/api/client.ts` | Fetch wrapper with timeout, JSON handling, request IDs, error mapping |
| `frontend/src/services/repositories/types.ts` | Full vehicle/simulation ports, page result, bundle contract |
| `frontend/src/services/repositories/localDocument.ts` | Shared versioned-document helpers and local stable hash |
| `frontend/src/services/repositories/localVehicleRepository.ts` | Local vehicle CRUD/clone with engine validation |
| `frontend/src/services/repositories/localSimulationRepository.ts` | Local immutable snapshot storage |
| `frontend/src/services/repositories/httpMappers.ts` | Runtime validation/mapping of server DTOs |
| `frontend/src/services/repositories/httpVehicleRepository.ts` | HTTP vehicle adapter |
| `frontend/src/services/repositories/httpSimulationRepository.ts` | HTTP snapshot adapter |
| `frontend/src/services/repositories/httpWorkspaceRepository.ts` | API-backed summary with local preferences |
| `frontend/src/services/repositories/repositoryBundle.ts` | Local/HTTP bundle factory selected by `VITE_DATA_SOURCE` |
| `frontend/src/state/RepositoryBundleContext.tsx` | Bundle provider/hook |
| `frontend/src/app/providers.tsx` | Provides the bundle alongside existing workspace repository |

Rules upheld:
- React components do not call `fetch`; they consume ports through context.
- The default is still local-first (`VITE_DATA_SOURCE=local`), preserving Phase 02 behaviour and offline tolerance.
- HTTP adapters map 404 to `null` where the port allows absence and throw typed `ApiError`s otherwise.
- Preferences and the active-vehicle pointer remain local when `api` mode is selected.
- `.env.example` documents configuration; `.env*` files are ignored.

## 8. Configuration

- `backend/.env.example` documents `MOTTRIX_DB_URL`, `MOTTRIX_DB_USERNAME`, `MOTTRIX_DB_PASSWORD`, `MOTTRIX_PORT`, `MOTTRIX_CORS_ALLOWED_ORIGINS`, and the request/snapshot size limits. Spring Boot does not read `.env` itself; Compose reads it and the app reads exported variables. The active profile defaults to `local`.
- `frontend/.env.example` documents `VITE_DATA_SOURCE`, `VITE_API_BASE_URL`, and `VITE_API_TIMEOUT_MS`.
- `compose.yml` provides MySQL 8 with a named volume and healthcheck.
- Credentials are environment-driven and never committed.

## 9. Known limitations and blockers

1. **Migrations were not executed.** The local MySQL `root` password is unknown, so `flyway`/app startup against a live schema could not be verified. Compilation, mapping review, and DDL inspection were performed instead.
2. **No integration tests.** Per instruction, no test phase was run. Service, web-slice, persistence, and Testcontainers suites remain for Phase 10/12.
3. **Docker daemon unavailable.** Testcontainers cannot run even though the CLI is installed.
4. **UI not wired to vehicle/simulation ports.** The garage CRUD and simulation result screens remain Phase 03/05 work; adapters are ready but no new screens were built.
5. **OpenAPI deferred.** This document and the architecture contract remain the source of truth until Phase 10.
6. **Presets and `/meta` deferred.** The engine's reference presets are still the canonical source; no preset table was created.
7. **No automatic local/remote sync.** Selecting API mode uses the server; local data is not merged or uploaded.
8. **Snapshot trust model.** The input hash proves identity, not correctness. The API stores client-computed results and does not claim server verification.

## 10. Remaining work

Not part of this implementation slice:

1. Run Flyway and the full API against a real MySQL instance once credentials are available.
2. Add service, web-slice, persistence, and Testcontainers integration tests (Phase 10/12).
3. Generate and check in an OpenAPI artifact.
4. Add presets and `/meta` endpoints.
5. Wire the garage and simulation result UI to the repository ports.
6. Decide and implement any local/remote sync or migration policy.

## 11. Files created/modified

**Created — backend:** the full `backend/` tree listed in §3, including wrapper, configuration, Java sources, migrations, `compose.yml`, `.env.example`, and `.gitignore`.

**Created — frontend:** the API client/config/errors modules, repository ports and adapters, bundle factory, context, `vite-env.d.ts`, and `.env.example`.

**Created — documentation:** this report.

**Modified — documentation:** `docs/architecture/backend-architecture.md`, `docs/architecture/data-model.md`, `docs/architecture/frontend-architecture.md`, `docs/planning/roadmap.md`, `docs/README.md`, and `README.md` were reconciled to Phase 04, the actual engine field names, and the delivered API/schema.

---

**Status:** Phase 04 backend/persistence and frontend adapters complete and compiling. Runtime database verification and the test suite are deferred. Awaiting approval before the next phase.
