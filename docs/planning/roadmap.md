# Implementation Roadmap

**Current state:** Phases 01–04 complete, plus the garage/simulator remediation that closes the primary product workflow: real vehicle CRUD, six engine-driven simulator modules, Recharts visualizations, immutable snapshots, and local/HTTP repository ports. Frontend and backend test suites pass locally; live MySQL/Flyway and API-mode smoke verification remain environment-blocked. See the [Project Completion Report](project-completion-report.md). **Next:** supply MySQL credentials/Docker, run the deferred database verification, then resume Phase 10 hardening.
**Rule:** do not start a phase until the previous phase’s exit gate is met and the user has approved the next phase.

---

## 1. Sequencing rationale

The sequence is **frontend-first, local-first, physics-before-presentation**:

1. Establish the identity and shell before adding content, so later screens inherit a coherent system.
2. Make vehicle configuration real before simulating, so every module has trustworthy input.
3. Build and test the pure engine before wiring charts, so the UI cannot invent or mask physics.
4. Deliver one module at a time, each end-to-end (model → UI → tests → docs).
5. Add persistence after the product shape is validated, using a stable API contract. This was pulled forward to Phase 04 once the engine and vehicle contract were stable.
6. Finish with advanced visualization, validation, and deployment — not as substitutes for core quality.

This avoids the common failure mode of a beautiful shell with no functioning physics, and the opposite failure of a physics library with no usable product.

### 1.1 Documented sequencing deviations

On 2026-12-13 the user directed Phase 03 to be executed **engine-first**, ahead of the garage UI. The delivered slice therefore includes roadmap Phase 03’s domain model plus the calculation work originally scheduled for Phases 04, 06, 08 and 09:

- vehicle configuration model, validation, normalization, and reference presets (Phase 03 domain);
- engine curve, powertrain, resistance, acceleration, braking, fuel, and road models (Phases 04–09 engine scope);
- no React forms, garage CRUD screens, charts, or simulation UI.

Phase 04 was then reassigned to **backend/persistence**, superseding the earlier plan to place the backend at Phase 10. The backend stores engine envelopes verbatim; physics stays in TypeScript. Phase 10 is retained as a backend-hardening slot (presets, meta, OpenAPI, integration tests) rather than a second backend build.

Tests, coverage, golden fixtures, and UI integration remain open. These deviations do not change the dependency graph; they only reorder implementation inside the approved boundaries.

## 2. Dependency graph

```mermaid
flowchart LR
  P01[01 Foundation] --> P02[02 App shell + design system]
  P02 --> P03[03 Vehicle configuration + engine]
  P03 --> P04[04 Backend + MySQL]
  P03 --> P05[05 Engine + gearbox UI]
  P05 --> P06[06 Acceleration]
  P06 --> P07[07 Braking]
  P06 --> P08[08 Fuel]
  P07 --> P09[09 Road]
  P08 --> P09
  P04 --> P10[10 Backend hardening + presets]
  P09 --> P11[11 Advanced UX + visualization]
  P10 --> P11
  P11 --> P12[12 Validation + optimization]
  P12 --> P13[13 Deployment + docs]
```

Braking (07) does not depend on acceleration technically, but shares chart/result patterns; sequencing it after acceleration reuses proven components. Road (09) uses resistance, powertrain, and grade logic from 04 plus acceleration concepts from 06.

## 3. Phase summary

| Phase | Deliverable | Relative effort | Exit gate |
|---|---|---|---|
| 01 | Foundation docs, architecture, design system | M | Documents complete and reviewed |
| 02 | App shell, design system code, routing, CI | L | Shell usable, tested, responsive, no fake modules |
| 03 | Vehicle configuration, engine, and local garage | L | Full CRUD, validation, persistence, import/export |
| 04 | Backend API + MySQL persistence + frontend HTTP adapters | L | CRUD, immutable snapshots, Flyway, safe errors |
| 05 | Engine and gearbox modules | L | Charts/tables reproducible from engine; a11y pass |
| 06 | Acceleration module | L | Solver convergence, events, force view, comparison pin |
| 07 | Braking module | M | Surface/grade/reaction comparison, blocked cases |
| 08 | Fuel module | M | Steady-state + condition profiles, unit/range correctness |
| 09 | Road module | M | Force breakdown, gradeability, speed-on-grade |
| 10 | Backend hardening: presets, meta, OpenAPI, integration tests | M | Compatibility and contract gates met |
| 11 | Advanced visualization, comparison, export, light theme/3D if justified | L | No regressions; features justified and tested |
| 12 | Engineering validation, E2E, accessibility, performance | L | Release gates met |
| 13 | Deployment, monitoring, documentation | M | Production runbook and launch checklist |

“Relative effort” is for planning, not a calendar commitment. Quality gates outrank dates.

---

## 4. Phase details

### Phase 01 — Foundation (complete)
**Goal:** establish the product, architecture, engineering, and design contract.

Deliverables: product brief, journeys, system/frontend/backend/engine/data architecture, navigation, design system, UX patterns, vehicle models, quality strategy, roadmap, ADRs, Phase 01 report.

**Exit gate:** all nine requested deliverables are covered; environment inspected; no application code generated; documentation internally consistent.

---

### Phase 02 — Application shell, navigation, core layouts
**Goal:** a real, usable shell with the full design system — no simulation content yet.

**Deliverables**
- Vite + React 19 + TypeScript strict project; ESLint/Prettier; Vitest/RTL setup.
- Tokens, base CSS, self-hosted fonts, reduced-motion support.
- UI primitives: Button, IconButton, Input, NumberInput, Select, Slider, Switch, SegmentedControl, Tabs, Panel, Tooltip, Dialog/SlideOver, Toast, InlineNotice, Badge, EmptyState, Skeleton, ErrorState, Breadcrumb, DataTable, MetricStrip.
- Curated inline SVG icon set.
- App shell: sidebar, topbar, vehicle context chip, responsive drawer.
- Routes: Cockpit (empty state), Garage (shell), Learn index (shell), Settings (units + about), Not Found.
- Navigation configuration that hides unreleased modules; honest “planned” labels only.
- Repository port + local storage adapter skeleton (no vehicle CRUD yet).
- Error boundaries, skip link, focus management, route announcements.
- GitHub Actions frontend CI: lint, typecheck, test, build, bundle report.
- Docs link-check script.

**Acceptance criteria**
- `npm run lint`, `typecheck`, `test`, `build` pass.
- Shell usable at 360–1920 px; keyboard and screen-reader smoke pass.
- No dead controls, no fake charts, no placeholder simulation results.
- Tokens only; no raw component colours.
- Initial JS ≤ 180 kB gzip; chart dependency not in the initial chunk.
- CI green.

**Risks:** component scope creep; OneDrive lock issues; font loading. Mitigate by limiting primitives to those specified and testing the environment early.

---

### Phase 03 — Vehicle configuration and garage
**Goal:** create, edit, save, and manage credible vehicles locally.

**Deliverables**
- Vehicle domain input types + display-unit conversion utilities at the UI boundary.
- Preset picker with three reference baselines and a reviewed “add to garage” flow.
- Grouped configuration form (identity, mass/chassis, engine, transmission, wheels/tires, aero, fuel, advanced dynamics).
- Validation summary, inline errors/warnings, cross-field checks, unit switching.
- Local repository implementation with versioned schema, atomic writes, backup/migration, quota handling.
- Garage list/search/sort, duplicate, delete, export, import.
- Active vehicle persistence; Cockpit configuration summary (configuration facts only).
- Tests: form validation, repository migrations, import/export, unit round-trips.

**Acceptance criteria**
- Full journey completable keyboard-only.
- No silent clamping; physical errors block save; warnings are explicit.
- Refresh restores data; corrupt data recovery path works.
- Presets are labelled reference baselines and validated by the engine rules (or a shared validator stub).
- No simulation numbers displayed.

**Risks:** form complexity, schema migration, unit round-trip jitter. Mitigate with a reducer, shared validators, and blur-time conversion.

**Implementation status (2026-12-13):** the domain and engine slices are complete — `VehicleConfig`, create/update/clone, validation, normalization, all six calculation models, and three reference presets. Form UI, garage CRUD, local repository hardening, and tests remain open.

---

### Phase 04 — Backend API, MySQL persistence, frontend HTTP adapters
**Goal:** durable persistence with a stable, validated contract, without moving physics into Java.

**Deliverables**
- Spring Boot 4.2 project with Maven Wrapper targeting Java 21 bytecode.
- Flyway schema for vehicles, ordered gear ratios, torque points, and immutable simulation snapshots.
- Vehicle CRUD, clone, snapshot save/get/list/delete endpoints; pagination, filtering, sorting.
- Bean Validation plus cross-field domain validation; RFC 9457 Problem Details; optimistic locking; correlation IDs.
- CORS allowlist, request-size limits, environment-driven datasource, `.env.example`, Compose file.
- Frontend repository ports extended for paged vehicle/simulation access; local and HTTP adapters; a bundle factory selected by `VITE_DATA_SOURCE`.
- Safe error mapping and loading/network handling at the adapter boundary; no `fetch` in components.

**Acceptance criteria**
- Backend compiles and packages; migrations are written for MySQL 8.0. Clean-schema execution awaits DB credentials.
- Frontend `typecheck`, `lint`, and `build` pass with both local and HTTP adapters.
- No physics calculation in the backend; engine envelopes and vehicle snapshots are stored verbatim.
- Snapshot round-trip preserves precision, versions, assumptions, diagnostics, warnings, and units.
- Error responses are safe and actionable; no stack traces.
- Local-first default behaviour is unchanged.

**Risks:** Java/Maven environment; API/frontend drift; JSON size; MySQL credentials. Mitigate with the wrapper, a single documented contract, payload limits, and environment-driven configuration.

**Implementation status (2026-12-13):** backend code, migrations, and HTTP adapters are implemented and compile. Runtime migration/integration verification is blocked on MySQL credentials and (for Testcontainers) a running Docker daemon. Extensive tests are deferred to the dedicated testing phase.

**Engine note:** the core calculation engine originally planned for this slot was delivered early in the Phase 03 engine-first slice. Hand-vector tests, invariants, the validation matrix, golden fixtures, the engine-boundary lint rule, and the ≥ 90% coverage gate remain open; see the [Phase 03 report](phase-03-report.md).

---

### Phase 05 — Engine and gearbox modules
**Goal:** expose the two foundational static modules with excellent visualization.

**Deliverables**
- Engine page: torque/power curves, peak markers, RPM range, derived/user badge, model notes, data table, unit switching.
- Gearbox page: gear selector, readouts, multi-gear wheel-torque chart, traction limit, shift points, comparison table.
- Shared chart components: frame, axes, tooltip, reference lines, data table, empty/error states.
- Route registration and navigation reveal.
- Learn topics for torque/power and gearing (user-facing).
- Tests: chart data generation, gear selection, unit switching, a11y.

**Acceptance criteria**
- Every displayed value comes from the engine.
- Charts have summaries and tables.
- Keyboard gear selection and tooltip focus work.
- No re-animation on parameter changes.
- Learn content matches model reference.

**Risks:** dual-axis clarity; multi-gear chart clutter. Mitigate with direct labelling, limited series, and toggles.

---

### Phase 06 — Acceleration simulation
**Goal:** a credible, explainable acceleration module.

**Deliverables**
- RK4 solver with launch, shifts, traction cap + load transfer iteration, events, top speed.
- Convergence tests at 20/10/5 ms; traction/power/redline reference fixtures.
- Acceleration UI: instrument strip, run settings, chart modes (speed/accel/distance/forces), event table, limiting-factor callout, pin comparison.
- Stale/updating states, unreachable-target handling, model notes.
- Learn topic for acceleration and model limits.
- Route registration.

**Acceptance criteria**
- Event times and top speed converge within 1%.
- No stale result shown as current; no fabricated unreachable targets.
- Force chart and summary share the same result object.
- Traction/redline/power limiting cases tested and labelled.
- Full keyboard and screen-reader pass.

**Risks:** launch-model sensitivity; shift discontinuity bugs; performance. Mitigate with event-localized integration, fixtures, and profiling.

---

### Phase 07 — Braking simulation
**Goal:** compare stopping performance across surfaces, grades, speed, and reaction time.

**Deliverables**
- Braking module UI: inputs, metrics, distance/decel charts, surface comparison table.
- Reaction vs braking distance separation.
- Grade sign conventions and blocked cases.
- Chart and table alternatives.
- Learn topic for braking.

**Acceptance criteria**
- Hand vector V7 matches.
- `a_eff ≤ 0` returns a blocked explanation, not a number.
- Surface comparison uses the same speed/grade/reaction inputs.
- Keyboard and mobile checks pass.

**Risks:** conflating reaction and braking distance; sign errors. Mitigate with explicit labels and tests.

---

### Phase 08 — Fuel economy
**Goal:** a transparent steady-state fuel model with clearly labelled assumptions.

**Deliverables**
- Fuel inputs, BSFC presets, steady-state cruise, reference condition profiles, range, economy units.
- Economy-vs-speed chart, load-sensitivity panel, idle/zero-speed handling.
- CO₂ only with a documented, user-visible factor.
- Model notes and Learn topic.
- Tests: flow arithmetic, unit conversions, zero-speed, infeasible operating point.

**Acceptance criteria**
- V8 matches.
- No division by zero; unavailable values are `—`.
- Profiles are labelled as MOTTRIX reference profiles, not certified cycles.
- Gear strategy and BSFC assumptions are visible.

**Risks:** overstating realism; cycle complexity. Mitigate by defaulting to steady state and limiting profiles to documented, simple arrays.

---

### Phase 09 — Road and gradient simulation
**Goal:** make grade, resistance, and gradeability tangible.

**Deliverables**
- Road UI: grade slider (%/°), speed/gear, surface, force breakdown, gradeability, speed-on-grade, power required.
- Grade sweep chart; traction- vs power-limited callout.
- Downhill limitations note.
- Learn topic.

**Acceptance criteria**
- Force components sum to net within rounding.
- Grade conversion and sign conventions correct.
- No solution returns an explicit diagnostic.
- Reuses engine resistance/powertrain functions; no duplicated formulas.

**Risks:** gradeability solver edge cases. Mitigate with bracket checks and fixtures at ±30%, ±60%.

---

### Phase 10 — Backend hardening: presets, meta, OpenAPI, integration tests
**Goal:** close the backend contract after the Phase 04 core, without rebuilding it.

**Context:** the original Phase 10 backend build was executed early as Phase 04. This phase covers the items deliberately left out of that slice.

**Deliverables**
- Read-only presets table, seed migration, and `/api/v1/presets` endpoints; presets copy into a new vehicle.
- `/api/v1/meta` discovery endpoint for supported model versions, limits, and schema versions.
- OpenAPI 3.1 spec generation and checked-in API docs.
- Testcontainers integration tests; MockMvc web slices; service unit tests; Flyway from-zero and upgrade tests.
- Optional idempotency key for snapshot retries if observed in practice.
- Local/remote sync status design if the product moves beyond offline-tolerant local defaults.

**Acceptance criteria**
- `./mvnw verify` passes; migrations run cleanly on MySQL 8.0 from empty and previous schemas.
- Presets/meta contracts match the engine versions in use.
- Snapshot round-trip preserves full precision and version metadata.
- Error responses remain safe and actionable.
- No physics calculation in the backend.

**Risks:** API/frontend drift; migration compatibility; JSON size. Mitigate with contract fixtures, projections, and payload limits.

---

### Phase 11 — Advanced visualizations and UX
**Goal:** deepen the product without diluting the core.

**Deliverables (scope-controlled)**
- Pinned-run comparison workspace (max 3), saved run browsing, recompute-with-current-model.
- CSV/PNG export; full-workspace JSON export/import.
- Light theme complete and verified, if approved.
- Three.js only if a specific explanatory feature is designed and justified; lazy-loaded, 2D fallback.
- Learn content complete and searchable.
- Optional keyboard shortcuts and command palette only if they do not duplicate unclear navigation.

**Acceptance criteria**
- Every new feature has a user job and passes the same quality gates.
- No regression in initial bundle budget or core journeys.
- Comparison never implies identical methodology across engine versions.
- Light theme meets all contrast and state requirements.
- 3D has a fallback and does not run on low-power/reduced-motion configurations.

**Risks:** scope explosion. Mitigate by treating comparison/export as the required core and theme/3D as explicitly optional.

---

### Phase 12 — Testing, optimization, engineering validation
**Goal:** prove quality and honesty before release.

**Deliverables**
- E2E suite for primary journeys; cross-browser smoke.
- Accessibility audit and fixes; screen-reader review.
- Performance profiling and budget enforcement; bundle and chart optimization.
- Engineering validation report: three public reference vehicles, recorded deltas and conditions.
- Convergence, invariants, property tests; error-path review.
- Security review and dependency audit.
- Documentation consistency pass.

**Acceptance criteria**
- All release gates in [Quality Strategy §10](../engineering/quality-strategy.md#10-release-gates-phase-1213) met.
- No WCAG 2.2 AA blockers.
- Validation report documents limitations and does not overclaim.
- No critical/high dependency vulnerabilities without a documented mitigation.

**Risks:** late discovery of model error. Mitigate by continuous fixtures and by not deferring validation entirely to this phase.

---

### Phase 13 — Deployment and documentation
**Goal:** a reproducible, observable release.

**Deliverables**
- Static frontend deployment with SPA fallback and security headers.
- Backend container, MySQL, environment configuration, migration release step.
- Health checks, logs, metrics, backup/restore runbook.
- CI/CD pipeline and release checklist.
- Final README, user guide, model reference, API docs, deployment/runbook.
- Launch acceptance against all user journeys.

**Acceptance criteria**
- Clean deploy from repository to running system.
- Health checks and rollback/roll-forward procedure verified.
- Backups tested by restore.
- Documentation sufficient for a new maintainer to run the system.
- No secrets in the repository or client bundle.

**Risks:** environment drift, migration failure, DNS/TLS. Mitigate with staging rehearsal and migration checks.

---

## 5. Recommended adjustments to the brief’s sequence

These are technically justified and do not change the requested order of product modules.

1. **Introduce CI and accessibility gates in Phase 02, not Phase 12.** Retrofitting quality is more expensive and usually incomplete. Phase 12 remains the deep audit.
2. **Keep model documentation with each module.** Learn content and assumptions ship in Phases 05–09, not only Phase 13.
3. **Add engine versioning and golden fixtures in Phase 04.** Reproducibility must exist before saved runs.
4. **Do not port physics to Java in Phase 04 (or later).** The backend stores snapshots; duplicating physics now would create untested drift. A parity-tested port is a later, explicit decision.
5. **Treat light theme and Three.js as optional Phase 11 scope.** Recharts + SVG cover the required visualizations. 3D is adopted only when it explains something 2D cannot.
6. **Split Phase 08 if profiles grow.** Steady-state fuel is required; full custom drive cycles can move to Phase 11 without blocking the module.
7. **Fix the Java/Maven environment before the backend phase.** Done: Maven wrapper committed; Java 21 release target pinned.
8. **Relocate or exclude build folders from OneDrive before Phase 02.** This is a tooling risk with a cheap mitigation.

## 6. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Scope creep in UI polish | High | High | Phase gates, design system, explicit non-goals |
| Physics model errors discovered late | Medium | High | Hand vectors, convergence, continuous validation |
| Placeholder/fake data entering the product | Medium | High | Review rule: results only from engine envelopes |
| Overly complex state management | Medium | Medium | Local-first, Context + reducer, repository ports |
| Backend/frontend contract drift | Medium | Medium | API contract in docs, DTO fixtures, adapter tests |
| Accessibility regressions | Medium | High | Per-phase manual checks, component contracts |
| Chart performance/clutter | Medium | Medium | Downsampling, chart rules, lazy loading |
| OneDrive file locks | Medium | Medium | Exclude build folders / relocate |
| Java 26 local vs Java 21 CI | Low | Medium | Maven toolchain/release pin |
| MySQL/Testcontainers unavailable | Low | Medium | Docker prerequisite; documented setup |
| Schedule pressure compromises physics | Medium | High | Quality over speed; no phase without exit gate |

## 7. Open questions

These do not block Phase 02. Recommended defaults are stated; confirm only if you want a different direction.

| # | Question | Recommended default |
|---|---|---|
| 1 | Should v1 ship a light theme? | Dark-first; complete light theme in Phase 11 if quality allows. |
| 2 | Are accounts/cloud sync in v1? | No. Local-first; backend phase adds durable single-user storage. |
| 3 | Is Three.js required? | No. Adopt only for a specific explanatory feature in Phase 11. |
| 4 | Should presets use real car names? | No. Reference engineering baselines with transparent inputs. |
| 5 | Which deployment target? | Decide in Phase 13; Docker + managed MySQL + static CDN is the default plan. |
| 6 | Is internationalization required? | English UI and locale-aware number formatting only; no multi-language framework in v1. |
| 7 | Should saved runs be server-verified? | No in v1. Store snapshots with model version/hash; verification is a separate capability. |
| 8 | Relocate the workspace off OneDrive? | Recommended before Phase 02 to avoid file-lock/sync issues. |
| 9 | Accept optional advanced dynamics fields (wheelbase, CG height, axle share, inertia)? | Yes. They materially improve traction/acceleration validity and are hidden under Advanced. |

## 8. Immediate next step

**Deferred database verification, then Phase 10 hardening.** The garage, six simulator modules, snapshots, and local test suites are complete. Running Flyway/integration verification requires MySQL credentials or Docker; API-mode end-to-end smoke follows. Phase 10 covers `/meta`, persisted presets, and CI/a11y hardening. See the [Project Completion Report](project-completion-report.md).
