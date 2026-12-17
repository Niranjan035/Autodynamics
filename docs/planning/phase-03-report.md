# Phase 03 Completion Report

**Phase:** 03 — Engine-first simulation slice (vehicle domain + calculation engine)
**Date:** 2026-12-13
**Status:** Implemented, verified by typecheck/lint/build; awaiting approval
**Scope source:** User instruction for Phase 03 plus the documented sequencing deviation in [Roadmap §1.1](roadmap.md#11-documented-sequencing-deviation)

---

## 1. Modules completed

Phase 03 delivered the pure-TypeScript simulation core under `frontend/src/engine/`. It covers the Phase 03 vehicle domain model and the calculation work originally scheduled for Phases 04, 06, 08 and 09. No React, router, DOM, storage, clock, or randomness dependency exists in the engine.

| Module | State | What it does |
|---|---|---|
| Core constants and units | Complete | SI constants, model/engine versions, defaults, centralized display-unit conversions |
| Core numerics | Complete | Clamping, interpolation, bisection, golden-section peak search, RK4 kinematics, finite checks |
| Diagnostics and assumptions | Complete | Stable diagnostic codes, severity filtering, assumption registry |
| Result envelope (ADR-007) | Complete | `simulationId`, engine/model versions, exact inputs, assumptions, diagnostics, warnings, units |
| Validation | Complete | Field limits, numeric/string/array checks, cross-field validation |
| Canonical serialization | Complete | Stable stringify for hashing and reproducibility in the application layer |
| Vehicle domain | Complete | `VehicleConfig` create/update/clone, validation, normalization to an immutable model |
| Engine curve | Complete | PCHIP interpolation, derived and user curves, power derived from torque, peak search |
| Powertrain / gearbox | Complete | Ratios, wheel torque/force, speed and RPM relations, all-gear analysis, gear selection |
| Operating point | Complete | Shared engine/gear/wheel state used by all solvers |
| Resistance | Complete | Drag, rolling, grade, total resistance, required wheel force/power |
| Acceleration | Complete | RK4 solver, launch, shifts, rev limiter, traction fixed point, events, targets, top speed |
| Braking | Complete | Reaction + constant-deceleration model, grade, friction, brake cap, speed sweep, trace |
| Fuel | Complete | BSFC flow, steady cruise, AUTO gear, speed sweep, journey, cost, CO₂, efficiency |
| Road | Complete | Force breakdown, operating point, gradeability, grade/speed sweeps |
| Reference presets | Complete | Three labelled fictional MOTTRIX baselines and aggregate exports |

**Verification performed** (from `frontend/`, Node 22.14.0 / npm 10.9.2):

| Command | Result |
|---|---|
| `npm run typecheck` | **Pass** — app and node configs, strict TypeScript |
| `npm run lint` | **Pass** — ESLint with React Hooks and TypeScript rules |
| `npm run build` | **Pass** — production bundle unchanged at 349.29 kB / 107.60 kB gzip, CSS 60.86 kB / 10.39 kB gzip |
| `npm run test` | **Not run** — tests were explicitly out of scope for this implementation-only phase |

The bundle is unchanged because the engine is not yet imported by the application shell; it is tree-shaken out of the current entry. No tests or fixtures were written, as instructed.

## 2. Files created/modified

**Created — engine source**

| Path | Purpose |
|---|---|
| `frontend/src/engine/index.ts` | Public API; explicit exports only |
| `frontend/src/engine/core/constants.ts` | SI constants, versions, defaults, unit labels |
| `frontend/src/engine/core/units.ts` | Centralized conversions |
| `frontend/src/engine/core/numerics.ts` | Numeric solvers and interpolation |
| `frontend/src/engine/core/diagnostics.ts` | Diagnostic codes, assumption registry |
| `frontend/src/engine/core/result.ts` | ADR-007 result/meta envelope |
| `frontend/src/engine/core/validation.ts` | Shared validation primitives and limits |
| `frontend/src/engine/core/canonical.ts` | Canonical JSON serialization |
| `frontend/src/engine/models/vehicle.ts` | Vehicle config, validation, normalization |
| `frontend/src/engine/models/engine-curve.ts` | Torque curve and derived power |
| `frontend/src/engine/models/operating-point.ts` | Shared operating-point evaluation |
| `frontend/src/engine/models/powertrain.ts` | Gearbox and gear selection |
| `frontend/src/engine/models/resistance.ts` | Road-load resistance |
| `frontend/src/engine/models/acceleration.ts` | Acceleration solver |
| `frontend/src/engine/models/braking.ts` | Braking solver |
| `frontend/src/engine/models/fuel.ts` | Fuel and economy solver |
| `frontend/src/engine/models/road.ts` | Road/gradeability solver |
| `frontend/src/engine/presets/reference-compact.ts` | Reference compact |
| `frontend/src/engine/presets/reference-sports-coupe.ts` | Reference sports coupe |
| `frontend/src/engine/presets/reference-diesel-estate.ts` | Reference diesel estate |
| `frontend/src/engine/presets/reference-vehicles.ts` | Preset aggregate and disclaimer |

**Created — documentation**

| Path | Purpose |
|---|---|
| `docs/planning/phase-03-report.md` | This report |

**Modified — documentation**

| Path | Change |
|---|---|
| `docs/engineering/vehicle-models.md` | Status and §0 implementation table; validation wording now points to the validation phase |
| `docs/architecture/simulation-engine.md` | Implementation status, module layout, call convention, fuel scope, test status; corrected §9 braking sign |
| `docs/planning/roadmap.md` | Current state, §1.1 sequencing deviation, Phase 03/04 implementation notes |
| `docs/README.md` | Phase status, reading path, report index |
| `README.md` | Status banner, simulation row, directory tree, routes, report index |

No application shell, routing, styles, package manifest, or backend file was changed in this phase.

## 3. Calculations implemented

All quantities are SI internally. Every solver returns only values its model can defend; unreachable targets and blocked cases are `null` plus diagnostics, never fabricated.

**Units and core**
- km/h ↔ m/s, mph, hp/PS/kW/W, N·m ↔ kgf·m/lbf·ft, rpm ↔ rad/s, kg ↔ lb/tonne, m ↔ km/miles/ft, area, litres ↔ gallons, L/100 km ↔ km/L/mpg, fuel mass flow ↔ volume flow.
- Constants: `g = 9.80665 m/s²`, air density `1.225 kg/m³`, quarter mile `402.336 m`, 60 mph `26.8224 m/s`.

**Engine curve**
- `P = T · ω` is the only power definition. Power is never interpolated independently.
- Monotone cubic (PCHIP) interpolation over torque anchors; peak torque/power located numerically.
- Derived curves use documented factors: idle `0.55 · T_peak`, power anchor `P/ω`, redline `min(0.85 · T_Ppeak, 0.95 · P/ω_redline)`. Derived curves are labelled `DERIVED`.
- User curves are validated for size, order, duplicates, range, endpoints, negative torque, and nameplate consistency.

**Gearbox and operating point**
- `i_total = i_g · i_f`, `T_w = T_e · i_total · η`, `F = T_w / r`, `ω_e = (v / r) · i_total`, `v = ω_e · r / i_total`.
- Per-gear table: ratio, overall ratio, speed at idle/redline, RPM at the reference speed, wheel force/torque.
- `PERFORMANCE` and `ECONOMY` automatic-selection strategies; post-shift RPM feasibility checks.
- One shared operating-point function prevents gearbox, fuel, road, and acceleration from disagreeing.

**Acceleration**
- Fixed-step RK4 with effective mass including rotational inertia (`m_eff`).
- Forces: engine tractive force, aerodynamic drag, rolling resistance, grade, surface-traction cap.
- Traction cap and acceleration are coupled through driven-axle load transfer and solved by fixed-point iteration: **maximum 10 iterations, tolerance `1e-4 m/s²`**; non-convergence reports `TRACTION_ITERATION_LIMIT`.
- Clutch-slip launch at a held launch RPM, sequential upshifts with zero drive force for the shift duration, hard rev limiter, idle-clutch protection below idle.
- Event localization by speed bisection to ≤ 1 ms; records launch lock, shift start/complete, rev limit, stop, speed and distance targets.
- Standard targets: 0–60 km/h, 0–100 km/h, 0–60 mph, 0–200 km/h, quarter mile and trap speed; custom targets accepted.
- Top speed by power/demand equilibrium bisection, with redline and traction limits distinguished.
- Series, events, target table, limiting factor, and diagnostics are reported.

**Braking**
- Reaction distance `v · t_reaction`; braking distance from constant effective deceleration.
- Effective deceleration (uphill positive): `a_eff = min(μ · g · cosθ, a_brakeCap) + g · sinθ`.
- `a_eff ≤ 0` blocks the stop (except the zero-speed case) with a diagnostic; no negative or infinite distance is emitted.
- Speed-vs-distance comparison table, deceleration trace, grade, surface friction, optional brake cap.
- Simplifications: no ABS, EBD, brake fade, load transfer, or brake-force distribution.

**Fuel**
- BSFC-based mass flow `ṁ = BSFC · P / 1000` with documented load/speed shape, idle flow, and optional overrun cut.
- Volume flow, L/100 km, km/L, mpg, range, CO₂ from an editable carbon factor, and engine efficiency from BSFC and fuel lower heating value.
- Steady-state cruise at a chosen or automatically selected feasible gear; AUTO picks the lowest-flow feasible gear above 1,200 rpm.
- Speed sweep and reference-journey fuel, duration, cost, cost per 100 km, and CO₂.
- Scope: warm steady-state only; no cold start, transients, accessory duty cycle, or drive cycles.

**Road**
- `F_drag = 0.5 · ρ · Cd · A · v²`, `F_roll = Crr · m · g · cosθ`, `F_grade = m · g · sinθ`.
- Total resistance, net force, required wheel/engine power, maintain-speed verdict, redline/traction flags.
- Grade sweep and speed sweep.
- Gradeability solved by bisection on `[−60 %, +60 %]`; if the envelope is clipped, `GRADEABILITY_ENVELOPE` is reported and no value outside the envelope is invented. Limiting factor distinguishes traction, power, both, redline, or none.

## 4. Public APIs

Import from `frontend/src/engine/index.ts`. Every solver follows the same convention:

```ts
runX(vehicle: NormalizedVehicle, context: SimulationContext, options?: XOptions)
  : EngineResult<XResult, SimulationInvocation<ResolvedXOptions>>
```

| Area | Public functions |
|---|---|
| Vehicle | `createVehicleConfig`, `updateVehicleConfig`, `cloneVehicleConfig`, `validateVehicleConfig`, `normalizeVehicle`, `validateNormalizedVehicle` |
| Engine curve | `buildTorqueCurve`, `createCurveEvaluator`, `evaluateTorqueCurve`, `evaluateCurvePower`, `findCurvePeaks` |
| Gearbox | `analyzeGearbox`, `overallRatioForGear`, `wheelTorqueNm`, `wheelForceN`, `engineRadSForSpeed`, `speedMpsForEngineRadS`, `speedAtIdleMps`, `speedAtRedlineMps`, `selectGearAtSpeed`, `gearCount` |
| Operating point | `engineOperatingPointAt`, `engineTorqueAt`, `engineForceN`, `engineSpeedAtVehicleSpeed`, `engineRpmAtVehicleSpeed`, `vehicleSpeedAtEngineSpeed`, `gearOverallRatio`, `createVehicleCurveEvaluator` |
| Resistance | `resistanceBreakdown`, `aeroDragForceN`, `rollingResistanceForceN`, `gradeResistanceForceN`, `totalResistanceN`, `wheelPowerRequiredW`, `tractionForceCapN`, `staticDrivenAxleLoadN` |
| Acceleration | `runAcceleration` |
| Braking | `runBraking`, `effectiveBrakingDecelerationMps2`, `isBrakingInputFinite` |
| Fuel | `runFuel`, `bsfcForOperatingPoint`, `bsfcToMassFlowGps`, `massFlowGpsToLitresPerHour`, `economyLPer100Km`, `engineEfficiencyFromBsfc`, `lowerHeatingValueMjPerKg`, `isFuelInputFinite` |
| Road | `runRoad`, `gradeabilityPctAtSpeed` |
| Presets | `REFERENCE_PRESETS`, `REFERENCE_COMPACT`, `REFERENCE_SPORTS_COUPE`, `REFERENCE_DIESEL_ESTATE`, `REFERENCE_PRESET_DISCLAIMER` |
| Result/meta | `buildMeta`, `engineSuccess`, `engineFailure`, `modelVersionFor`, `SI_UNITS`, `DiagnosticCodes`, `assumptions`, `assumptionByCode`, severity helpers |
| Units | All documented conversion pairs in `core/units.ts` |

Result envelope (ADR-007): `ok`, `result` (or failure diagnostics), and `meta` containing `simulationId`, `model`, `engineVersion`, `modelVersion`, exact normalized `inputs`, `assumptions`, all `diagnostics`, convenience `warnings`, and `units`. `ENGINE_VERSION` is `0.3.0`; each model has an independent `1.0.0` model version.

## 5. Frontend integration requirements

The engine is intentionally not wired into the shell yet. When it is, the required flow is:

1. **Configure** — build a `VehicleConfig` through `createVehicleConfig` or start from a preset. Display-unit conversion happens at the form boundary only; the config stays SI.
2. **Validate** — call `validateVehicleConfig`; surface every error and warning with its `field`, `message`, and `suggestion`. Do not enable “Simulate” while blocking errors exist.
3. **Normalize** — call `normalizeVehicle(config, { simulationId })` once per run. The returned `NormalizedVehicle` is frozen and authoritative.
4. **Select and execute** — call the chosen solver with explicit options. The caller owns `simulationId`, timestamps, and hashing; the engine never generates them.
5. **Render** — display `result`, forward `meta.assumptions` and `meta.warnings` to the UI, and map every numeric value with `meta.units`. On `ok === false`, render diagnostics, not partial output.
6. **Reproduce** — persist `simulationId`, `engineVersion`, `modelVersion`, `meta.inputs`, and the canonicalized request. Re-running the same inputs must produce identical output.

```ts
const normalized = normalizeVehicle(config, { simulationId });
if (!normalized.ok) return normalized; // validation failure

const run = runAcceleration(normalized.result, { simulationId }, {
  gradePct: 0,
  targetSpeedsKph: [100, 200],
});
if (!run.ok) return run; // blocking diagnostics

render(run.result, run.meta.assumptions, run.meta.warnings, run.meta.units);
```

Additional requirements:
- Engine imports must remain limited to `frontend/src/engine/**`; components consume only the public API in `index.ts`.
- No direct equations, constants, or unit maths in components. Use the exported helpers.
- Presets are labelled fictional MOTTRIX baselines; the disclaimer must be shown wherever they are offered.
- The three presets cover naturally aspirated petrol, high-performance petrol, and turbo-diesel estate cases to exercise different limiting factors.
- Charts must plot the returned series/tables, not recompute physics. Recharts is not installed yet.
- Do not claim UI results until the forms, run storage, and result views exist. Module routes remain honest briefs for now.

## 6. Known limitations

1. **No tests, fixtures, or coverage.** By instruction, no test file was created or executed. Hand vectors in `vehicle-models.md` §13 are defined but unverified by an automated runner.
2. **No UI integration.** Vehicle authoring, garage CRUD, run storage, charts, and module result views are still absent; the engine is not in the current application bundle.
3. **Fuel drive cycles are deferred.** Only steady cruise, speed sweep, and a reference journey are implemented. Urban/extra-urban/motorway profiles are specified but not delivered.
4. **Model simplifications.** Rigid point mass, constant rolling resistance, constant transmission efficiency, still air, constant grade, steady-state torque (no turbo lag), no thermal derating, no engine braking, no driveline dynamics, and a peak-friction traction cap without a slip curve.
5. **Acceleration scope.** Forward acceleration only; sequential automatic upshifts; no launch control, traction control, driver modulation, or downshift strategy. Very low-grip or extreme-grade runs may end with unreachable targets reported as `null`.
6. **Braking scope.** Constant deceleration after reaction, no ABS/EBD, no fade, no load transfer, and no brake-force distribution. The default brake cap is `null` (grip-limited).
7. **Derived torque curves are inferred.** They are an engineering approximation from nameplate peaks, not measured data; user curves are preferred when available.
8. **Road gradeability is bounded.** The solve is limited to ±60 %; values requiring more are reported as envelope-limited rather than fabricated.
9. **Reference presets are fictional.** They are baselines chosen to exercise the models, not manufacturer specifications.
10. **No persistence or cross-language parity.** Saving runs, backend APIs, MySQL, and golden-contract parity remain later phases.
11. **Engine version discipline.** Any equation, constant, default, or output-semantic change from here requires a model-version decision and matching documentation.
12. **Purity is upheld by construction, not yet lint-enforced.** The engine has no React, router, DOM, storage, clock, or randomness imports, but no dedicated ESLint boundary rule exists yet; adding it is part of the Phase 04 acceptance work.

## 7. Remaining Phase 04 work

The calculation models are implemented, so the remaining Phase 04 work is **validation and hardening**, not new physics:

1. **Test suite** — write and run unit/integration tests for units, curves, powertrain, acceleration, braking, fuel, road, validation, and convergence. Verify hand vectors V1–V10 from `vehicle-models.md` §13.
2. **Invariants** — `P = Tω`, monotone speed/distance, monotone braking distance, energy/force balance, deterministic repeat runs, and no non-finite outputs for valid inputs.
3. **Validation matrix** — every diagnostic code exercised on valid, boundary, warning, and blocking cases; confirm failures never emit partial results.
4. **Golden fixtures** — create `contracts/golden/` fixtures covering traction-limited, power-limited, redline-limited, diesel low-end-torque, and grade cases; define the language-neutral format and expected values.
5. **Coverage gate** — reach the documented ≥ 90 % branch/statement coverage for equations and validation, and record the result.
6. **Convergence and performance** — confirm the 10-iteration / `1e-4 m/s²` traction rule, event bisection accuracy, top-speed bisection, and runtime budget on reference vehicles.
7. **Defect repair and versioning** — fix anything the tests surface; if behaviour changes, bump the affected model version and update the engineering reference and this report.
8. **Frontend adapter proof** — a thin, non-UI integration check that configure → normalize → execute → result metadata → display mapping works without leaking engine internals into components.
9. **Engine boundary lint rule** — enforce the no-React/no-router/no-browser/no-clock/no-randomness rule on `src/engine/**` so purity is mechanically checked, not just reviewed.

Still open but **not Phase 04**: the Phase 03 garage/form UI and local vehicle CRUD, run persistence, module result screens, and charts. Phase 04 must not start until the user approves it.

---

**Status:** Phase 03 engine-first slice complete. No tests were written or run, and no Phase 04, UI, backend, or persistence work was started. Awaiting approval.
