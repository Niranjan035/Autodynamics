# System Architecture

**Status:** Proposed, accepted as the Phase 01 baseline.
**Scope:** Whole product. Details are delegated to the frontend, backend, engine, and data-model documents.

---

## 1. Architectural goals

1. **Physics is independent of the UI.** The calculation engine is a pure TypeScript module with no React, router, browser storage, or network dependencies.
2. **Simulation works offline.** v1 is local-first; every module runs without the backend.
3. **One normalized vehicle model.** All modules consume the same SI-normalized input. No module redefines mass, torque, or resistance.
4. **Clear durability boundary.** The backend owns durable multi-session storage, presets, and saved run snapshots. It does not silently become a second physics implementation.
5. **Change is cheap.** Adding a simulation module should require a new pure model + result type + feature page, not a cross-cutting rewrite.
6. **Results are reproducible.** Every result carries an engine version, input hash, assumptions, and diagnostics.
7. **Failure is local.** A broken chart, corrupt saved vehicle, or unavailable API must not blank the application.

## 2. System context

```mermaid
flowchart LR
  U[User] -->|browser| FE[MOTTRIX Web App]
  FE -->|local-first| LS[(Browser Storage)]
  FE -->|HTTPS /api/v1| API[MOTTRIX API]
  API -->|JPA / Flyway| DB[(MySQL 8.0+)]
  FE -->|optional, lazy| THREE[WebGL / Three.js]
  API -->|optional later| PORT[Java Simulation Port]
  PORT -. parity fixtures .- FE
```

The v1 product is a single-page application with an optional persistence API. The dashed edge is deliberately inactive: a Java simulation port is only introduced if server-side computation becomes a real requirement (see [ADR-001](../decisions/architecture-decisions.md#adr-001--typescript-owns-interactive-simulation)).

## 3. Containers

```mermaid
flowchart TB
  subgraph Browser
    SHELL[React App Shell<br/>routing, layout, state]
    UI[Feature Modules<br/>Engine, Gearbox, Accel, Braking, Fuel, Road]
    ENGINE[Simulation Engine<br/>pure TS, deterministic]
    CHARTS[Recharts + SVG<br/>visualization]
    REPO[Repository Ports]
    LOCAL[Local Storage Adapter]
    HTTP[HTTP Adapter - API mode]
    SHELL --> UI
    UI --> ENGINE
    UI --> CHARTS
    UI --> REPO
    REPO --> LOCAL
    REPO -. VITE_DATA_SOURCE=api .-> HTTP
  end

  subgraph Server
    CONTROLLER[Spring MVC Controllers]
    SERVICE[Application Services]
    JPA[Spring Data JPA]
    FLYWAY[Flyway Migrations]
    CONTROLLER --> SERVICE
    SERVICE --> JPA
    JPA --> MYSQL[(MySQL)]
    FLYWAY --> MYSQL
  end

  HTTP -->|JSON, SI units| CONTROLLER
  ENGINE -. same inputs / fixtures .- CONTRACT[(contracts/golden)]
  CONTRACT -. parity .- SERVICE
```

## 4. Responsibilities

### 4.1 Frontend

- Render the product shell, navigation, and responsive layouts.
- Own ephemeral interaction state: selected module, chart mode, pinned comparisons, unsaved edits.
- Convert display units to/from canonical SI at the boundary.
- Validate inputs for immediate feedback using engine validators plus UI-only checks (required, parseable).
- Invoke the pure engine and render results, assumptions, and diagnostics.
- Persist vehicles and snapshots through repository ports.
- Provide accessibility, keyboard operation, and chart alternatives.
- Never embed physics constants or formulas in components.

### 4.2 Simulation engine

- Normalize raw configuration into a validated SI vehicle model.
- Implement torque curves, gearbox math, resistance models, numerical integration, braking, fuel, and road calculations.
- Return deterministic numeric results plus a metadata envelope.
- Report assumptions, warnings, and errors without throwing for ordinary invalid input.
- Remain free of I/O and UI dependencies.
- Version independently in semver.

### 4.3 Backend

- Expose REST resources for vehicles, presets, and saved simulation snapshots.
- Enforce Bean Validation at the API boundary and domain invariants in services/entities.
- Persist canonical SI values with schema migrations.
- Provide pagination, optimistic locking, and RFC 9457 error responses.
- Serve no simulation results it did not receive as a snapshot. It stores, versions, and returns them.
- Optionally expose metadata (supported model versions, limits) to the client.

### 4.4 Database

- Durable source for vehicles, gear ratios, torque points, presets, and saved snapshots.
- Enforce referential integrity, uniqueness, and range checks that are stable across application versions.
- Store full-precision engineering values as `DECIMAL`; engine result series as JSON in snapshots.

## 5. Data flows

### 5.1 Configure and simulate (v1, local-first)

```mermaid
sequenceDiagram
  actor User
  participant Form as Vehicle Form
  participant Store as Vehicle Store
  participant Engine as Simulation Engine
  participant Chart as Result View
  participant Local as Local Storage

  User->>Form: edit parameter
  Form->>Form: parse + display-unit conversion
  Form->>Store: draft (SI)
  Store->>Engine: validate + normalize
  Engine-->>Store: validation result
  alt valid
    Store->>Local: debounced persist
    User->>Engine: run module (auto or explicit)
    Engine-->>Chart: result envelope + series
    Chart-->>User: metrics, chart, assumptions, warnings
  else invalid
    Store-->>Form: field errors
    Form-->>User: inline errors, results suppressed
  end
```

### 5.2 Save a simulation snapshot

1. Client runs the engine and captures the `EngineResult` envelope and the exact `VehicleConfig` snapshot.
2. `POST /api/v1/simulations` sends `{ vehicleId, vehicleSnapshot, envelope, schemaVersion }`.
3. Backend validates envelope shape, size limits, versions, and vehicle existence.
4. Structured columns and JSON payloads are stored; the server assigns the resource id and `createdAt` and computes the SHA-256 input hash.
5. Client receives the saved resource with server id and timestamp.
6. No physics is recomputed, and the snapshot is never edited after creation.

### 5.3 Load a vehicle

1. Default: the local repository adapter reads the versioned workspace document.
2. API mode: the HTTP adapter reads `/api/v1/vehicles/{id}`; preferences and the active-vehicle pointer remain local. Automatic local/remote sync is not implemented.
3. Data is normalized and validated again before use; persisted data is never trusted blindly.
4. A schema/model-version mismatch produces a recovery path, not a crash.

### 5.4 Import / export

- Export is a versioned JSON document: `{ schemaVersion, exportedAt, vehicle }`.
- Import validates schema version, unknown fields policy (ignore with warning), and all domain constraints before saving as a **new** vehicle.
- IDs are regenerated on import; no silent overwrite.

## 6. Cross-cutting contracts

| Contract | Rule |
|---|---|
| Units | SI internally and over the API. Display units are a UI concern. |
| Identifiers | UUIDv7 where persistence exists; client-generated UUIDs for local data. |
| Time | UTC ISO-8601 in API and snapshots; localized at render. |
| Numbers | JSON numbers, full precision; format at the edge. Never store formatted strings. |
| Validation | Engine validators are the domain source of truth; Bean Validation mirrors them at the API. |
| Errors | Engine returns diagnostics; API returns `application/problem+json`. |
| Versioning | API `/api/v1`; engine semver; local schema version; snapshot records both. |
| Determinism | Same inputs + engine version ⇒ same numbers. Timestamps are metadata, not hashed. |
| Accessibility | WCAG 2.2 AA; charts always have a text/table alternative. |
| Security | No secrets in the client; validate and cap all input; no stack traces in responses. |

## 7. Non-functional requirements

| Attribute | Target |
|---|---|
| Performance | Interactive sim recompute ≤ 100 ms typical; page route chunk ≤ 120 kB gzip; initial JS ≤ 180 kB gzip excl. lazy charts/3D. |
| Responsiveness | 360–1920 px; no page-level horizontal scroll at 360 px; desktop-first composition. |
| Accessibility | WCAG 2.2 AA; full keyboard operation; visible focus; reduced-motion support; chart alternatives. |
| Reliability | No uncaught render errors for invalid input; route-level error boundaries; last valid local data preserved. |
| Reproducibility | Engine version + input hash + inputs + outputs on every snapshot. |
| Maintainability | Engine has no UI imports; features do not import each other’s internals; no barrel-file cycles. |
| Portability | Node 22 LTS, evergreen browsers, Java 21 LTS bytecode, MySQL 8.0+. |
| Observability | Structured API logs with correlation ID; client error boundary logging hook (no PII). |
| Privacy | No analytics or third-party calls in v1; fonts self-hosted; local data belongs to the user. |

**Browser support:** latest two versions of Chrome, Edge, Firefox, Safari; iOS Safari 16.4+; no Internet Explorer. Feature-detect WebGL before loading Three.js.

## 8. Environment and toolchain baseline

Verified on 2026-12-12:

| Tool | Detected | Decision |
|---|---|---|
| Node.js | 22.14.0 | Keep. Satisfies Vite 8 (`^20.19 || >=22.12`) and Vitest 5 (`^22.12`). |
| npm | 10.9.2 | Keep; commit `package-lock.json`. |
| Java | 26.0.1 | Supported by Spring Boot 4.2 (Java 17–27). Compile with `--release 21` for portability. |
| Maven | Not installed globally | **Resolved:** Maven Wrapper (`mvnw`, `mvnw.cmd`) committed with Maven 3.9.11. |
| MySQL | 8.0.46 | Target MySQL 8.0+; InnoDB; `utf8mb4`; UTC. |
| Git | 2.53.0 | Initialize at Phase 02; trunk-based workflow. |

**Current stable versions (verified from registries):**

- React / React DOM **19.3.1**
- TypeScript **7.0.2**
- Vite **8.4.2**
- Recharts **3.11.3** (supports React 19)
- Vitest **5.1.2**
- Testing Library React **16.3.3**
- React Router **7.18.7**
- Three.js **0.187.0** (deferred, lazy)
- Spring Boot **4.2.0**

Pin exact versions in lockfiles at scaffold time. Re-verify peer compatibility when Phase 02 begins; do not float major versions silently.

**Environment risk:** the workspace is inside OneDrive. `node_modules/` and Maven `target/` can trigger file locks and sync churn. Before Phase 02, exclude build directories from OneDrive sync or relocate the repository to a non-synced path. This is a tooling risk, not a product requirement.

## 9. Deployment topology (Phase 13 target)

```mermaid
flowchart LR
  CDN[Static CDN<br/>Vite build] --> B[Browser]
  B --> LB[Reverse proxy / TLS]
  LB --> APP[Spring Boot container]
  APP --> DB[(Managed MySQL)]
  APP --> LOG[Log / metrics sink]
```

- Frontend: static assets, immutable hashed filenames, SPA fallback, CSP and security headers.
- Backend: container image, `/actuator/health` readiness/liveness, environment-based config.
- Database: managed MySQL, automated backups, Flyway migration on deploy with a single instance migration lock.
- No public write API without rate limiting and auth in any future multi-user release. v1 single-user deployment is not exposed to the open internet without a proxy-level access control.

## 10. Architecture rules (enforced from Phase 02)

1. `src/engine/**` may import only `src/engine/**` and standard TypeScript/JS built-ins. No React, router, DOM, fetch, storage, date-dependent randomness.
2. Feature modules may import UI primitives, engine public API, hooks, and services. They may not import another feature’s internal components.
3. Components never contain physics formulas or engineering constants. They call named engine functions.
4. Any user-visible result must come from an engine result envelope. No hard-coded performance figures, even for presets.
5. API controllers contain no calculation logic. Persistence services contain no physics.
6. Global state is limited to active vehicle, preferences, drafts, and pinned comparisons. Simulation series are local to their feature.
7. Every route has an error boundary; every async boundary has a loading and error state.
8. Adding a dependency requires a written reason, bundle-size check, and removal of an equivalent if one exists.

Enforcement: TypeScript project structure + ESLint `no-restricted-imports` rules + review checklist. No heavyweight dependency-cruiser tool in v1.

## 11. Evolution path

| Need | Planned response |
|---|---|
| Accounts / multi-device | Add `users`, ownership FKs, JWT or session auth; repository adapter swaps local for API with sync status. |
| Server-side batch simulation | Port engine to Java, validate against `contracts/golden`, keep TS canonical for interactive. |
| EV / hybrid | Add motor torque curve, battery model, energy management; do not mutate ICE modules. |
| Collaboration / sharing | Immutable snapshots + share tokens; snapshots already contain inputs, outputs, version. |
| Custom drive cycles | Cycle model as data + same longitudinal solver; no new physics layer. |
| 3D visualization | Lazy Three.js route chunk only where it adds explanatory value; never a decorative hero. |

## 12. Related decisions

- [ADR-001 — TypeScript owns interactive simulation](../decisions/architecture-decisions.md#adr-001--typescript-owns-interactive-simulation)
- [ADR-002 — Local-first state and repository ports](../decisions/architecture-decisions.md#adr-002--local-first-state-with-repository-ports)
- [ADR-005 — Backend persists, it does not recompute](../decisions/architecture-decisions.md#adr-005--backend-persists-it-does-not-recompute)
- [ADR-006 — Toolchain and version baseline](../decisions/architecture-decisions.md#adr-006--toolchain-and-version-baseline)
