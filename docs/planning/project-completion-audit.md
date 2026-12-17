# MOTTRIX Project Completion Audit

**Date:** 2026-12-14
**Scope:** Repository state after Phase 04 (engine, backend persistence, frontend repository ports).
**Method:** Read-only inspection of every route, page, component, engine export, repository port/adapter, backend endpoint, and configuration file, followed by targeted verification commands.
**Canonical references:** [ADR-001…ADR-007](../decisions/), [Roadmap](roadmap.md), [Phase 03 report](phase-03-report.md), [Phase 04 report](phase-04-report.md).

This audit answers one question: **can a user complete the documented workflow in the running application?** It records what exists, what is missing, what is broken, and what could not be verified in this environment. It does not restate the architecture.

---

## 1. Required end-to-end workflow

The product requires:

1. Select or create a vehicle.
2. Select one of six simulation modules.
3. Enter module parameters.
4. Validate the parameters.
5. Run the canonical TypeScript engine.
6. Display real numerical results.
7. Display interactive charts.
8. Inspect assumptions, diagnostics, warnings, units, and exact inputs.
9. Persist the result as an immutable snapshot.
10. Reopen a saved snapshot and reproduce its inputs and envelope.

| Step | Status before remediation | Evidence |
|---|---|---|
| 1. Select/create vehicle | **Partial** | `GaragePage` lists and activates vehicles; `NewVehiclePage` and `EditVehiclePage` are static placeholders; clone/delete/view are absent. |
| 2. Select module | **Met** | Six routes `/vehicles/:id/:moduleKey`; navigation and dashboard link to them. |
| 3. Enter parameters | **Missing** | `ModuleBriefPage` renders module education only; no inputs. |
| 4. Validate parameters | **Missing** | No parameter form or validation surface. |
| 5. Run engine | **Missing** | No route calls `runAcceleration`, `runBraking`, `runFuel`, `runRoad`, `analyzeGearbox`, or curve evaluation. |
| 6. Numerical results | **Missing** | `ModuleBriefPage` states “No result is computed yet”. |
| 7. Interactive charts | **Missing** | Recharts is not installed; no chart components exist. |
| 8. Assumptions/diagnostics/units | **Partial** | Envelope contract exists in the engine; no UI renders it. |
| 9. Persist snapshot | **Missing** | Repository port `SimulationRunRepository.save` exists; no caller. |
| 10. Reopen snapshot | **Missing** | `SavedRunsPage` shows counts and a placeholder list; no `GET /runs/:id` UI. |

---

## 2. Checklist

### 2.1 Foundation and documentation — Completed

- [x] Vite 8 + React 19.3.1 + TypeScript 7 tooling pinned; strict compiler settings.
- [x] Design tokens, typography, dark-first shell, sidebar, topbar, breadcrumbs, focus states.
- [x] UI primitives: buttons, links, fields, panels, dialogs, tooltips, notices, empty/loading states, badges, metric strip.
- [x] Routing shell and not-found handling.
- [x] ADR set, architecture docs, design system, engineering docs, roadmap, phase reports.
- [x] Preferences (unit system, motion) persisted through a repository port.

### 2.2 Vehicle model and engine — Completed

- [x] Pure TypeScript engine with no React/DOM/storage/clock/random dependency.
- [x] `VehicleConfig` validation with field-scoped diagnostics, normalization, derived/user torque curves, and assumptions.
- [x] Solvers: acceleration, braking, fuel, road, gearbox.
- [x] Reference presets (three fictional vehicles).
- [x] Result envelope preserves simulation id, engine/model versions, exact inputs, assumptions, diagnostics, warnings, units.
- [ ] Dedicated Engine Performance envelope. The `ENGINE_CURVE` module and model version exist, but no public solver returns an `ENGINE_CURVE` envelope. The curve is only reachable through `normalizeVehicle`, whose envelope model is `VEHICLE` and which the backend intentionally rejects as a snapshot. **Gap.**

### 2.3 Backend persistence — Implemented, runtime unverified

- [x] Spring Boot 4.2 / Java 21 target, Maven Wrapper, Flyway, MySQL 8 configuration, Compose file.
- [x] Vehicle CRUD, paged search/sort, clone, stale-version conflict.
- [x] Immutable snapshot save/get/list/delete; duplicate simulation id rejected.
- [x] Validation, Problem Details, request limits, CORS, no credentials committed.
- [ ] Migrations and API runtime against MySQL. **Not verified** — local `root` password unknown and Docker daemon unavailable.
- [ ] Automated backend tests. **Missing.**

### 2.4 Frontend data layer — Completed

- [x] Ports: `VehicleRepository`, `SimulationRunRepository`, `WorkspaceRepository`.
- [x] Local adapters backed by the versioned `mottrix.workspace.v1` document.
- [x] HTTP adapters with runtime mapping and typed errors.
- [x] Bundle selection by `VITE_DATA_SOURCE`; components do not call `fetch` or `localStorage`.
- [x] Application-side ids and hashes.
- [ ] UI consumers for the vehicle/simulation ports. **Missing.**

### 2.5 Garage — Partial

- [x] List stored vehicles, search by name, set active vehicle, module deep links.
- [x] Empty, loading, corrupt-document, and search-miss states.
- [x] Engine validation runs inside local create/update/clone.
- [ ] Create vehicle form. `NewVehiclePage` is a four-step static explanation.
- [ ] Edit vehicle form. `EditVehiclePage` resolves the record but renders “editor implemented in Phase 03” copy.
- [ ] View a readable vehicle specification.
- [ ] Clone with confirmation and navigation.
- [ ] Delete with confirmation and cascade messaging.
- [ ] Preset-based creation.
- [ ] Field-level errors, unit labels, tooltips, unsaved-change guard, error summary.
- [ ] Version-aware conflict handling in the UI.
- [x] Search (name/identifier) — local filtering only; server paging exists but is unused.

### 2.6 Simulation modules — Missing

All six routes render `ModuleBriefPage`, which explicitly says the brief is not a simulator.

- [ ] Engine Performance workspace and curve chart.
- [ ] Gearbox workspace and per-gear table/chart.
- [ ] Acceleration workspace, targets, events, trace chart.
- [ ] Braking workspace, distance vs speed, deceleration trace.
- [ ] Fuel workspace, cruise metrics, speed sweep, journey.
- [ ] Road workspace, resistance split, grade sweep, gradeability.
- [ ] Shared workflow: vehicle context, parameters, validation, run, stale-result handling, loading/error/empty states.
- [ ] Results: real numbers, unit labels, assumptions, diagnostics, warnings, exact inputs.
- [ ] Save snapshot action and confirmation.
- [ ] Charts installed and wired to the engine results.

### 2.7 Saved runs — Missing

- [x] `SavedRunsPage` counts snapshots and shows storage.
- [ ] Real run list with filter by module/vehicle.
- [ ] Run detail page rendering the stored envelope verbatim.
- [ ] Delete snapshot with confirmation.
- [ ] Reproduction guidance (versions, input hash, schema version).

### 2.8 Dashboard — Partial

- [x] Workspace summary, active vehicle, getting-started guidance, module links.
- [ ] Recent runs from the repository.
- [ ] Active-vehicle module launch from the cockpit is indirect (module cards link to briefs, not a running workspace).

---

## 3. Defects and risks found during the audit

1. **Dead-end primary workflow.** Every module link ends on a page that cannot compute anything. This is the single largest completion gap.
2. **Placeholder copy presented as product state.** Garage and config pages describe future phases (“implemented in Phase 03”, “arrives in Phase 03”, “creation is implemented in Phase 03”). These statements are now false because Phase 03 and Phase 04 are complete.
3. **Backend rejects `VEHICLE` envelopes**, so the only available engine envelope (normalization) cannot be persisted. Engine Performance needs its own model envelope before it can save snapshots.
4. **No UI path to delete or clone**, although both adapters support them. Users cannot recover from a mistaken record.
5. **No stale-result protection.** Once parameters exist, a result must be marked stale when any input changes; otherwise the UI would imply a result belongs to different inputs.
6. **HTTP mode has no visible health or failure surface.** Vehicle and run pages only read the workspace summary; HTTP errors on create/update/snapshot save would not be surfaced without explicit handling.
7. **No test coverage for forms, simulations, or snapshot round-trips.** Existing tests cover the shell, workspace repository, formatting, and dialog behavior.
8. **Bundle budget.** Adding Recharts and six result surfaces will grow the bundle; gzip must stay within the documented 180 kB budget or the roadmap budget must be revised explicitly.
9. **Pinned versions.** Recharts must be pinned exactly like the rest of the stack; no caret ranges.

---

## 4. Environment-only items not verified

| Item | Reason | Consequence |
|---|---|---|
| Flyway migration against MySQL | Local `root` credentials unknown; `ERROR 1045 (28000)` | Schema/DDL unexercised at runtime |
| Spring Boot API against MySQL | Same | HTTP adapters untested against the live server |
| Testcontainers integration | Docker daemon unavailable | No repository/persistence integration proof |
| Cross-browser rendering | Single local environment | Visual verification limited to jsdom and build output |

These are environment blockers, not code omissions. They must be re-run where MySQL and Docker are available.

---

## 5. Remediation delivered in this slice

The following work was implemented after the audit above. Details, commands, and residual risks are recorded in [Project Completion Report](project-completion-report.md).

| Gap | Remediation |
|---|---|
| No Engine Performance envelope | Added canonical `runEngineCurve` model returning an `ENGINE_CURVE` envelope. |
| No vehicle forms | Shared, grouped, unit-aware form with error summary and unsaved-change guard; create from preset or blank; edit with version conflict handling. |
| No view/clone/delete | Vehicle detail route; clone and delete with confirmations; active-vehicle selection retained. |
| No simulation workspaces | Six module workspaces wired to the canonical engine, with parameter validation, stale-result handling, real metrics, charts, assumptions, diagnostics, units, exact inputs, and snapshot save. |
| No saved-run detail | Run list and detail route rendering the stored envelope verbatim; delete with confirmation. |
| No charts | Pinned Recharts integration with accessible chart frames and data tables. |
| Placeholder copy | Removed from garage, config, and module surfaces. |
| No tests | Added form, engine-curve, simulation, and snapshot repository tests; full frontend verification run. |

---

## 6. Remaining work after this slice

1. Execute Flyway and API verification against MySQL; run Testcontainers suites.
2. Add backend automated tests (Phase 10).
3. Add `/meta` and persisted presets (Phase 10).
4. Decide local/remote sync or migration policy.
5. Cross-browser and assistive-technology verification (Phase 11/12).
6. Re-check the bundle budget after the Recharts addition.

---

**Verdict before remediation:** the foundation, engine, and persistence adapters were complete, but the product’s primary workflow was not executable and three core surfaces were placeholders. After remediation, the local and HTTP workflows are executable through the repository ports; runtime database verification remains environment-blocked.
