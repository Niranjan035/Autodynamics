# Quality Strategy

**Principle:** quality is a build constraint, not a final phase. Every phase ships with its tests, accessibility check, performance budget, and documentation update.

---

## 1. Quality goals

1. **Physical correctness** is protected by hand-checked vectors, invariants, convergence tests, and regression fixtures.
2. **User-facing reliability** is protected by typed boundaries, validation, error states, and route-level isolation.
3. **Accessibility** is verified continuously, not audited once.
4. **Performance** is budgeted per route and per computation.
5. **Reproducibility** is guaranteed by engine versioning and immutable snapshots.
6. **Maintainability** is protected by module boundaries, small dependencies, and consistent conventions.

## 2. Test pyramid

```mermaid
flowchart TB
  E2E[End-to-end / journey smoke<br/>Phase 12] --> INT[Integration<br/>route + repository + API]
  INT --> COMP[Component tests<br/>RTL, roles/labels]
  COMP --> UNIT[Unit tests<br/>engine, hooks, formatters, services]
  UNIT --> STATIC[Static checks<br/>TypeScript strict, ESLint, build]
```

The engine is tested most heavily at the unit level because it carries the product’s core risk. UI tests focus on behaviour, not implementation details.

### 2.1 Frontend
- **Vitest** for engine, utilities, hooks, and component logic.
- **React Testing Library** for user-visible behaviour; query by role, label, or text.
- **jsdom** for component tests; no browser-specific layout assumptions in unit tests.
- Tests co-located with code except cross-cutting integration tests.
- No snapshot tests of entire pages; they obscure intent and encourage blind updates. Small, reviewed serialisations are acceptable for stable data shapes.
- Mock only at architectural boundaries (repositories, timers, Web Crypto), not internal engine functions.

### 2.2 Backend
- **JUnit 5** for unit and integration tests.
- **Mockito** for service collaborators.
- **MockMvc** for controller/JSON/status/validation tests.
- **Testcontainers MySQL** for persistence, constraints, Flyway, and end-to-end API flows. H2 is not a substitute.
- **Flyway** migration tests from empty and from the previous release schema.

### 2.3 End-to-end
- Playwright is recommended for Phase 12, not required by the brief. It is the only new test dependency planned.
- Scope: first-run journey, create/edit/delete vehicle, run acceleration, change units, save snapshot, keyboard-only path.
- Run against a production build and a seeded database; no flaky visual snapshots.

## 3. Engineering test plan

### 3.1 Formula tests
Every equation gets at least one hand-calculated vector from [Vehicle Models §13](../engineering/vehicle-models.md#13-worked-hand-check-vectors), asserted with explicit tolerances (not `toBeCloseTo` without a documented precision policy).

### 3.2 Invariants
Property-style tests (table-driven in Phase 04, optional `fast-check` in Phase 12):
- More mass cannot reduce acceleration for identical inputs.
- Higher `Cd·A` cannot increase top speed.
- Higher μ cannot worsen a traction-limited launch beyond solver tolerance.
- Braking distance increases monotonically with speed for fixed μ and grade.
- At constant speed, net force ≈ 0 within 0.1 N.
- Increasing tire radius at fixed overall ratio increases speed and reduces wheel force consistently.
- No valid input yields `NaN`, `Infinity`, or negative time/distance where impossible.
- Unit conversion round-trips preserve SI values within 1e-9 relative.

### 3.3 Numerical convergence
- Acceleration event times and top speed: compare 20 ms, 10 ms, 5 ms.
- Require ≤ 1% relative difference for reference cases; record results in fixtures.
- If convergence fails, the model is not shippable until the cause is understood.

### 3.4 Golden fixtures
Location: `contracts/golden/`.

```json
{
  "id": "accel-sports-rwd-dry",
  "module": "ACCELERATION",
  "engineVersion": "0.1.0",
  "inputs": { "...": "normalized SI" },
  "options": { "stepS": 0.01, "gradePct": 0, "surfaceMu": 0.9 },
  "expected": {
    "zeroTo100KphS": { "value": 0.0, "absTol": 0.02, "relTol": 0.001 },
    "topSpeedKph": { "value": 0.0, "absTol": 0.5, "relTol": 0.002 },
    "series": { "points": 0, "checksum": "..." }
  },
  "notes": "Traction-limited launch; validates load-transfer iteration."
}
```

Rules:
- Fixtures are generated only after hand checks and convergence validation; never from unexamined output.
- Expected values are reviewed, not blindly accepted.
- Fixtures are language-neutral and shared with any future Java port.
- Changing a fixture requires an engine-version decision and a documented reason.

### 3.5 Coverage targets
| Area | Target |
|---|---|
| Engine equations, validation, units | ≥ 90% statements and branches |
| Engine result assembly | ≥ 85% |
| Hooks and repositories | ≥ 80% |
| UI components (behavioural) | ≥ 70% |
| Overall frontend | ≥ 70% (not a substitute for targeted tests) |
| Backend services/controllers | ≥ 80% |
| Backend repositories/integration | Critical paths covered end-to-end |

Coverage is a floor, not a goal. Untested error branches are treated as defects.

## 4. Accessibility quality

- Target **WCAG 2.2 AA**.
- Automated: axe checks in component tests for critical primitives; a Playwright axe pass for main routes in Phase 12.
- Manual per UI phase:
  - keyboard-only completion of the primary journey,
  - screen-reader smoke test (NVDA on Windows, VoiceOver on macOS/iOS for key routes),
  - 200% and 400% zoom,
  - reduced motion,
  - high contrast / forced colors sanity,
  - chart data-table alternative,
  - focus order and focus return after dialogs.
- Colour contrast is verified against the design tokens; new colours require a contrast check.
- Accessibility defects are release-blocking, not backlog items.

## 5. Performance quality

| Metric | Budget | Measurement |
|---|---|---|
| Initial JS | ≤ 180 kB gzip | Vite build output |
| Route chunk | ≤ 120 kB gzip | Build output |
| Engine recompute | ≤ 100 ms typical | Vitest benchmark / manual profile |
| Interaction latency | ≤ 200 ms INP | Chrome performance panel |
| LCP (desktop local) | ≤ 1.5 s | Lighthouse |
| CLS | < 0.05 | Lighthouse |
| Chart update | ≤ 50 ms | Performance profile |
| Bundle regression | ± 10% per phase | CI artifact comparison |

Rules:
- Charts lazy-load.
- Three.js is absent unless a justified 3D feature exists; then it is its own lazy chunk with a 2D fallback.
- No animation loops; no layout thrash on slider input.
- Debounce simulation appropriately; reject stale results.
- Profile before adding workers or memoization libraries.

## 6. Continuous integration

From Phase 02 (frontend) and Phase 04 (backend):

```yaml
# Frontend job
- npm ci
- npm run lint
- npm run typecheck
- npm run test -- --run
- npm run build
- upload build artifact + report bundle sizes

# Backend job (Phase 04+)
- ./mvnw verify
- Flyway migration test (Testcontainers)
- upload test reports
```

Additional gates:
- Docs link check (`tools/check-docs.mjs`) once the script exists.
- Dependency audit is advisory, not auto-upgrading; review breaking changes deliberately.
- No merge with failing tests, type errors, lint errors, or accessibility blockers.
- Trunk-based development: short-lived branches, conventional commit messages, review before merge.

## 7. Test data and environments

- **Local development:** mocked-free local storage; no backend required through Phase 09.
- **Backend local:** Docker Compose MySQL 8.0 with a named volume; `mvnw spring-boot:run`.
- **CI:** Node 22 LTS, Java 21 LTS, MySQL service/Testcontainers.
- **Test data:** three reference presets, plus explicit edge-case vehicles (zero grip, invalid nameplate, extreme mass) used only in tests — never shipped as usable presets.
- **Secrets:** none in fixtures; no real user data in tests.

## 8. Code quality standards

### TypeScript
- `strict: true`; no implicit `any`; no non-null assertion without a local reason.
- Prefer discriminated unions for results and states.
- Engine functions return result objects, not throw for user input.
- No floating-point equality without tolerance.
- Imports are explicit; no circular dependencies; engine public API only.
- `Readonly` for normalized inputs and result series.

### Java
- Java 21 language level; records for DTOs and value objects where appropriate.
- Constructor injection; no field injection.
- No `@Data` on JPA entities; explicit identity and equals semantics.
- Transactions at service boundaries; `open-in-view` disabled.
- Checked exceptions avoided in favour of domain exceptions mapped to Problem Details.
- No wildcard imports; formatting enforced by the build.

### CSS
- CSS Modules; semantic tokens only.
- No `!important` except a documented third-party override.
- No fixed heights around text; use min-height and line-height.
- Responsive rules tested at defined breakpoints.
- Motion respects `prefers-reduced-motion`.

### Naming and structure
- One responsibility per module; feature folders own their components.
- Engine model files named by physical domain.
- Tests named after behaviour (`returns blocked result when grip cannot overcome grade`).
- Constants named with units (`GRAVITY_MPS2`), never bare numbers in equations.

## 9. Definition of Done (every phase)

A phase is complete only when all of the following are true:

- [ ] Scope delivered exactly as described; no unrequested module work.
- [ ] Typecheck, lint, tests, and production build pass locally and in CI.
- [ ] New engine formulas have hand vectors and invariant/convergence tests.
- [ ] New UI has empty, loading, error, stale, and success states.
- [ ] Keyboard and screen-reader smoke tests completed for new surfaces.
- [ ] Responsive checks at 360, 768, 1024, 1440 px.
- [ ] Performance budgets respected; no unnecessary dependency added.
- [ ] Model assumptions, limitations, and diagnostics documented.
- [ ] No fake data, dead controls, placeholder results, or hidden unit conversions.
- [ ] Phase report written: what changed, decisions, tests run, limitations, next step.
- [ ] Docs links valid; ADRs updated if a decision changed.

## 10. Release gates (Phase 12/13)

- Full test suite green, including E2E and cross-browser smoke.
- Accessibility audit with no WCAG 2.2 AA blockers.
- Performance budgets met on a mid-range laptop and a mid-range phone.
- Engineering validation report completed and published in docs.
- Security review: headers, CORS, input limits, error leakage, dependency audit.
- Database backup/restore and migration rollback rehearsal (roll-forward strategy).
- Documentation complete: README, model reference, API docs, deployment guide.
- Manual acceptance of every journey in [User Journeys](../product/user-journeys.md).

## 11. Known quality risks

| Risk | Mitigation |
|---|---|
| Physics tests encode the implementation, not reality | Hand vectors, independent derivation, public reference comparison, review by a second engineer |
| UI tests become brittle | Role/label queries, behaviour focus, no DOM snapshots |
| Coverage theatre | High engine coverage; error-path review; mutation testing considered in Phase 12 |
| Chart accessibility regresses | `ChartFrame` enforces summary + table API; review checklist |
| Golden fixtures hide model drift | Explicit versioning; fixture changes require justification |
| OneDrive/build locks corrupt runs | Exclude build folders or relocate repository before Phase 02 |
| Java 26 vs Java 21 drift | Toolchain/release pin; CI on Temurin 21 |
| Missing Maven | Commit wrapper; resolved in Phase 04 |
| Testcontainers requires Docker | Document prerequisite; CI provides Docker |
