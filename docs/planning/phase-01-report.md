# Phase 01 Completion Report

**Phase:** 01 — Product foundation, architecture, and design system
**Date:** 2026-12-12
**Status:** Complete
**Application code:** None, by design
**Next phase:** 02 — Application shell, navigation, and core layouts (awaiting approval)

---

## 1. Summary

Phase 01 establishes the complete specification for MOTTRIX before any application code is written. It defines what the product is, who it is for, how the system is structured, how the physics works, how the interface looks and behaves, how quality is enforced, and in what order the remaining twelve phases will be delivered.

The phase produced **17 Markdown documents** (16 before this report), about 5,600 lines / 43,500 words, seven architecture decision records, one ERD, and several dozen diagrams, tables, equations, and acceptance criteria. No `package.json`, no source directory, no build output, and no database schema exist yet. The workspace is not a Git repository.

The central rule carried through every document: **a number shown to a user must come from the engine, from a stated equation, with its assumptions and limits visible.** Nothing in Phase 01 creates a shortcut around that.

---

## 2. Requested deliverables

| # | Requested deliverable | Where it is delivered |
|---|---|---|
| 1 | Product architecture | [Product Brief](../product/product-brief.md), [User Journeys](../product/user-journeys.md) |
| 2 | Frontend architecture | [Frontend Architecture](../architecture/frontend-architecture.md) |
| 3 | Backend architecture | [Backend Architecture](../architecture/backend-architecture.md) |
| 4 | Simulation engine architecture | [Simulation Engine](../architecture/simulation-engine.md), [Vehicle Models](../engineering/vehicle-models.md) |
| 5 | Database planning and ERD | [Data Model](../architecture/data-model.md) |
| 6 | Navigation structure | [Navigation & Routes](../architecture/navigation-and-routes.md) |
| 7 | User journeys | [User Journeys](../product/user-journeys.md) |
| 8 | Design system | [Design System](../design/design-system.md), [UX Patterns](../design/ux-patterns.md) |
| 9 | Folder structure | [Frontend Architecture §3](../architecture/frontend-architecture.md#3-directory-structure), [Backend Architecture §3](../architecture/backend-architecture.md#3-package-layout), [Simulation Engine §2](../architecture/simulation-engine.md#2-layer-structure) |
| 10 | Phase-by-phase plan | [Roadmap](../planning/roadmap.md) |
| 11 | Decision record | [ADRs](../decisions/architecture-decisions.md) |

The nine requested deliverable areas are covered; frontend and backend architecture are separate documents, and the ADR set plus this report are added because they prevent later ambiguity and make the reasoning reviewable.

---

## 3. Repository contents

```
AutoDynamics/
├── README.md
├── docs/
│   ├── README.md
│   ├── product/
│   │   ├── product-brief.md
│   │   └── user-journeys.md
│   ├── architecture/
│   │   ├── system-architecture.md
│   │   ├── frontend-architecture.md
│   │   ├── backend-architecture.md
│   │   ├── simulation-engine.md
│   │   ├── data-model.md
│   │   └── navigation-and-routes.md
│   ├── design/
│   │   ├── design-system.md
│   │   └── ux-patterns.md
│   ├── engineering/
│   │   ├── vehicle-models.md
│   │   └── quality-strategy.md
│   ├── planning/
│   │   ├── roadmap.md
│   │   └── phase-01-report.md
│   └── decisions/
│       └── architecture-decisions.md
```

| Document | Lines | Contents |
|---|---:|---|
| `README.md` | 98 | Product overview, stack, environment snapshot, docs index, disclaimer |
| `docs/README.md` | 108 | Documentation index, reading paths, conventions, phase status |
| `product/product-brief.md` | 199 | Identity, users, jobs, scope, non-goals, principles, success criteria, terminology |
| `product/user-journeys.md` | 331 | Personas, first run, six simulation journeys plus Learn, comparison, recovery, acceptance criteria |
| `architecture/system-architecture.md` | 261 | Containers, responsibilities, data flows, boundaries, NFRs, toolchain, deployment, evolution |
| `architecture/frontend-architecture.md` | 342 | Folder structure, module boundaries, routing, state, persistence, forms, charts, a11y, performance |
| `architecture/backend-architecture.md` | 400 | Package layout, endpoints, DTOs, validation, Problem Details, persistence, security, testing |
| `architecture/simulation-engine.md` | 431 | Purity rules, API contracts, normalized vehicle, solvers, determinism, parity, extension points |
| `architecture/data-model.md` | 379 | ERD, table definitions, DDL sketch, migrations, local-vs-server persistence, lifecycle |
| `architecture/navigation-and-routes.md` | 269 | IA, route table, layout grid, navigation behaviour, guards, responsive rules, DoD |
| `design/design-system.md` | 648 | Brand, colour, type, spacing, geometry, motion, icons, 19 component specs, chart style, token contract |
| `design/ux-patterns.md` | 282 | Page archetypes, live simulation, validation, feedback states, units, microcopy, keyboard, anti-patterns |
| `engineering/vehicle-models.md` | 670 | Equations, sign conventions, assumptions, validation ranges, unit conversions, V1–V10 hand checks, references |
| `engineering/quality-strategy.md` | 245 | Test pyramid, invariants, convergence, golden fixtures, coverage, CI, accessibility, performance, DoD |
| `planning/roadmap.md` | 396 | Sequencing, dependency graph, 13 phase specifications, risks, open questions |
| `planning/phase-01-report.md` | 336 | This report: deliverables, decisions, validation, limitations, next phase |
| `decisions/architecture-decisions.md` | 204 | ADR-001 to ADR-007 with context, decision, consequences, alternatives |

---

## 4. Key decisions

| ADR | Decision | Consequence |
|---|---|---|
| [ADR-001](../decisions/architecture-decisions.md#adr-001--typescript-owns-interactive-simulation) | TypeScript owns interactive simulation | One physics implementation; fast local feedback; backend does not recompute |
| [ADR-002](../decisions/architecture-decisions.md#adr-002--local-first-state-with-repository-ports) | Local-first state behind repository ports | Product works offline and before the backend exists; API swap stays contained |
| [ADR-003](../decisions/architecture-decisions.md#adr-003--dark-first-instrument-grade-identity) | Dark-first “Instrument Grade” identity | Strong, coherent brand; light theme deferred until fully verified |
| [ADR-004](../decisions/architecture-decisions.md#adr-004--recharts-first-threejs-only-with-a-job) | Recharts first; Three.js only for a real explanatory job | Smaller bundle, faster delivery, consistent accessible charts |
| [ADR-005](../decisions/architecture-decisions.md#adr-005--backend-persists-it-does-not-recompute) | Backend persists snapshots, does not recalculate | No second, untested physics implementation; honest “client-computed” labelling |
| [ADR-006](../decisions/architecture-decisions.md#adr-006--toolchain-and-version-baseline) | Pinned modern toolchain; Java 21 bytecode; Maven Wrapper | Current stack with portability; wrapper required because Maven is absent |
| [ADR-007](../decisions/architecture-decisions.md#adr-007--model-transparency-contract) | Every result carries version, assumptions, diagnostics, inputs | Trust, reproducibility, testable contracts |

Two decisions deserve emphasis because they shape the whole build:

1. **The engine is pure TypeScript and UI-independent.** It lives in `frontend/src/engine`, imports no React or browser API, and is tested directly in Vitest/Node. This is a hard dependency rule, not a preference.
2. **Silence is a defect.** Derived curves are labelled `DERIVED`; warnings are specific; unavailable values are `—`; stale results are visibly stale. There is no path in the specification where a plausible-looking number is invented.

---

## 5. Environment verification

Observed on the development machine on 2026-12-12:

| Tool | Version | Implication |
|---|---|---|
| Node.js | 22.14.0 | Satisfies Vite 8 and Vitest 5 |
| npm | 10.9.2 | Sufficient for the frontend |
| Java | 26.0.1 | Within Spring Boot 4.2’s supported range; backend still targets Java 21 bytecode |
| Maven | **not installed** | Backend must ship and use `mvnw`/`mvnw.cmd` |
| MySQL | 8.0.46 | Compatible with the planned schema and `CHECK` constraints |
| Git | 2.53.0 | Available; workspace is **not** a repository yet |

Registry versions recorded in [ADR-006](../decisions/architecture-decisions.md#adr-006--toolchain-and-version-baseline): React 19.3.1, TypeScript 7.0.2, Vite 8.4.2, Recharts 3.11.3, Vitest 5.1.2, React Testing Library 16.3.3, React Router 7.18.7, Three.js 0.187.0, Spring Boot 4.2.0.

**Environment risks carried into Phase 02:**

- The workspace is inside **OneDrive**. `node_modules/` and later Maven `target/` can cause sync churn and file locks. Recommended mitigation before scaffolding: exclude build folders from sync or relocate the repository to a non-synced path.
- No Git history exists. Phase 02 should begin with `git init` and an initial commit of the documentation.
- TypeScript 7 and Vite 8 are recent majors. ESLint/plugin compatibility must be checked at scaffold time rather than assumed.

---

## 6. Validation performed

### 6.1 Documentation integrity check — run

An ad-hoc Node script (in the approved temporary directory, not committed) scanned all Markdown files for relative links, anchors, and unbalanced code fences.

| Check | Result |
|---|---|
| Markdown files scanned | 16 |
| Relative file links checked | 80 |
| Anchor links checked | 20 |
| Missing files | 2 — both were the not-yet-written Phase 01 report (now created) |
| Invalid anchors | 1 — `#open-questions` corrected to `#7-open-questions` |
| Unbalanced code fences | 0 |

The check was re-run after the report and anchor fix; final result is reported in §11.

### 6.2 Numerical verification of hand-check vectors — run

The worked vectors in [Vehicle Models §13](../engineering/vehicle-models.md#13-worked-hand-check-vectors) were recomputed independently in Node during Phase 01. Representative outputs:

| Vector | Expected | Recomputed |
|---|---|---|
| V1 power at 300 N·m / 5,000 rpm | 157.08 kW | 157.0796 kW |
| V2 wheel torque / tractive force | 4,115.16 N·m / 12,859.9 N | 4,115.16 N·m / 12,859.88 N |
| V3 speed at redline in first gear | 52.59 km/h | 52.592 km/h |
| V4 effective mass | 1,992.77 kg | 1,992.771 kg |
| V5 drag at 30 m/s | 388.08 N | 388.08 N |
| V6 5% grade force / wheel power at 100 km/h | 734.58 N / 33.73 kW | 734.58 N / 33.728 kW |
| V7 braking 100–0, μ 0.90, 1 s reaction | 43.71 m + 27.78 m = 71.49 m | 43.712 m + 27.778 m = 71.490 m |
| V7 5% downhill / uphill braking distance | 46.34 m / 41.46 m | 46.341 m / 41.463 m |
| V8 fuel flow / economy | 5.83 L/h / 5.83 L/100 km | 5.834 L/h / 5.834 L/100 km |
| V9 static rear traction limit | 6,531.2 N | 6,531.23 N |
| V10 implied torque at 280 kW / 6,500 rpm | 411.35 N·m | 411.354 N·m |

These confirm arithmetic and formula transcription. They do **not** validate the full acceleration solver, which does not exist yet and will be validated in Phases 04 and 06.

### 6.3 Colour-contrast verification — run

WCAG 2.x relative-luminance ratios for the principal token pairs:

| Pair | Ratio | Requirement |
|---|---:|---|
| Primary text on background | 17.93:1 | ≥ 4.5:1 |
| Secondary text on surface-1 | 9.28:1 | ≥ 4.5:1 |
| Tertiary text on surface-1 | 4.96:1 | ≥ 4.5:1 |
| Accent on background | 6.28:1 | ≥ 3:1 UI / ≥ 4.5:1 text |
| On-accent (near-black) on accent | 6.28:1 | ≥ 4.5:1 |
| White on accent | **3.12:1** | **fails body text** — prohibited |
| Focus ring on background | 10.49:1 | ≥ 3:1 |
| Danger on background | 5.91:1 | ≥ 4.5:1 |
| Warning on background | 10.02:1 | ≥ 4.5:1 |
| Success on background | 9.30:1 | ≥ 4.5:1 |
| Light-theme tertiary on white | 5.22:1 | ≥ 4.5:1 |
| Light-theme accent on white | 5.05:1 | ≥ 4.5:1 |

The white-on-orange failure is why primary buttons use `--color-on-accent` (near-black). This rule is stated explicitly in the design system and must be enforced in review.

### 6.4 Checks not performed — and why

| Check | Status | Reason |
|---|---|---|
| `npm run lint` / `typecheck` / `test` / `build` | Not run | No application code or package manifest exists |
| Vitest / RTL / JUnit suites | Not run | Tests begin Phase 02 (frontend) and Phase 04/10 (engine/backend) |
| Maven build / Flyway migration | Not run | Backend and schema are Phase 10 |
| Mermaid rendering | Not run | No Mermaid renderer available in this environment; diagrams were reviewed as source only |
| Browser / responsive screenshots | Not run | No UI exists |
| Screen-reader testing | Not run | No UI exists |
| MySQL schema execution | Not run | DDL is a design sketch, not a migration |

No claim is made that the product builds or that tests pass. The only executed checks are the documentation scan, the numerical recomputation, the contrast calculation, and the environment/version inspection described above.

---

## 7. Correction log

Reviewing the documents against each other surfaced and fixed the following inconsistencies:

1. **Braking sign convention.** The simulation-engine summary used `a_eff = μg cosθ − g sinθ` with a confusing grade comment; corrected to `+ g sinθ` for positive (uphill) grade, matching [Vehicle Models §7.1](../engineering/vehicle-models.md#71-equations).
2. **Traction iteration tolerance.** Simulation-engine said “2–4 iterations, tolerance 1e-3”; vehicle-models said up to 10 iterations at `1e-4`. Unified to the vehicle-models rule and linked the authoritative section.
3. **Tire size fields.** The backend vehicle example carried `frontTireWidthMm`, `aspect`, and `rimDiameterIn`, which the data model does not store and the engine does not use. Removed to prevent an unused, misleading API field.
4. **Breadcrumb behaviour.** The navigation document contained an unresolved internal debate about linking the vehicle name. Replaced with a definite rule: Garage links, vehicle name is plain text, current page is `aria-current="page"`.
5. **Broken anchor.** `docs/README.md` linked to `#open-questions`; corrected to `#7-open-questions`.
6. **Duplicate/contradictory tire data.** Confirmed the engine takes rolling radius and inertia only; tire dimensions are not modelled and are not persisted.

---

## 8. Requirements traceability

### 8.1 Stack

| Required | Decision | Evidence |
|---|---|---|
| React 19, TypeScript, Vite, CSS | Pinned, CSS Modules + custom properties | [ADR-006](../decisions/architecture-decisions.md#adr-006--toolchain-and-version-baseline), [Frontend §9](../architecture/frontend-architecture.md#9-styling) |
| Recharts, Three.js when useful | Recharts primary; Three.js conditional, not installed | [ADR-004](../decisions/architecture-decisions.md#adr-004--recharts-first-threejs-only-with-a-job) |
| Java, Spring Boot, JPA, REST, Bean Validation, MySQL | Specified with package layout and endpoint contract | [Backend Architecture](../architecture/backend-architecture.md) |
| JUnit 5, Mockito, Vitest, RTL | Specified with scope per layer | [Quality Strategy §2](../engineering/quality-strategy.md#2-test-pyramid) |
| Maven, npm | npm for frontend; Maven Wrapper mandated | [ADR-006](../decisions/architecture-decisions.md#adr-006--toolchain-and-version-baseline) |

### 8.2 Quality mandates

| Mandate | How it is enforced by specification |
|---|---|
| Real equations, SI internally | [Vehicle Models](../engineering/vehicle-models.md), [Simulation Engine §1](../architecture/simulation-engine.md#1-non-negotiable-rules) |
| Never fake results | Result envelopes, diagnostics, `—` for unavailable, no sample data | 
| Document assumptions and limits | [ADR-007](../decisions/architecture-decisions.md#adr-007--model-transparency-contract), model-notes pattern |
| Premium, non-generic UI | [Design System](../design/design-system.md), [UX Patterns](../design/ux-patterns.md) |
| Desktop-first but responsive and accessible | Breakpoints, drawer/sheet rules, WCAG 2.2 AA contract |

### 8.3 Phase plan

All 13 phases have a goal, deliverables, acceptance criteria, dependencies, and risks in [Roadmap §4](../planning/roadmap.md#4-phase-details). The sequence was adjusted in seven documented, technically justified ways ([Roadmap §5](../planning/roadmap.md#5-recommended-adjustments-to-the-briefs-sequence)), without changing the requested module order.

---

## 9. Limitations of Phase 01

1. **Specification, not proof.** The architecture has not been exercised by code. Integration problems will appear in Phase 02 and later; the documents are the starting contract, not a guarantee.
2. **Physics is unvalidated.** Equations and hand vectors are checked, but no simulated vehicle has been compared with measured data. That is Phase 12 work, and the model’s accuracy is deliberately not claimed.
3. **Derived torque curve is an approximation.** Its anchor factors (0.55, 0.85, 0.95) are versioned engineering defaults, not measurements. Users needing fidelity must supply a curve.
4. **BSFC shape is assumed.** The fuel model documents a smooth approximation and must not be presented as a measured engine map.
5. **No tire slip dynamics.** The acceleration model uses a force cap with load transfer, not a slip-ratio tire model. Launch wheelspin cannot be predicted.
6. **Backend does not verify results.** Saved runs are client-computed snapshots. This is honest but means server-side trust is out of scope for v1.
7. **Single-user.** No accounts, sharing, or sync. Ownership is a designed migration, not an implemented feature.
8. **Light theme and 3D are deferred.** Tokens exist for light mode; neither is exposed until fully verified.
9. **No CI, no Git history, no lockfiles.** These begin in Phase 02.
10. **Mermaid diagrams are unrendered.** Syntax was written carefully but not validated by a renderer in this environment.
11. **OneDrive and missing Maven** remain environmental risks, not solved by documentation.

---

## 10. Phase 01 Definition of Done

- [x] All requested deliverables covered by a document.
- [x] Product scope and non-goals stated.
- [x] Personas and end-to-end journeys defined with acceptance criteria.
- [x] System, frontend, backend, engine, and data architectures specified.
- [x] ERD and MySQL table design with constraints and migrations.
- [x] Navigation structure and route contract defined.
- [x] Design system with tokens, components, charts, motion, and accessibility.
- [x] UX behaviour for live simulation, validation, empty/loading/error/stale states.
- [x] Equations, sign conventions, constants, assumptions, validation ranges, and hand vectors.
- [x] Quality strategy, coverage targets, CI gates, and Definition of Done.
- [x] 13-phase roadmap with exit gates, dependencies, and risks.
- [x] Architecture decisions recorded with alternatives.
- [x] Environment inspected and versions verified.
- [x] Relative links, anchors, and code fences validated.
- [x] No application code, scaffold, or Phase 02 work created.
- [x] Limitations stated without overclaiming.
- [ ] User approval to begin Phase 02 — **pending**.

---

## 11. Final documentation check

After creating this report and correcting the anchor, the link checker was re-run:

```
Markdown files scanned: 17
File links checked: 119
Anchor links checked: 42
RESULT: all relative links, anchors, and code fences valid.
```

This confirms internal consistency of paths and anchors. It does not validate prose, equations, or Mermaid rendering.

---

## 12. Recommended next phase

**Phase 02 — Application shell, navigation, and core layouts.**

### Pre-flight actions (before scaffolding)

1. Decide whether to relocate the repository outside OneDrive or exclude `node_modules/`, `dist/`, and later `target/` from sync. This is the cheapest way to avoid file-lock failures.
2. Initialise Git and commit the Phase 01 documentation as the baseline.
3. Confirm the three open defaults that affect Phase 02:
   - dark-first only (no theme toggle yet),
   - no Three.js dependency,
   - local-first storage, no auth.
4. Scaffold with the pinned versions and verify peer compatibility immediately (TypeScript 7 + Vite 8 + ESLint plugins).

### Scope

- Vite + React 19 + TypeScript strict, ESLint/Prettier, Vitest/RTL.
- Design tokens, base CSS, self-hosted fonts, reduced motion.
- The specified UI primitives, built and tested.
- App shell: sidebar, topbar, vehicle chip, responsive drawer, skip link, focus management.
- Routes for Cockpit (empty state), Garage shell, Learn shell, Settings, and not-found.
- Repository port plus local adapter skeleton; navigation config that hides unreleased modules.
- Frontend CI (lint, typecheck, test, build) and a committed docs link checker.
- No simulation pages, no charts with fake data, no dead controls.

### Exit gate

`npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` pass; the shell is usable at 360–1920 px; keyboard and screen-reader smoke tests pass; initial JS ≤ 180 kB gzip; CI green; no placeholder results.

---

## 13. Status

Phase 01 is complete. No further work has been started. Phase 02 will not begin until explicitly instructed.
