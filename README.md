# MOTTRIX

**Understand the Physics. Experience the Performance.**

MOTTRIX is an automotive performance and vehicle-dynamics workbench. It lets engineers, students, and enthusiasts configure a vehicle, vary its mechanical parameters, run physically grounded simulations, and see exactly which forces produced the result.

> **Status — product workflow complete; runtime database verification outstanding.**
> The repository contains the pure TypeScript simulation engine, a working Vehicle Garage and six
> engine-driven simulator modules, Recharts visualizations, immutable snapshot save/replay, and a
> Spring Boot + MySQL persistence API behind local/HTTP repository ports. Frontend and backend test
> suites pass locally. Live MySQL/Flyway verification is blocked by missing credentials/Docker; see the
> [Project Completion Report](docs/planning/project-completion-report.md) and
> [Resume Progress Report](docs/planning/resume-progress-report.md).

---

## What MOTTRIX is

| | |
|---|---|
| **Category** | Automotive performance & dynamics simulation platform |
| **Primary users** | Mechanical engineering students, automotive enthusiasts, engineering professionals |
| **Core loop** | Configure vehicle → change a parameter → simulate → understand the physics → compare |
| **Product promise** | Every number is traceable to an equation, an assumption, and a valid input range |

MOTTRIX is deliberately **not** a generic dashboard, a collection of disconnected calculators, or a styling exercise. It is a single instrument: one active vehicle, six simulation modules, a reference library, and one consistent model layer.

## Planned modules

| # | Module | Questions it answers |
|---|---|---|
| 01 | **Engine** | How do torque and power build across RPM? Where is the useful band? |
| 02 | **Gearbox** | How does ratio selection convert crank torque into wheel force and speed? |
| 03 | **Acceleration** | What do 0–60, 0–100, and top speed look like — and what limits them? |
| 04 | **Braking** | How do speed, surface grip, grade, and reaction time change stopping distance? |
| 05 | **Fuel** | What fuel flow and economy follow from a given operating point or driving condition? |
| 06 | **Road** | How do grade, drag, and rolling resistance reshape performance? |
| 07 | **Learn** | What do the equations assume, and where do they stop being valid? |

## Stack

| Layer | Technology | Baseline verified 2026-12-12 |
|---|---|---|
| UI | React + TypeScript + Vite | React 19.3.1, TypeScript 7.0.2, Vite 8.4.2 |
| Charts | Recharts | 3.11.3 — installed once the first chart exists (Phase 05+) |
| 3D (conditional) | Three.js | 0.187.0 — deferred until it explains something better than 2D |
| Simulation | Pure TypeScript engine | UI-independent, deterministic; implemented Phase 03, tests deferred |
| API | Java + Spring Boot | Spring Boot 4.2.0, Java 21 LTS target |
| Persistence | Spring Data JPA + MySQL | MySQL 8.0+ |
| Tests | Vitest + RTL / JUnit 5 + Mockito | Vitest 5.1.2, Testing Library 16.3.3 |

Exact versions are pinned in lockfiles at scaffold time. See [ADR-006](docs/decisions/architecture-decisions.md#adr-006--toolchain-and-version-baseline).

## Repository layout

```
MOTTRIX/
├── docs/                # Product, architecture, design, engineering, decisions, planning
├── frontend/            # React application + pure simulation engine
├── backend/             # Spring Boot persistence API + Flyway migrations
├── contracts/golden/    # Language-neutral simulation fixtures (validation phase)
└── tools/               # Small repo maintenance scripts
```

The engine lives inside the frontend for v1 but is isolated by a hard dependency rule: **it may not import React, the router, browser APIs, or services.** See [Simulation Engine Architecture](docs/architecture/simulation-engine.md). Public exports are in `frontend/src/engine/index.ts`.

## Running the frontend

Requires Node.js ≥ 22.12 (verified on 22.14.0).

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run typecheck` | Strict TypeScript check for app and tooling configs |
| `npm run lint` | ESLint (flat config, React Hooks + TypeScript rules) |
| `npm run test` | Vitest + React Testing Library suite |
| `npm run build` | Typecheck, then production build into `dist/` |
| `npm run preview` | Serve the production build locally |

Routes: `/` (overview), `/garage`, `/garage/new`, `/vehicles/:vehicleId/edit`, `/vehicles/:vehicleId/{engine,gearbox,acceleration,braking,fuel,road}`, `/simulations`, `/runs`, `/learn`, `/learn/:slug`, `/settings`, and a catch-all not-found page. Module routes render an honest module brief; they never display invented results.

State is local-first and sits behind repository ports (`WorkspaceRepository`, `VehicleRepository`, `SimulationRunRepository`), so React components never touch `localStorage` or `fetch` directly. The default bundle reads and writes a single versioned workspace document under `mottrix.workspace.v1`. Setting `VITE_DATA_SOURCE=api` switches vehicles and simulation snapshots to the Spring backend while preferences stay local. See [`frontend/.env.example`](frontend/.env.example).

## Running the backend

Requires Java 21+ (verified on 26.0.1) and MySQL 8.0+. The Maven wrapper is committed.

```powershell
cd backend
docker compose up -d          # optional bundled MySQL; Compose reads backend/.env
# Spring Boot does not read .env — export the values it needs (or set them in your IDE):
$env:MOTTRIX_DB_URL='jdbc:mysql://localhost:3306/mottrix?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&useSSL=false&allowPublicKeyRetrieval=true'
$env:MOTTRIX_DB_USERNAME='mottrix'
$env:MOTTRIX_DB_PASSWORD='change-me'
.\mvnw.cmd spring-boot:run    # ./mvnw on macOS/Linux
```

See [`backend/.env.example`](backend/.env.example) for every supported variable. Never commit a real `.env` or password.

| Command | Purpose |
|---|---|
| `.\mvnw.cmd -q -DskipTests compile` | Compile |
| `.\mvnw.cmd -q -DskipTests package` | Build the executable jar |
| `.\mvnw.cmd spring-boot:run` | Run locally with the `local` profile |
| `docker compose up -d` | Start the bundled MySQL 8 service (requires Docker) |

Flyway owns the schema; Hibernate validates only. The API base path is `/api/v1`.

## Documentation

Start with [docs/README.md](docs/README.md).

| Area | Document |
|---|---|
| Product identity, scope, success criteria | [Product Brief](docs/product/product-brief.md) |
| Personas and end-to-end journeys | [User Journeys](docs/product/user-journeys.md) |
| System boundaries and data flow | [System Architecture](docs/architecture/system-architecture.md) |
| React application architecture | [Frontend Architecture](docs/architecture/frontend-architecture.md) |
| Spring Boot architecture and API contract | [Backend Architecture](docs/architecture/backend-architecture.md) |
| Pure calculation engine design | [Simulation Engine](docs/architecture/simulation-engine.md) |
| Entities, ERD, MySQL schema | [Data Model](docs/architecture/data-model.md) |
| IA, routes, layouts, guards | [Navigation & Routes](docs/architecture/navigation-and-routes.md) |
| Visual language and component specs | [Design System](docs/design/design-system.md) |
| Interaction patterns and states | [UX Patterns](docs/design/ux-patterns.md) |
| Equations, assumptions, limits, test vectors | [Vehicle Models](docs/engineering/vehicle-models.md) |
| Testing, CI, quality gates | [Quality Strategy](docs/engineering/quality-strategy.md) |
| 13-phase plan and acceptance criteria | [Roadmap](docs/planning/roadmap.md) |
| Architecture decision records | [ADRs](docs/decisions/architecture-decisions.md) |
| Phase 01 completion report | [Phase 01 Report](docs/planning/phase-01-report.md) |
| Phase 02 completion report | [Phase 02 Report](docs/planning/phase-02-report.md) |
| Phase 03 completion report | [Phase 03 Report](docs/planning/phase-03-report.md) |
| Phase 04 completion report | [Phase 04 Report](docs/planning/phase-04-report.md) |
| Completion audit and remediation | [Completion Audit](docs/planning/project-completion-audit.md) |
| Resume audit and progress | [Resume Progress Report](docs/planning/resume-progress-report.md) |
| Final completion and deployment readiness | [Project Completion Report](docs/planning/project-completion-report.md) |
| Vercel, Render, MySQL, and GitHub deployment steps | [Deployment Guide](docs/deployment.md) |
| Production readiness classification and blockers | [Final Deployment Readiness Report](docs/planning/final-deployment-readiness-report.md) |

## Environment snapshot

Verified on the development machine at Phase 01:

- Node.js **22.14.0**, npm **10.9.2** — satisfies Vite 8 and Vitest 5 requirements.
- Java **26.0.1** — supported by Spring Boot 4.2 (Java 17–27). Backend will target Java 21 LTS bytecode for portability.
- **Maven is not installed globally** — the backend ships with a committed Maven Wrapper (`mvnw`/`mvnw.cmd`) using Maven 3.9.11.
- MySQL **8.0.46** client/server tooling present.
- Git **2.53.0**; the workspace is not yet a Git repository.
- Workspace is under **OneDrive**. This can cause file-lock and sync overhead once `node_modules/` and Maven `target/` exist. Recommended mitigation before Phase 02: exclude build folders from sync or relocate the repository to a non-synced path.

## Engineering disclaimer

MOTTRIX is an engineering-education and analysis tool. Its models are **longitudinal, quasi-static or lumped-parameter approximations** with documented assumptions. They do not model tire slip curves, suspension dynamics, thermal fade, ABS/ESC intervention, or homologation procedures. Results are estimates, not manufacturer specifications, and must not be used for safety-critical decisions.
