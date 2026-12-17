# MOTTRIX Documentation

This directory is the **source of truth** for product intent, architecture, engineering models, and design decisions. Code follows these documents; when reality forces a change, the document and an ADR are updated in the same change.

## Current state

| Item | Status |
|---|---|
| Phase | 03 engine-first slice + 04 backend/persistence implemented; garage UI and simulation UI pending |
| Application code | `frontend/` — React 19 shell, design tokens, UI primitives, local workspace foundation; `backend/` — Spring Boot API |
| Architecture | Phase 01 contracts implemented; engine call convention and sequencing deviations recorded in the Phase 03/04 reports |
| Design system | Tokens and core primitives implemented; advanced primitives ship with the features that need them |
| Simulation models | Engine core implemented (vehicle, curve, gearbox, acceleration, braking, fuel, road); tests/fixtures deferred |
| Workspace persistence | Repository ports with local and HTTP adapters; vehicle CRUD and run storage implemented; UI wiring pending |
| Open decisions | Listed at the end of [Roadmap](planning/roadmap.md#7-open-questions) |

## Reading paths

**New contributor**
1. [Product Brief](product/product-brief.md)
2. [System Architecture](architecture/system-architecture.md)
3. [Design System](design/design-system.md)
4. [Quality Strategy](engineering/quality-strategy.md)
5. [Roadmap](planning/roadmap.md)

**Frontend engineer joining at Phase 02**
1. [Frontend Architecture](architecture/frontend-architecture.md)
2. [Navigation & Routes](architecture/navigation-and-routes.md)
3. [Design System](design/design-system.md)
4. [UX Patterns](design/ux-patterns.md)

**Simulation engineer joining at Phase 03**
1. [Simulation Engine](architecture/simulation-engine.md)
2. [Vehicle Models](engineering/vehicle-models.md)
3. [Phase 03 Report](planning/phase-03-report.md)
4. [Quality Strategy](engineering/quality-strategy.md)

**Backend engineer joining at Phase 04**
1. [Backend Architecture](architecture/backend-architecture.md)
2. [Data Model](architecture/data-model.md)
3. [System Architecture](architecture/system-architecture.md)
4. [ADRs](decisions/architecture-decisions.md)

## Index

### Product
- [Product Brief](product/product-brief.md) — identity, users, scope, non-goals, success metrics, terminology.
- [User Journeys](product/user-journeys.md) — personas, first run, core workflows, edge cases, acceptance criteria.

### Architecture
- [System Architecture](architecture/system-architecture.md) — containers, boundaries, data flow, NFRs, environments.
- [Frontend Architecture](architecture/frontend-architecture.md) — stack, folder structure, state, persistence, charts, a11y, performance.
- [Backend Architecture](architecture/backend-architecture.md) — Spring Boot packages, API contract, validation, errors, testing.
- [Simulation Engine](architecture/simulation-engine.md) — purity rules, contracts, numerical strategy, determinism, parity.
- [Data Model](architecture/data-model.md) — ERD, tables, constraints, JSON snapshots, migrations.
- [Navigation & Routes](architecture/navigation-and-routes.md) — sitemap, routes, layouts, guards, responsive navigation.

### Design
- [Design System](design/design-system.md) — identity, color, type, spacing, radii, motion, components, chart styling.
- [UX Patterns](design/ux-patterns.md) — page anatomy, live simulation, validation, empty/loading/error states, responsive behavior, microcopy.

### Engineering
- [Vehicle Models](engineering/vehicle-models.md) — equations, sign conventions, assumptions, validation ranges, worked checks, references.
- [Quality Strategy](engineering/quality-strategy.md) — test pyramid, golden fixtures, CI, accessibility and performance gates, Definition of Done.

### Planning
- [Roadmap](planning/roadmap.md) — phase-by-phase deliverables, acceptance criteria, dependencies, risks, schedule adjustments.
- [Phase 01 Report](planning/phase-01-report.md) — what was delivered, validation performed, limitations, next step.
- [Phase 02 Report](planning/phase-02-report.md) — shell deliverables, verification results, deviations, limitations, next step.
- [Phase 03 Report](planning/phase-03-report.md) — engine-first slice: modules, calculations, public APIs, integration contract, limitations, remaining work.
- [Phase 04 Report](planning/phase-04-report.md) — backend/persistence: schema, API, validation, frontend adapters, verification, limitations.
- [Completion Audit](planning/project-completion-audit.md) — end-to-end workflow gap analysis and remediation summary.
- [Resume Progress Report](planning/resume-progress-report.md) — audit and work completed after the interrupted run.
- [Project Completion Report](planning/project-completion-report.md) — final verification results, blockers, and deployment readiness.
- [Final Deployment Readiness Report](planning/final-deployment-readiness-report.md) — production blockers, fixes, and READY/FIXED/BLOCKED/NOT VERIFIED classification.
- [Deployment Guide](deployment.md) — Vercel, Render, MySQL, GitHub, environment variables, and integration verification.

### Decisions
- [Architecture Decision Records](decisions/architecture-decisions.md) — seven accepted decisions with alternatives and consequences.

## Conventions

- **Units in documents:** SI unless labelled. UI display units are explicitly named.
- **Formulas:** use `code` for symbols and keep sign conventions next to the equation. Full derivations live in [Vehicle Models](engineering/vehicle-models.md).
- **Diagrams:** Mermaid, source-controlled, readable in GitHub and most IDEs.
- **Requirement language:** *Must* = release-blocking; *should* = expected unless a documented reason exists; *may* = optional.
- **Model changes:** any change to equations, constants, or result shape requires an engine version decision, regression fixtures, and a docs update.
- **ADR format:** Context → Decision → Consequences → Alternatives. Accepted ADRs are immutable; supersede rather than rewrite.
- **Links:** relative paths only. A `tools/check-docs.mjs` link checker is not implemented yet; run it once it lands.

## Document ownership

| Area | Owned by |
|---|---|
| Product scope and journeys | Product + design |
| System / frontend / backend architecture | Engineering lead |
| Engineering models and constants | Simulation engineering |
| Design system and UX patterns | Design |
| Roadmap and quality gates | Engineering lead |

## Phase status

| Phase | Scope | Status |
|---|---|---|
| 01 | Foundation, architecture, design system | **Complete** |
| 02 | App shell, navigation, core layouts | **Complete** |
| 03 | Vehicle configuration + engine | **Engine-first slice complete** — domain model + all calculation models; garage UI pending |
| 04 | Backend API + MySQL persistence + HTTP adapters | **Complete (implementation)** — runtime DB verification pending credentials |
| 05 | Engine + gearbox modules | Planned (models ready) |
| 06 | Acceleration simulation | Planned (model ready; fixtures pending) |
| 07 | Braking simulation | Planned (model ready) |
| 08 | Fuel economy | Planned (steady-state model ready) |
| 09 | Road and gradient simulation | Planned (model ready) |
| 10 | Backend hardening: presets, meta, OpenAPI, integration tests | Planned |
| 11 | Advanced visualization and UX | Planned |
| 12 | Testing, optimization, engineering validation | Planned |
| 13 | Deployment and documentation | Planned |
