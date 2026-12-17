# Architecture Decision Records

Accepted decisions for v1. Each record states context, decision, consequences, and alternatives. Accepted records are not rewritten; supersede them with a new ADR when the decision changes.

---

## ADR-001 — TypeScript owns interactive simulation

**Status:** Accepted (2026-12-12)
**Related:** [System Architecture](../architecture/system-architecture.md), [Simulation Engine](../architecture/simulation-engine.md)

### Context
The product requires instant, interactive feedback as sliders move. It also requires a Java/Spring Boot backend and durable saved runs. Two viable approaches exist: duplicate the physics in TypeScript and Java, or give one language canonical ownership.

Duplicating a nontrivial vehicle model creates two implementations that drift silently. Server-side verification is not a v1 requirement and there is no authentication yet.

### Decision
The **pure TypeScript engine** in `frontend/src/engine` is canonical for all interactive calculations. It is deterministic, UI-independent, and heavily tested. The backend persists vehicle configurations and immutable run snapshots; it does not recompute them. A Java port is introduced only if server-side computation becomes a documented requirement, and only with shared golden fixtures and parity tests.

### Consequences
- Positive: one source of physics; instant feedback offline; simpler backend; no deploy coupling.
- Positive: the engine is independently testable in Node/Vitest.
- Negative: saved snapshots are client-computed and not server-verified in v1; this must be labelled honestly.
- Negative: a future batch/verification service requires a parity effort.
- Negative: “backend” is not the authority for numerical correctness in v1; engineering tests are.

### Alternatives considered
1. **Java-canonical engine with API calls per interaction** — rejected: latency, offline failure, chatty API, and frontend complexity for no v1 benefit.
2. **Duplicate TS and Java implementations immediately** — rejected: two physics sources, guaranteed drift, doubled validation.
3. **Shared WebAssembly core** — rejected for v1: toolchain and debugging overhead disproportionate to the product stage.

---

## ADR-002 — Local-first state with repository ports

**Status:** Accepted (2026-12-12)
**Related:** [Frontend Architecture §6](../architecture/frontend-architecture.md#6-state-management)

### Context
Phases 02–09 must work before the backend exists. Users expect configurations to survive refresh. The product should not require an account to be useful. A later phase adds durable storage and possible multi-device sync.

### Decision
Use **local-first persistence** with a versioned browser document and **repository ports** (`VehicleRepository`, `SimulationRunRepository`). UI and features depend on ports, not storage or HTTP. A local adapter ships in Phase 03; an HTTP adapter follows once durable persistence lands (delivered in Phase 04). State uses React Context + `useReducer`; no global state library in v1. Writes are atomic, backed up before migration, and never destructively “fixed”.

### Consequences
- Positive: full product works offline and without infrastructure.
- Positive: the API swap is contained; async port signatures prepare callers.
- Positive: small dependency surface.
- Negative: sync/merge semantics are deferred; a later backend-hardening phase must define local-vs-remote conflict handling.
- Negative: browser storage quotas require explicit recovery/export UX.
- Negative: no cross-device continuity until a sync policy exists.

> **Sequencing note (2026-12-13):** the HTTP adapters were delivered in Phase 04 rather than Phase 10. The decision is unchanged: local remains the default, ports isolate the swap, and sync/merge semantics are still deferred.

### Alternatives considered
1. **Backend-first** — rejected: slows product validation and adds auth/ops before the interaction model is proven.
2. **Redux/Zustand/TanStack Query now** — rejected: unnecessary state library for the current scope; add a server-state library only when API caching justifies it.
3. **IndexedDB now** — deferred: localStorage is sufficient for configurations and capped runs; IndexedDB adds complexity without a proven need.

---

## ADR-003 — Dark-first “Instrument Grade” identity

**Status:** Accepted (2026-12-12)
**Related:** [Design System](../design/design-system.md)

### Context
The product must feel like premium automotive telemetry, not generic SaaS. Dark interfaces suit data-dense instruments and night driving contexts, but light themes are expected by some professional users and are useful in bright environments.

### Decision
Ship a **dark-first** identity: graphite surfaces, signal-orange accent, hairline separation, tabular numerals, Sora/Inter/IBM Plex Mono, 2–4 px radii, no gradients or glass. Define complete light-theme tokens but do not expose a theme toggle until every surface, state, and contrast pair is verified in Phase 11.

### Consequences
- Positive: strong, coherent identity from Phase 02.
- Positive: semantic tokens allow a light theme without rewriting components.
- Negative: a half-built light theme would be worse than none; the toggle waits.
- Negative: light-theme verification is real work, not a token swap.

### Alternatives considered
1. **Light-first editorial** — viable, but weaker for telemetry charts and less distinctive in this category.
2. **Dual theme from day one** — rejected: doubles visual QA before core modules exist.
3. **Generic neutral SaaS palette** — rejected: fails the product identity requirement.

---

## ADR-004 — Recharts first; Three.js only with a job

**Status:** Accepted (2026-12-12)
**Related:** [Frontend Architecture §13](../architecture/frontend-architecture.md#13-threejs-policy)

### Context
The brief allows Three.js “when useful”. Automotive products often add decorative 3D cars that consume bundle size, hurt mobile performance, and explain nothing. The required data visualizations are 2D relationships (torque vs RPM, speed vs time, forces vs grade).

### Decision
Use **Recharts** for standard charts and bespoke SVG for instrument/vehicle schematics. Do **not** install Three.js in v1 by default. Introduce it only in Phase 11 if a specific feature materially benefits from 3D (for example, load transfer or drivetrain geometry), with a 2D fallback, lazy loading, reduced-motion off-switch, and a documented user job.

### Consequences
- Positive: smaller bundle, better mobile performance, faster delivery.
- Positive: consistent chart styling and accessibility.
- Negative: no 3D “wow” surface unless justified; accepted deliberately.
- Negative: if 3D is added later, it must meet the same quality gates.

### Alternatives considered
1. **Three.js hero vehicle** — rejected: decoration, not explanation.
2. **D3** — unnecessary for standard charts; Recharts covers the needs with less bespoke code.
3. **Canvas custom charts** — rejected for v1: accessibility and development cost.

---

## ADR-005 — Backend persists, it does not recompute

**Status:** Accepted (2026-12-12)
**Related:** [Backend Architecture](../architecture/backend-architecture.md), [Data Model](../architecture/data-model.md)

### Context
The stack mandates Java/Spring Boot/JPA/MySQL. The engine is canonical in TypeScript. Saved simulations should be reproducible and immutable.

### Decision
The backend owns **durable CRUD and immutable snapshot storage**, not physics. It validates shape, ranges, schema version, and payload size; it stores normalized SI inputs and result JSON with `engineVersion`, `inputHash`, and timestamps. API units are SI. The backend never fabricates, verifies, or recalculates results in v1. Account ownership is a documented migration, not a fake nullable feature.

### Consequences
- Positive: one physics implementation; fast delivery; no cross-language drift.
- Positive: snapshots remain reproducible and self-describing.
- Negative: server cannot independently certify a client result.
- Negative: future server-side batch simulation requires ADR-001’s parity plan.
- Negative: v1 is single-user; deployment must be access-controlled if exposed.

### Alternatives considered
1. **Backend recomputes every saved run** — rejected without a parity port; would create a second engine.
2. **Only local storage, no backend** — rejected by the requirement for durable backend persistence and durability goals.
3. **Event-sourced simulation service** — overkill for v1.

---

## ADR-006 — Toolchain and version baseline

**Status:** Accepted (2026-12-12)
**Related:** [System Architecture §8](../architecture/system-architecture.md#8-environment-and-toolchain-baseline)

### Context
The environment has Node 22.14, Java 26, MySQL 8.0.46, Git 2.53, and **no Maven**. Registry checks on 2026-12-12 show React 19.3.1, TypeScript 7.0.2, Vite 8.4.2, Recharts 3.11.3, Vitest 5.1.2, React Router 7.18.7, and Spring Boot 4.2.0. Spring Boot 4.2 supports Java 17–27.

### Decision
- Frontend: React 19.3 + TypeScript 7.0 strict + Vite 8.4; pin exact versions and commit lockfiles.
- Backend: Spring Boot 4.2.0, compile with `--release 21` for portability even though local JDK is 26; use the **Maven Wrapper** and commit it.
- Database: MySQL 8.0+; Flyway; InnoDB; `utf8mb4`.
- CI: Node 22 LTS, Temurin 21, Docker for Testcontainers.
- No preview language features. Verify peer compatibility at each scaffold rather than floating majors.

### Consequences
- Positive: current, supported toolchain aligned with the detected environment.
- Positive: Java 21 bytecode runs on newer JVMs without tying the project to JDK 26.
- Negative: TypeScript 7 and Vite 8 are recent majors; some ESLint/plugin compatibility may need version alignment in Phase 02.
- Negative: Maven must be installed/generated before the backend phase; the wrapper is committed in Phase 04.
- Negative: OneDrive may interfere with build folders; mitigation is environmental.

### Alternatives considered
1. **Older LTS stack (React 18, TypeScript 5, Spring Boot 3.5)** — unnecessary given current registries and React 19 support in Recharts/RTL.
2. **Gradle instead of Maven** — brief mandates Maven.
3. **Compile for Java 26** — rejected: reduces portability for no product benefit.

---

## ADR-007 — Model transparency contract

**Status:** Accepted (2026-12-12)
**Related:** [Simulation Engine §12](../architecture/simulation-engine.md#12-diagnostics-and-assumptions), [Vehicle Models](../engineering/vehicle-models.md)

### Context
Engineering tools lose trust when users cannot tell what a number includes. The brief explicitly requires assumptions, validation, and no fake results. A disclaimer in the footer is insufficient.

### Decision
Every engine result carries:
1. `engineVersion` (semver),
2. a list of stable **assumption** codes with user-facing text,
3. **diagnostics** (info/warning/error) with stable codes, field paths, and suggestions,
4. the normalized inputs used,
5. a summary and optionally series.

The UI must surface a “Model notes” affordance beside every result, and every warning/error must be specific. Saved snapshots include inputs, outputs, version, and hash. No result may be hard-coded, fabricated, or silently recomputed with a different model version.

### Consequences
- Positive: trust, reproducibility, and educational value.
- Positive: diagnostics become testable contracts, not ad-hoc strings.
- Negative: more metadata to design and render.
- Negative: model changes require version discipline and fixture updates.
- Negative: UI copy must be maintained alongside model changes.

### Alternatives considered
1. **Footer disclaimer** — rejected: too remote and easy to ignore.
2. **Help page only** — rejected: assumptions must travel with the result.
3. **Free-text warnings only** — rejected: untestable and inconsistent.

---

## Decision index

| ID | Decision | Status |
|---|---|---|
| ADR-001 | TypeScript owns interactive simulation | Accepted |
| ADR-002 | Local-first state with repository ports | Accepted |
| ADR-003 | Dark-first Instrument Grade identity | Accepted |
| ADR-004 | Recharts first; Three.js only with a job | Accepted |
| ADR-005 | Backend persists, it does not recompute | Accepted |
| ADR-006 | Toolchain and version baseline | Accepted |
| ADR-007 | Model transparency contract | Accepted |
