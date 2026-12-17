# Simulation Engine Architecture

**Location:** `frontend/src/engine/**`
**Language:** TypeScript, strict, zero runtime dependencies.
**Status:** Specified in Phase 01; engine core implemented in Phase 03 (engine-first). Tests, fixtures, and UI wiring are deferred to the phases named below.

---

## 1. Non-negotiable rules

1. **Pure.** No React, router, DOM, `window`, `localStorage`, `fetch`, timers, `Date.now()`, or `Math.random()`.
2. **Deterministic.** Same normalized inputs + same engine version ⇒ bit-identical numeric output in the same JS runtime.
3. **SI internally.** All lengths in metres, mass in kilograms, time in seconds, force in newtons, torque in newton-metres, power in watts, angular speed in rad/s, temperature in kelvin.
4. **No silent repair.** Invalid values produce diagnostics; nothing is clamped, defaulted, or “fixed” without telling the user.
5. **No `NaN`/`Infinity` leakage.** Every public result is finite or explicitly unavailable with a diagnostic.
6. **No UI types.** No formatted strings, no display units, no React nodes, no colours.
7. **Independently testable.** Every model can be called directly in a Node/Vitest test with plain objects.

## 2. Layer structure

```mermaid
flowchart TB
  RAW[Raw vehicle input<br/>display-agnostic, SI or explicit units] --> NORM[Normalization]
  NORM --> VAL[Validation + cross-field checks]
  VAL --> VM[NormalizedVehicle<br/>SI, immutable]
  VM --> CURVE[Engine curve]
  CURVE --> PT[Powertrain / gearbox]
  PT --> RES[Resistance model]
  RES --> SOLVERS
  subgraph SOLVERS[Solvers]
    ACC[Acceleration<br/>RK4 + events]
    BRK[Braking<br/>closed form]
    FUEL[Fuel<br/>BSFC operating points]
    ROAD[Road<br/>force balance + gradeability]
  end
  SOLVERS --> RESULT[Engine result<br/>summary + series + diagnostics]
  VM --> BRK
  VM --> FUEL
  VM --> ROAD
```

```
src/engine/
├── core/
│   ├── units.ts             # conversions, unit labels, display formatting helpers? (formatting stays in lib)
│   ├── constants.ts         # g, air density reference, defaults, version
│   ├── numerics.ts          # clamp? no: guards, finite checks, interpolation, bisection, RK4
│   ├── diagnostics.ts       # Diagnostic, severity, codes, assumption registry
│   ├── result.ts            # EngineResult<T>, meta builders, hashing contract types
│   ├── validation.ts        # field ranges, cross-field rules
│   └── canonical.ts         # deterministic canonicalization for hashing input (outside engine call)
├── models/
│   ├── vehicle.ts           # NormalizedVehicle, normalization
│   ├── engine-curve.ts      # anchors, PCHIP, power derivation
│   ├── powertrain.ts        # gearbox, wheel force/speed, shift points
│   ├── operating-point.ts   # shared engine/gear operating-point evaluation
│   ├── resistance.ts        # drag, rolling, grade
│   ├── acceleration.ts      # integrator, launch, shifts, events, top speed
│   ├── braking.ts           # reaction + constant decel, grade, surface
│   ├── fuel.ts              # BSFC, steady-state cruise, range
│   └── road.ts              # force breakdown, gradeability, speed on grade
├── presets/
│   ├── reference-compact.ts
│   ├── reference-sports-coupe.ts
│   ├── reference-diesel-estate.ts
│   └── reference-vehicles.ts # aggregate exports + disclaimer
├── __tests__/               # PLANNED — not created in Phase 03 (implementation-only)
└── index.ts                 # public API; no wildcard exports of internals
```

`operating-point.ts` is an implementation addition, not a new public model: it
centralises "engine speed, available torque and wheel force at this road speed
and gear" so acceleration, fuel, road and the gearbox cannot drift apart.

## 3. Public API shape

The implemented envelope extends the sketch below with `simulationId`,
`modelVersion`, the exact normalized `inputs`, `units`, and a full `diagnostics`
array (ADR-007). The engine never generates IDs, hashes, or timestamps.

```ts
// core/result.ts
export type Severity = "info" | "warning" | "error";

export interface Diagnostic {
  code: string;                 // stable, e.g. "NAMEPLATE_INCONSISTENT"
  severity: Severity;
  field?: string;               // dot path, e.g. "engine.redlineRpm"
  message: string;              // user-facing
  suggestion?: string;
  docsAnchor?: string;          // Learn topic anchor
}

export interface Assumption {
  code: string;
  summary: string;
  detail?: string;
}

export interface EngineMeta {
  model: SimulationModule;
  engineVersion: string;        // semver, e.g. "0.1.0"
  assumptions: Assumption[];
  warnings: Diagnostic[];
}

export interface EngineSuccess<T> {
  ok: true;
  result: T;
  meta: EngineMeta;
}

export interface EngineFailure {
  ok: false;
  diagnostics: Diagnostic[];
  meta: EngineMeta;
}

export type EngineResult<T> = EngineSuccess<T> | EngineFailure;

export type SimulationModule =
  | "ENGINE_CURVE"
  | "GEARBOX"
  | "ACCELERATION"
  | "BRAKING"
  | "FUEL"
  | "ROAD";
```

**Call pattern**

Implemented call convention: `(vehicle, context, options)`. The caller supplies
`SimulationContext` (`simulationId`); the normalized vehicle is immutable and is
repeated in `meta.inputs` together with the resolved options.

```ts
const normalized = normalizeVehicle(rawInput, { simulationId });
if (!normalized.ok) return normalized;            // validation failure

const run = runAcceleration(normalized.result, { simulationId }, {
  gradePct: 0,
  surfaceMu: 0.9,
  targetSpeedsKph: [60, 100, 200],                // standard targets are implicit
  maxTimeS: 120,
});
if (!run.ok) return run;                          // blocking diagnostics
render(run.result, run.meta.assumptions, run.meta.diagnostics);
```

**Input hash and timestamp live outside the engine.** The engine is pure; the application layer canonicalizes normalized inputs, computes SHA-256 via Web Crypto, and adds `computedAt`. The result metadata carries only model identity, assumptions, and warnings.

## 4. Normalized vehicle

```ts
interface NormalizedVehicle {
  readonly id: string;
  readonly name: string;
  readonly massKg: number;
  readonly drivetrain: "FWD" | "RWD" | "AWD";
  readonly engine: {
    idleRadS: number;
    redlineRadS: number;
    peakTorqueNm: number;
    peakTorqueRadS: number;
    peakPowerW: number;
    peakPowerRadS: number;
    curve: ReadonlyArray<{ radS: number; torqueNm: number }>; // resolved, sorted
    curveSource: "DERIVED" | "USER";
  };
  readonly transmission: {
    ratios: readonly number[];        // ordered; validation warns if non-monotonic
    finalDrive: number;
    efficiency: number;                // 0–1
    shiftTimeS: number;
  };
  readonly wheels: {
    rollingRadiusM: number;
    wheelInertiaKgm2: number;
  };
  readonly aero: { dragCoefficient: number; frontalAreaM2: number; airDensityKgM3: number };
  readonly tires: { rollingResistanceCoefficient: number; longitudinalMu: number };
  readonly fuel: {
    type: "petrol" | "diesel" | "e10" | "e85" | "custom";
    tankCapacityL: number;
    densityKgPerL: number;
    bsfcMinGPerKwh: number;
    idleFuelLph: number;
    co2KgPerL: number;
  };
  readonly dynamics: {
    wheelbaseM: number;
    cgHeightM: number;
    driveAxleShare: number;
    engineInertiaKgm2: number;
    launchRadS: number;
    clutchCapacityNm: number;
  };
}
```

Normalization converts RPM→rad/s once, resolves the torque curve, validates units, and freezes the object. Models never re-derive basic conversions.

## 5. Engine curve model

See [Vehicle Models §4](../engineering/vehicle-models.md#4-engine-model) for equations and physical constraints.

**Implementation plan**
- If `torqueCurve` has ≥ 4 valid points including idle and redline, use it, enforce sorted unique RPM, and compute power from torque.
- Otherwise derive anchors from nameplate data:
  - idle: torque from a low-speed falloff factor;
  - peak torque at its RPM;
  - peak power: torque = `P_peak / ω_peak`;
  - redline: torque from a high-speed falloff factor.
- Interpolate with **monotone cubic Hermite (PCHIP)** so the curve does not overshoot between anchors.
- Power is always `T(ω)·ω`; never interpolate power independently.
- Validate nameplate consistency: implied torque at peak-power RPM must not exceed peak torque by > 2%; otherwise return a blocking diagnostic with a suggested correction.
- Label derived curves `DERIVED` and attach an assumption: “Curve shape is inferred from nameplate peak values, not measured.”
- Torque at redline may be > 0; rev limiter removes torque at/above redline in acceleration.

## 6. Powertrain model

```
overallRatio(g)   = ratios[g] × finalDrive
wheelTorque(g,T)  = T × overallRatio(g) × efficiency
wheelSpeed(g,v)   = v / rollingRadiusM
engineSpeed(g,v)  = wheelSpeed × overallRatio(g)
wheelForce(g,T)   = wheelTorque / rollingRadiusM
roadSpeedAt(g,ω)  = ω × rollingRadiusM / overallRatio(g)
```

Shift points: by default at redline; the UI may later offer an optimal-shift strategy. Post-shift RPM is calculated and validated against idle. The powertrain model returns *all gears* in one call so charts and tables cannot diverge.

## 7. Resistance model

```
F_aero   = 0.5 × ρ × Cd × A × v²
F_roll   = Crr × m × g × cos(θ)
F_grade  = m × g × sin(θ)
F_resist = F_aero + F_roll + F_grade
θ        = atan(gradePct / 100)
```

- `g = 9.80665 m/s²`.
- Air density default 1.225 kg/m³ at 15 °C, 101.325 kPa; user-adjustable.
- Rolling resistance is speed-independent in v1; this is stated, not hidden.
- Negative grade produces negative gradient force (downhill assistance).
- Grade is validated to warn outside ±30% and block outside ±60% (hard model envelope).

## 8. Acceleration solver

Full equations and assumptions: [Vehicle Models §6](../engineering/vehicle-models.md#6-acceleration-model).

### 8.1 State and forces

- State: distance `x`, speed `v`.
- Acceleration: `a = (F_tractive − F_resist) / m_eff`, with
  `m_eff = m + I_wheels/r² + I_engine × (i_g × i_f / r)²`.
- Traction cap from surface μ and driven-axle normal load, including longitudinal load transfer:
  `F_z,drive = m g cosθ × driveShare ± m a h/L`, clipped at zero.
  The cap and acceleration are coupled; solve by fixed-point iteration, up to **10 iterations**, stopping at `|Δa| < 1e-4 m/s²`. Non-convergence uses the last value and emits `TRACTION_ITERATION_LIMIT`. The authoritative formulation is [Vehicle Models §6.2](../engineering/vehicle-models.md#62-tractive-force-and-traction-limit).
- Demand force is limited by engine torque at current RPM, gear ratio, final drive, efficiency, and rolling radius.
- Shift event: zero drive force for `shiftTimeS`; resistance continues to act. Engine speed follows the new gear after the shift.
- Launch: clutch-slip phase using launch RPM and clutch capacity; force limited by traction. Once wheel speed matches the launch RPM in first gear, the clutch is locked. Wheelspin dynamics are not modelled; the tire is a force cap.
- Rev limiter: zero drive torque at/above redline.
- Reverse and lateral dynamics are out of scope.

### 8.2 Integration

- Fixed-step **RK4**, nominal `dt = 10 ms`.
- Events (target speed, redline, shift end, time/distance cap) are detected by sign change and localized with bisection to ≤ 1 ms.
- Step discontinuities are handled by integrating up to the event, applying the state change, and resuming. Do not integrate across a shift with the old gear.
- Targets: 60 km/h, 100 km/h, 60 mph, 200 km/h, 400 m (quarter mile). Distances/time use linear interpolation at the crossing.
- Top speed: solve `F_tractive(v) − F_resist(v) = 0` in top gear under redline, by bisection; if still accelerating at redline, report the redline-limited speed and a diagnostic.
- Stop conditions: all targets reached, top speed plateau, 120 s cap, or 20 km distance cap. Hitting a cap yields an incomplete result, not a fabricated value.
- Integration quality presets: standard 10 ms, precise 5 ms. Tests assert < 1% difference on reference cases; the UI reports which preset produced a result.

### 8.3 Result

```ts
interface AccelerationSummary {
  zeroTo60KphS: number | null;
  zeroTo100KphS: number | null;
  zeroTo60MphS: number | null;
  zeroTo200KphS: number | null;
  quarterMileS: number | null;
  quarterMileTrapKph: number | null;
  topSpeedKph: number | null;
  peakAccelerationMps2: number;
  limitingFactor: "TRACTION" | "POWER" | "REDLINE" | "MIXED";
}

interface AccelerationSeriesPoint {
  tS: number;
  vKph: number;
  aMps2: number;
  distanceM: number;
  gear: number;
  engineRpm: number;
  fTractionN: number;
  fDragN: number;
  fRollingN: number;
  fGradeN: number;
  tractionLimited: boolean;
}
```

Series are sampled at 20 ms plus every event point, then downsampled for display by the chart layer (≤ 600 points preserving extrema and events).

## 9. Braking model

```
reactionDistance = v0 × t_reaction
brakingDistance  = v0² / (2 × a_eff)
a_eff            = μ × g × cosθ + g × sinθ      // positive grade = uphill
stopTime         = t_reaction + v0 / a_eff
```

- If `a_eff ≤ 0`, return a blocked result: available grip cannot overcome the grade.
- Surface presets are documented μ ranges; custom μ is user-owned.
- Optional brake-system deceleration cap: `a_eff = min(μ g cosθ, a_brakeCap) + g sinθ` (uphill positive), consistent with [Vehicle Models §7](../engineering/vehicle-models.md#7-braking-model).
- Outputs: total distance, braking-only distance, reaction distance, stop time, peak deceleration.
- Excluded effects: ABS cycling, brake fade, suspension load transfer dynamics, road camber, tire slip curves, human reaction variability.
- A distance-vs-speed curve and a deceleration trace are derived from the same closed form.

## 10. Fuel model

```
P_wheel       = F_resist(v, θ) × v
P_engine      = P_wheel / η + P_accessory
fuelMassRate  = BSFC(load, rpm) × P_engine / 3600    // g/s when BSFC in g/kWh and P in kW
volumeRateLph = fuelMassRate × 3.6 / densityKgPerL   // L/h
economyL100km = 100 × volumeRateLph / vKph
rangeKm       = tankL / (volumeRateLph / vKph)       // vKph > 0
```

- `BSFC` depends on load factor and RPM via a documented default curve; the minimum BSFC is user-editable and presets are labelled.
- Idle flow is explicit; speed 0 returns idle L/h and an unavailable L/100 km, not a divide-by-zero.
- **Phase 03 implementation scope:** steady-state cruise, speed sweep, and a reference journey are implemented. Simplified driving conditions (urban/extra-urban/motorway profiles) are specified but **deferred**; they must not be claimed as delivered.
- No cold start, transient enrichment, accessory duty cycle, or regen in v1. CO₂ uses a documented fuel carbon factor and is included whenever the fuel model reports flow.
- Automatic fuel gear selection chooses the feasible gear with the lowest flow above the 1,200 rpm floor; the strategy is reported as an assumption.

## 11. Road model

- Operating point: speed, gear, grade, surface.
- Force breakdown: traction available vs drag, rolling, grade, net.
- Gradeability at a speed: solve for the maximum grade where `F_tractive` equals resistances, subject to traction and redline. If traction-limited, say so.
- Speed on grade: solve `F_tractive(v) = F_resist(v, θ)` across a grade sweep.
- Power required: `F_resist × v`, reported in kW.
- Shared resistance and powertrain functions — no duplicated formulas.

## 12. Diagnostics and assumptions

- **Assumptions** are always included, even on success. They are stable codes with user-facing text, e.g.:
  - `RIGID_LONGITUDINAL_BODY`
  - `CONSTANT_ROLLING_RESISTANCE`
  - `DERIVED_TORQUE_CURVE`
  - `NO_TIRE_SLIP_CURVE`
  - `CONSTANT_TRANSMISSION_EFFICIENCY`
  - `STANDARD_AIR_DENSITY`
  - `CLUTCH_SLIP_LAUNCH`
  - `IDEAL_SHIFT_TIME`
  - `BSFC_LOAD_CURVE_ASSUMED`
- **Warnings** explain model strain: nameplate inconsistency, traction-limited launch, grade outside typical range, unreachable target, convergence fallback.
- **Errors** block the result: non-finite/negative required value, no traction, grade beyond hard envelope, invalid gear count, incompatible curve.
- Every diagnostic can link to a Learn anchor. The UI must not paraphrase diagnostics into something stronger or weaker.
- Assumption and diagnostic registries are versioned with the engine.

## 13. Determinism and reproducibility

- No randomness, wall clock, locale, or platform-dependent formatting in calculations.
- Iteration order is explicit; no reliance on object key order for numerics.
- Canonical input serialization (sorted keys, SI numbers, fixed precision) is done by the app layer before hashing.
- `engineVersion` follows semver:
  - **patch:** bug fix that does not change expected outputs beyond tolerance;
  - **minor:** new optional input/output or new module;
  - **major:** changed equations, constants, defaults, or output semantics.
- Saved snapshots record engine version and full normalized inputs. A snapshot is never silently recomputed with a new engine.
- Floating-point comparisons use documented tolerances; fixtures store expected values with absolute/relative tolerances, not string equality.

## 14. Testing strategy

| Test type | What it proves |
|---|---|
| Hand-calculated vectors | Formula implementation matches derivation (drag, power, gearbox, braking) |
| Unit conversion round-trips | Display changes never alter SI values; precision loss bounded |
| Validation matrix | Every hard/soft boundary behaves as documented |
| Curve tests | PCHIP monotonicity, anchor interpolation, nameplate consistency, no overshoot |
| Powertrain invariants | Wheel torque/force/speed relationships hold across gears |
| Acceleration convergence | 20/10/5 ms results within 1%; event times stable |
| Energy/force sanity | At constant speed, net force ≈ 0; resistance monotonic with v |
| Invariant tests | No NaN/Infinity; slower with more mass; higher drag lowers top speed; more grip never worsens launch time beyond solver tolerance |
| Golden fixtures | `contracts/golden/*.json` — inputs + expected summaries/series + tolerances |
| Property tests (Phase 12) | Random valid vehicles preserve invariants; optional `fast-check` dev dependency |

- Engine core coverage target: **≥ 90% branch/statement** for equations and validation.
- Regression fixtures must include at least one traction-limited, one power-limited, one redline-limited, one diesel/low-end-torque, and one grade case.
- A failing fixture blocks the phase. Updating expected values requires an ADR or documented model-version change.
- **Phase 03 status:** implementation-only by instruction. No engine tests or fixtures were written or run; the coverage gate above is open and belongs to the validation phase.

## 15. Performance

| Operation | Target |
|---|---|
| Normalize + validate | < 2 ms |
| Engine curve | < 2 ms |
| Gearbox all gears | < 2 ms |
| Acceleration 10 ms RK4 | < 50 ms typical |
| Braking/fuel/road closed forms | < 5 ms |
| Chart series downsample | < 10 ms |

- Avoid allocations inside integration loops; reuse typed arrays only if profiling justifies it.
- No Web Worker until measured > 50 ms on the reference machine.
- The UI debounces and discards stale results; the engine remains synchronous and simple.

## 16. Cross-language parity (future)

If server-side computation or server verification becomes necessary:

1. Port formulas to Java behind a `SimulationPort` interface, not into controllers.
2. Reuse `contracts/golden` fixtures with the same tolerances.
3. Run parity tests in CI against both implementations.
4. Never let the two drift: the TS engine remains canonical for the product; the Java port is validated output-compatible before use.

Until then, the backend stores snapshots and does not recalculate them. This avoids a second, untested physics implementation.

## 17. Extension points

| Extension | Approach |
|---|---|
| EV motor | Add motor torque map + battery state; reuse resistance and solver; new result types |
| Torque converter | Add slip model between engine and gearbox; do not fork the gearbox model |
| Tire slip curve | Replace the force cap with a slip-ratio model; expose new assumptions and diagnostics |
| Optimal shift | New shift strategy function returning shift RPM per gear; solver consumes it |
| Custom drive cycles | Data-driven cycle + existing longitudinal solver + reported gear strategy |
| Sensitivity analysis | Re-run engine over parameter sweeps at the app layer; no engine change needed |
| 3D visualization | Consume series from the engine; never calculate physics in the renderer |
