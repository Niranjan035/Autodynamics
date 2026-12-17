# Vehicle Models and Engineering Reference

**Status:** Model specification implemented in the Phase 03 engine core (`frontend/src/engine`). Automated tests and golden fixtures are deferred; see §14.
**Authority:** This document plus executable tests define MOTTRIX’s physics. UI copy may summarise, but must not contradict, this reference.

## 0. Implementation status (Phase 03)

| Section | Engine module | State |
|---|---|---|
| §3 force balance | `models/resistance.ts` | Implemented |
| §4 engine model | `models/engine-curve.ts` | Implemented (PCHIP, derived and user curves) |
| §5 powertrain | `models/powertrain.ts`, `models/operating-point.ts` | Implemented |
| §6 acceleration | `models/acceleration.ts` | Implemented (RK4, events, traction fixed point) |
| §7 braking | `models/braking.ts` | Implemented (closed form, blocked cases) |
| §8 fuel — steady state | `models/fuel.ts` | Implemented (cruise, sweep, journey) |
| §8.3 condition profiles | — | **Deferred**; not claimed as implemented |
| §9 road and gradient | `models/road.ts` | Implemented (force breakdown, gradeability) |

Deviations from this reference are recorded in the [Phase 03 report](../planning/phase-03-report.md).

---

## 1. Scope and honesty statement

MOTTRIX models **longitudinal vehicle performance** with lumped-parameter, quasi-static methods and a fixed-step numerical solver. The models are appropriate for engineering education, early-stage comparison, and intuition-building. They are **not** a full vehicle dynamics simulation, a homologation tool, or a safety-critical system.

Every model must report:
- the equations and constants used,
- the assumptions that materially affect the result,
- the input ranges where the model is considered valid,
- warnings when the configuration leaves typical engineering practice.

A simple model presented honestly is more valuable than a complex model presented as truth.

## 2. Conventions

### 2.1 Units
- SI internally and over the API.
- Angles in radians internally; grade displayed as percent or degrees.
- Engine speed internally in rad/s; RPM only at the interface.
- Power internally in watts; torque in N·m.
- Time in seconds; distance in metres; speed in m/s.

### 2.2 Coordinates and signs
- `x` positive in the direction of motion; the vehicle is treated as a point mass for translation.
- `v ≥ 0` for acceleration and braking analysis (reverse is out of scope).
- Grade `θ > 0` means **uphill** in the direction of travel; `θ < 0` means downhill.
- Forces positive forward. Gravity along the slope is `−m g sinθ`.
- Acceleration `a = dv/dt`, positive forward.
- Braking deceleration is reported as a positive magnitude.

### 2.3 Symbols

| Symbol | Meaning | Unit |
|---|---|---|
| `m` | Test mass (vehicle + driver/cargo) | kg |
| `v` | Longitudinal speed | m/s |
| `x` | Longitudinal distance | m |
| `a` | Longitudinal acceleration | m/s² |
| `g` | Standard gravity, 9.80665 | m/s² |
| `r` | Rolling radius of the tire | m |
| `T_e` | Engine crank torque | N·m |
| `ω_e` | Engine angular speed | rad/s |
| `N_e` | Engine speed | rpm |
| `P_e` | Engine power | W |
| `i_g` | Gear ratio for the selected gear | — |
| `i_f` | Final drive ratio | — |
| `η_t` | Lumped transmission efficiency | — |
| `T_w` | Wheel torque (sum at driven wheels) | N·m |
| `F_trac` | Tractive force at the contact patch | N |
| `F_drag` | Aerodynamic drag | N |
| `F_roll` | Rolling resistance | N |
| `F_grade` | Gradient resistance | N |
| `ρ` | Air density | kg/m³ |
| `C_d` | Drag coefficient | — |
| `A` | Frontal area | m² |
| `C_rr` | Rolling-resistance coefficient | — |
| `μ` | Peak longitudinal friction coefficient | — |
| `θ` | Road angle | rad |
| `BSFC` | Brake-specific fuel consumption | g/kWh |
| `I_w` | Total rotating wheel/axle inertia | kg·m² |
| `I_e` | Engine rotating inertia | kg·m² |
| `m_eff` | Effective mass including rotating inertia | kg |
| `L` | Wheelbase | m |
| `h` | Centre-of-gravity height | m |

### 2.4 Constants

| Constant | Value | Note |
|---|---|---|
| `g` | 9.80665 m/s² | Standard gravity |
| Reference air density | 1.225 kg/m³ | 15 °C, 101.325 kPa, dry air |
| Reference air temperature | 288.15 K | Informational |
| Quarter mile | 402.336 m | Exact definition |
| 60 mph | 26.8224 m/s | Exact conversion |
| 1 PS | 735.49875 W | Metric horsepower |
| 1 hp | 745.699872 W | Mechanical horsepower |
| Petrol density | 0.745 kg/L | Default, editable |
| Diesel density | 0.832 kg/L | Default, editable |
| E10 density | 0.750 kg/L | Default, editable |
| E85 density | 0.785 kg/L | Default, editable |

Air density is a user input rather than an altitude model in v1. The default is stated with every drag result.

## 3. Force balance

The longitudinal equation of motion is:

```
m_eff · a = F_trac − F_drag − F_roll − F_grade
```

where:

```
F_drag  = 0.5 · ρ · C_d · A · v²
F_roll  = C_rr · m · g · cosθ
F_grade = m · g · sinθ
θ       = atan(grade_pct / 100)
```

- On a downhill (`θ < 0`), `F_grade` is negative and assists motion.
- Rolling resistance acts opposite motion; the expression is positive for `v > 0`.
- Aerodynamic drag always opposes motion; the model assumes still air. Headwind/tailwind is not modelled in v1.
- `C_rr` is treated as constant. Real rolling resistance varies with speed, pressure, temperature, and tire construction. This is documented, not hidden.

For a steady-state cruise at constant speed, `a = 0`, so the required tractive force equals the sum of resistances.

## 4. Engine model

### 4.1 Fundamental relations

```
ω_e = 2π · N_e / 60
P_e = T_e · ω_e
N_e = ω_e · 30 / π
```

Power is **always** derived from torque and angular speed. The interface may accept a nameplate peak power, but no code path interpolates power independently of the torque curve.

### 4.2 Torque curve representation

The engine is represented by a torque curve `T_e(ω_e)` over `[ω_idle, ω_redline]`, interpolated with **monotone cubic Hermite interpolation (PCHIP)**. PCHIP is chosen over natural cubic splines because it preserves monotonicity between anchors and avoids overshoot that would fabricate torque.

**Anchor points**

If the user supplies a curve:
- at least 4 points, strictly increasing RPM, unique, within idle–redline;
- must include idle and redline;
- torque ≥ 0 at every point;
- interpolate directly; power computed from torque.

If no curve is supplied, derive four anchors from nameplate data:

| Anchor | Engine speed | Torque |
|---|---|---|
| Idle | `ω_idle` | `0.55 · T_peak` |
| Peak torque | `ω_Tpeak` | `T_peak` |
| Peak power | `ω_Ppeak` | `P_peak / ω_Ppeak` |
| Redline | `ω_redline` | `min(0.85 · T_Ppeak, 0.95 · P_peak / ω_redline)` |

where `T_Ppeak = P_peak / ω_Ppeak`.

The derived shape is an **approximation**, clearly labelled `DERIVED`. The factors are initial defaults and are versioned; they are not measurements. Users who need fidelity must supply a curve.

**Consistency checks**
- `T_Ppeak = P_peak / ω_Ppeak` must be ≤ `T_peak × 1.02`. If it exceeds peak torque, the nameplate data is physically inconsistent; block with a suggested correction.
- `ω_idle < ω_Tpeak < ω_redline` and `ω_idle < ω_Ppeak < ω_redline`.
- Warn if `ω_Ppeak < ω_Tpeak` (unusual ordering).
- Check the derived power curve: if any interpolated point exceeds `P_peak × 1.02`, emit a warning and report the curve-derived peak; do not silently alter the nameplate value.
- At and above redline, the acceleration model applies zero drive torque (rev limiter). The limiter is a hard cut, not a fuel-cut oscillation model.

### 4.3 Engine assumptions

- Steady-state torque is available instantly; turbo lag, boost build, and transient torque are not modelled.
- No thermal derating, altitude derating, or accessory parasitic torque beyond the lumped drivetrain efficiency.
- No engine braking torque in acceleration; during a shift the drive force is zero and resistances decelerate the vehicle.
- Crank torque is assumed; wheel-power entries are not accepted without an explicit conversion and label.
- The torque curve is independent of gear and vehicle speed (except through engine speed).

## 5. Powertrain and gearbox

### 5.1 Relations

```
i_total(g) = i_g(g) · i_f
T_w(g, T_e) = T_e · i_total(g) · η_t
F_trac(g, T_e) = T_w / r
ω_w = v / r
ω_e = ω_w · i_total(g)
v = ω_e · r / i_total(g)
N_e = ω_e · 30 / π
```

- `η_t` is a single lumped efficiency from crank to driven wheel. It does not vary with gear, load, speed, or temperature.
- Wheel torque is the sum at the driven wheels; the model does not split left/right.
- No torque converter, dual-clutch pack dynamics, synchromesh loss, or clutch drag is modelled beyond the launch and shift rules.
- The tire is rigid in the longitudinal direction for speed relations; slip is handled only as a force cap in acceleration.

### 5.2 Gear validation and shift points

- 1–10 gears; each ratio > 0; final drive > 0.
- Ratios are conventionally descending. Non-monotonic ratios produce a warning but remain inspectable (they can represent an unusual or broken configuration).
- Speed at redline in gear `g`:

```
v_redline(g) = ω_redline · r / (i_g(g) · i_f)
```

- Post-upshift engine speed:

```
ω_after = ω_redline · i_g(g+1) / i_g(g)
```

If `ω_after < ω_idle`, warn that the ratio step is too large for the launch/shift model. If `ω_after > ω_redline`, block (impossible with descending ratios unless data is invalid).
- Shift strategy in v1: upshift at redline, constant shift time. Optimal-shift and economy-shift strategies are separate, documented functions.

## 6. Acceleration model

### 6.1 Effective mass

Rotating inertia is included rather than assuming `a = F/m`:

```
m_eff = m + I_w / r² + I_e · (i_g · i_f / r)²
```

- `I_w` is the total rotational inertia of wheels, tires, brake discs, hubs, and driven axle components, referred to the wheel axis.
- The engine inertia term applies only while the clutch is locked and the driveline is connected. During a shift or clutch slip, the coupled engine inertia is removed from `m_eff`; the wheel term remains.
- Driveline efficiency is not applied to reflected inertia. The effect is small compared with other model errors; the choice is documented.
- Inertia values are user-editable in Advanced dynamics, with defaults. They are not inferred from vehicle mass.

### 6.2 Tractive force and traction limit

Engine-limited demand:

```
F_demand = T_e(ω_e) · i_g · i_f · η_t / r
```

Traction limit at the driven axle:

```
F_z,static = m · g · cosθ · drive_share
ΔF_z      = m · a · h / L              (positive shifts load rearward)
F_z,drive = F_z,static + ΔF_z          for RWD
F_z,drive = F_z,static − ΔF_z          for FWD
F_z,drive = m · g · cosθ               for AWD (total)
F_z,drive = max(F_z,drive, 0)
F_trac,max = μ · F_z,drive
```

`drive_share` defaults: RWD 0.50, FWD 0.60, AWD 1.00. These are static normal-load shares and are user-editable.

Because `F_trac,max` depends on `a`, and `a` depends on the capped force, solve the step with fixed-point iteration:

1. Start with `F_trac,max` from the previous step (or static load at launch).
2. Compute `a = (min(F_demand, F_trac,max) − F_resist) / m_eff`.
3. Recompute load transfer and `F_trac,max`.
4. Repeat until `|Δa| < 1e-4 m/s²` or 10 iterations.
5. If not converged, use the last value and attach a warning (`TRACTION_ITERATION_LIMIT`).

**Limitations:** this is a force cap, not a tire model. There is no slip ratio, no combined slip, no relaxation length, no wheelspin speed state, and no wheel-hop. Surface μ is a single peak value. The model therefore cannot predict launch wheelspin dynamics or the shape of a friction circle.

### 6.3 Launch

The launch model has two phases:

1. **Clutch slip.** At `t = 0`, `v = 0`, engine held at `ω_launch` (user input, default around 40–60% of redline). Clutch torque is `min(T_e(ω_launch), T_clutch,capacity)`. Wheel force is that torque times `i_1 · i_f · η_t / r`, capped by traction. The engine speed is held constant during slip (an assumption).
2. **Locked.** Once `v ≥ ω_launch · r / (i_1 · i_f)`, the clutch is locked and engine speed follows wheel speed in first gear. Normal gear-locked dynamics apply.

If the clutch capacity is below engine torque, the excess is not transmitted; report it. Clutch slip energy and temperature are not modelled. A launch that would bog below idle produces a warning rather than a fabricated result.

### 6.4 Shifting

- Upshift is triggered at redline with a small hysteresis margin to avoid repeated event chatter (e.g., 20 rpm).
- During `shift_time`, drive force is zero; drag, rolling, and grade continue to act.
- The next gear is engaged after the shift time; engine speed is set from the new ratio.
- No torque ramp, clutch modulation, or shift-quality model. Shift time is a user input (default 250 ms manual, 80 ms dual-clutch in presets).
- No skip-shift logic; gears are sequential.
- Automatic shift optimization is not part of v1 acceleration.

### 6.5 Numerical integration

- State `[x, v]`, fixed-step **fourth-order Runge–Kutta**.
- Nominal step 10 ms; precise preset 5 ms. The result records the step.
- Acceleration is recomputed at each RK4 stage from the current speed and gear, including resistance, engine speed, drive force, and traction cap.
- The step is treated as smooth; discontinuities (shift, target crossing, redline) are located by event detection and bisection within the step to ≤ 1 ms. The state is advanced to the event, the discrete change applied, and integration resumed.
- Shift duration is handled as a distinct zero-drive interval, not integrated with the old gear.
- Stop conditions: all requested targets reached, top-speed plateau, `t = 120 s`, or `x = 20 km`. Hitting a cap yields an incomplete result with a diagnostic — never an interpolated fake value.
- Top speed: solve `F_demand(v) − F_resist(v) = 0` by bisection in the top gear on `[0, v_redline(top)]`. If the net force is still positive at redline, report the redline-limited speed with `REDLINE_LIMITED` and do not claim a higher value.

### 6.6 Reported events

| Event | Definition |
|---|---|
| 0–60 km/h | Standing start to first crossing of 16.6667 m/s |
| 0–100 km/h | Standing start to first crossing of 27.7778 m/s |
| 0–60 mph | Standing start to first crossing of 26.8224 m/s |
| 0–200 km/h | Standing start to first crossing of 55.5556 m/s |
| Quarter mile | Standing start to 402.336 m |
| Trap speed | Speed at the quarter-mile distance |
| Top speed | Solved equilibrium or redline-limited speed |

No rollout allowance is applied. Event times include launch and shifts. If a target is unreachable within the caps, report `null` and a diagnostic, not a large number.

### 6.7 Limiting-factor summary

The summary uses the acceleration trace:

- `TRACTION`: traction cap active for a significant portion of the run (initial default: > 10% of time or any launch segment);
- `REDLINE`: top speed is redline-limited in top gear;
- `POWER`: top speed is drag-limited below redline and traction is not dominant;
- `MIXED`: more than one of the above materially applies.

This is a heuristic summary, not a proof. The series retains per-step flags so the UI can explain exactly where each limit applied.

### 6.8 Acceleration assumptions

- Rigid vehicle, longitudinal point mass; no pitch, roll, heave, or suspension compliance.
- Constant grade for the run; no road curvature, crests, or wind.
- No tire slip curve, no wheelspin dynamics, no launch-control strategy.
- Peak μ is constant across the run; no temperature, pressure, or surface variation.
- Constant transmission efficiency; no gear-dependent losses.
- No engine thermal derate, turbo lag, or altitude effect (air density is an input).
- No driver reaction or pedal modulation; full throttle is assumed.
- No clutch thermal limit; no driveline wind-up or shock.
- Fuel load is represented only through mass; it does not change during the run.
- Aerodynamic downforce/drag interaction is not modelled beyond constant `C_d` and `A`.

## 7. Braking model

### 7.1 Equations

For initial speed `v₀`, reaction time `t_r`, effective deceleration `a_eff`:

```
reaction_distance = v₀ · t_r
braking_distance  = v₀² / (2 · a_eff)
total_distance    = reaction_distance + braking_distance
stop_time         = t_r + v₀ / a_eff
a_eff             = min(μ · g · cosθ, a_brake_cap) + g · sinθ
```

- Positive grade (uphill) increases deceleration and shortens distance.
- Negative grade (downhill) decreases deceleration and lengthens distance.
- If `a_eff ≤ 0`, the vehicle cannot stop using available grip (steep downhill / low μ); return a blocked result.
- `a_brake_cap` is optional; if omitted, tire grip is the limit. The cap represents brake-system capability and is not a measured brake map.
- Speed 0 is valid: distances and time are zero.

### 7.2 Road-surface presets (typical peak μ)

| Surface | μ range | Notes |
|---|---|---|
| Dry asphalt | 0.80–1.00 | Clean, warm performance tire |
| Wet asphalt | 0.50–0.70 | Standing water reduces further |
| Snow | 0.20–0.30 | Packed snow; high variance |
| Ice | 0.10–0.15 | Very low, temperature-dependent |
| Custom | user | Must be > 0 and ≤ 1.5 |

These are engineering reference ranges, not guarantees. The chosen μ is shown on every result.

### 7.3 Braking assumptions

- Constant deceleration after a constant-speed reaction phase.
- All wheels contribute optimally; no brake-force distribution, ABS cycling, EBD, or ESC.
- No brake fade, thermal capacity, wet fade, or pad mu variation.
- No suspension load transfer dynamics; the model does not compute individual wheel normal loads.
- Reaction time is a single deterministic value; human variability is not modelled.
- Grade is constant; no split-μ surface, camber, or curve.
- Regenerative braking is not included in v1.

### 7.4 Worked brake check

At 100 km/h (27.7778 m/s), μ = 0.90, level road, reaction 1.0 s:

```
a_eff = 0.90 × 9.80665 = 8.825985 m/s²
braking distance = 27.7778² / (2 × 8.825985) = 43.71 m
reaction distance = 27.7778 × 1.0 = 27.78 m
total = 71.49 m; stop time = 1.0 + 27.7778/8.825985 = 4.15 s
```

At 5% downhill (`θ = 2.8624°`), braking distance becomes **46.34 m**; at 5% uphill, **41.46 m** (reaction distance unchanged).

## 8. Fuel model

### 8.1 Steady-state fuel flow

```
P_wheel  = F_resist(v, θ) · v
P_engine = P_wheel / η_t + P_accessory
```

At constant speed, `F_resist = F_drag + F_roll + F_grade`.

Engine operating point:
- Engine speed is determined by the selected gear: `ω_e = v/r · i_g · i_f`.
- Demanded torque: `T_demand = P_engine / ω_e`.
- Load factor: `load = clamp(T_demand / T_max(ω_e), 0.05, 1.0)`, where `T_max(ω_e)` is the torque curve.
- If `T_demand > T_max(ω_e)`, the selected gear cannot deliver the demand at that speed; the UI must recommend a lower gear or report infeasible.

Default BSFC shape (an assumption, not a measured map):

```
BSFC(load, ω) = BSFC_min
              × (1 + 0.90 · (1 − load)²)
              × (1 + 0.06 · ((ω − ω_ref)/ω_ref)²)
```

where `ω_ref` is the peak-torque engine speed. `BSFC_min` is user-editable (petrol default ≈ 280–310 g/kWh; diesel ≈ 210–240 g/kWh). The shape factors are initial engineering defaults and are versioned; Phase 12 may calibrate them against documented steady-state data.

### 8.2 Flow and economy

```
fuel_mass_rate_g_s = BSFC · P_engine_kW / 3600
volume_rate_lph    = fuel_mass_rate_g_s · 3.6 / fuel_density_kg_per_l
economy_l_per_100  = 100 · volume_rate_lph / v_kmh          (v_kmh > 0)
range_km           = tank_l · 100 / economy_l_per_100       (or tank_l · v_kmh / volume_rate_lph)
```

- At `v = 0`, fuel flow is `idle_fuel_lph` (or zero with start-stop active); economy and range are unavailable (`—`), not infinity or zero.
- Tank capacity is the nominal tank; no reserve or unusable volume is assumed.
- Fuel density is constant for the scenario.
- Accessory load is a user input in kW; default 0. Air-conditioning and electrical loads are not dynamically modelled.
- CO₂ is shown only if a documented carbon factor is enabled: petrol ≈ 2.31 kg CO₂/L, diesel ≈ 2.68 kg CO₂/L. These factors are editable assumptions, not a lifecycle analysis.

### 8.3 Driving conditions

Two levels are specified:

1. **Steady-state cruise** at a chosen speed and gear. This is the default and the most defensible output.
2. **Simplified condition profiles** (urban, extra-urban, motorway) defined as documented speed–time arrays with constant accelerations, idle periods, and a stated gear strategy. They are **not** certified drive cycles and must be labelled as MOTTRIX reference profiles. A profile reports average speed, idle fraction, distance, fuel used, and economy.

Cycle gear strategy (v1): lowest gear that keeps engine speed above 1,200 rpm, upshift at 2,500 rpm, downshift at 1,500 rpm with 200 rpm hysteresis. During negative wheel-power demand, fuel cut above 1,200 rpm; idle flow below. This strategy is a model assumption, not an optimization.

### 8.4 Fuel assumptions

- BSFC map is a smooth approximation, not a measured engine map.
- No cold start, warm-up enrichment, catalyst heating, or transient fuelling.
- No accessory duty cycle beyond the explicit constant load.
- No hybrid energy management or regenerative braking.
- No fuel consumption from tire slip, brake drag, or driveline losses beyond `η_t`.
- Altitude/temperature affect air density (drag) only if the user changes it; no automatic model.
- Real-world variance from traffic, driving style, and weather is large; the result is an engineering estimate.

## 9. Road and gradient model

### 9.1 Force breakdown at an operating point

```
F_drag  = 0.5 · ρ · C_d · A · v²
F_roll  = C_rr · m · g · cosθ
F_grade = m · g · sinθ
F_net   = F_trac(v, gear) − F_drag − F_roll − F_grade
P_req   = (F_drag + F_roll + F_grade) · v
```

`F_trac` is the engine-limited force at the selected gear and speed, capped by traction. A negative `F_net` means the vehicle cannot maintain the speed in that gear.

### 9.2 Gradeability

Solve for the maximum `θ` where the available tractive force equals resistances:

```
F_trac(v, g) = 0.5ρC_dAv² + C_rr·m·g·cosθ + m·g·sinθ
```

Because the right side is nonlinear in `θ`, solve numerically (bisection) within `[−60%, +60%]`. Report whether the limit is:
- **traction-limited** (μ·F_z reached before engine torque is exhausted),
- **power/engine-limited** (engine torque at redline or gear limit),
- **both** within tolerance.

At low speed, gradeability is usually traction- or torque-limited; at high speed, power-limited. The UI must state the speed and gear at which gradeability is evaluated.

### 9.3 Speed on grade and power required

- Solve the same equilibrium for `v` at a given grade and gear; if no solution below redline, report the redline-limited speed.
- `P_req` is the power at the wheels required to maintain the speed; engine power is `P_req/η_t + accessories`.
- Downhill negative grade reduces required power; engine braking, brake thermal limits, and speed control are not modelled.

### 9.4 Road assumptions

- Constant grade over the evaluated segment.
- Still air; no wind.
- No road curvature, bank, or surface change.
- Quasi-static equilibrium for gradeability and speed-on-grade; no transient grade changes.
- Tire μ is constant; no split-μ or wet/dry transitions.

## 10. Assumption and limitation matrix

| Area | Included | Excluded (v1) |
|---|---|---|
| Vehicle body | Point mass, longitudinal, rigid | Pitch/roll/heave, suspension, compliance |
| Tires | Peak μ force cap, rolling resistance | Slip curve, combined slip, relaxation, temperature, pressure |
| Engine | Steady torque curve, rev limiter | Turbo lag, thermal derate, transient fuelling, engine braking |
| Drivetrain | Constant efficiency, gear ratios, clutch-slip launch, fixed shift time | Converter dynamics, DCT clutch modulation, LSD, wind-up |
| Aero | Constant Cd, A, ρ; still air | Yaw, ground effect, cooling drag, wind, downforce-induced drag |
| Road | Constant grade, flat surface otherwise | Curvature, camber, crests, split μ |
| Brakes | Constant deceleration, optional cap | ABS, EBD, fade, thermal, distribution |
| Fuel | BSFC approximation, steady state, defined profiles | Cold start, transients, accessories, hybrid, certification |
| Environment | User air density; standard gravity | Altitude model, temperature, humidity, wind |
| Driver | Full throttle / defined reaction | Human variation, pedal modulation, launch control |

## 11. Validation ranges and behaviour

Hard limits block or make a model invalid. Soft limits warn and allow inspection. These values are initial defaults and live in the engine’s validation module.

| Parameter | Hard range | Typical / warn | Behaviour |
|---|---|---|---|
| Test mass | 50–10,000 kg | 300–4,000 | Hard error outside; warn outside typical |
| Peak power | 1–2,000 kW | 20–1,500 | Hard error ≤ 0; warn high |
| Peak torque | 10–3,000 N·m | 50–1,500 | Hard error ≤ 0 |
| Idle RPM | 400–2,000 | 600–1,200 | Hard error outside |
| Redline RPM | 2,000–20,000 | 4,000–9,000 | Must exceed peak-power/torque RPM |
| Peak torque RPM | idle–redline | — | Hard error outside |
| Peak power RPM | idle–redline | — | Hard error outside; warn if below torque peak |
| Gears | 1–10 | 4–8 | Hard error count/ratios mismatch |
| Gear ratio | 0.2–8.0 | 0.5–5.0 | Hard error ≤ 0; warn outside typical |
| Final drive | 0.5–8.0 | 2.0–4.5 | Hard error ≤ 0 |
| Transmission efficiency | 0.30–1.00 | 0.75–0.98 | Hard error outside; warn low |
| Shift time | 0–2,000 ms | 50–500 | Warn > 1,000 |
| Rolling radius | 0.15–0.65 m | 0.25–0.45 | Hard error outside |
| Wheel inertia | 0–20 kg·m² | 1–8 | Warn 0 (unrealistic) |
| Drag coefficient | 0.05–2.00 | 0.15–1.20 | Hard error outside |
| Frontal area | 0.3–10.0 m² | 0.8–5.0 | Hard error outside |
| Air density | 0.5–1.6 kg/m³ | 1.0–1.3 | Hard error outside |
| Rolling resistance | 0.002–0.10 | 0.005–0.03 | Hard error outside |
| Longitudinal μ | 0.05–1.50 | 0.10–1.20 | Hard error outside; 0 blocked |
| Fuel tank | 5–200 L | 20–120 | Hard error outside |
| Fuel density | 0.65–0.90 kg/L | 0.70–0.85 | Hard error outside |
| BSFC minimum | 150–600 g/kWh | 200–400 | Hard error outside |
| Idle fuel flow | 0–5 L/h | 0.3–1.5 | Warn > 2 |
| Wheelbase | 1.5–5.0 m | 2.2–3.4 | Hard error outside |
| CG height | 0.2–1.2 m | 0.35–0.75 | Hard error outside |
| Drive axle share | 0–1 | 0.4–0.7 (FWD/RWD) | Hard error outside |
| Engine inertia | 0–2 kg·m² | 0.1–0.4 | Warn 0 |
| Launch RPM | idle–redline | 1,500–5,000 | Hard error outside |
| Clutch capacity | 10–5,000 N·m | 1.2–1.5 × peak torque | Warn below peak torque |
| Grade | −60% to +60% | −20% to +20% | Hard error outside; warn outside typical |
| Reaction time | 0–3 s | 0.3–2.0 | Warn > 2 |
| Brake decel cap | 0–20 m/s² | 4–12 | Optional; warn outside |

Cross-field rules:
- Peak-power implied torque ≤ peak torque × 1.02.
- Redline > peak-power RPM and > peak-torque RPM.
- Gear count equals supplied ratios.
- Post-shift RPM > idle.
- Curve points sorted and inside idle–redline.
- `a_eff > 0` for braking.
- Demand power at the selected gear ≤ engine capability; otherwise recommend a gear.

No accepted input may produce `NaN` or `Infinity`. If a computation encounters a non-finite intermediate, it returns a blocked result with a diagnostic.

## 12. Unit conversions

| Quantity | Conversion | Display examples |
|---|---|---|
| Engine speed | `ω = N·π/30` | rpm |
| Speed | `m/s = km/h / 3.6`; `m/s = mph × 0.44704` | km/h, mph |
| Power | `kW = W/1000`; `PS = W/735.49875`; `hp = W/745.699872` | kW, PS, hp |
| Torque | `lbf·ft = N·m × 0.737562` | N·m, lbf·ft |
| Mass | `lb = kg × 2.2046226` | kg, lb |
| Distance | `ft = m × 3.2808399`; `mi = m / 1609.344` | m, ft, mi |
| Area | `ft² = m² × 10.7639104` | m², ft² |
| Fuel volume | `US gal = L × 0.2641721`; `UK gal = L × 0.2199692` | L, gal |
| Economy | `US MPG = 235.214583 / (L/100km)`; `UK MPG = 282.480936 / (L/100km)`; `km/L = 100 / (L/100km)` | L/100 km, km/L, MPG |
| Grade | `θ = atan(grade_pct/100)`; `grade_pct = 100·tanθ` | %, ° |
| Angle | `rad = deg × π/180` | rad, ° |
| Temperature | `K = °C + 273.15` | °C |
| Air density | user-supplied kg/m³ | kg/m³ |

Rules:
- Convert at the UI boundary and, if a non-SI API is ever introduced, at the adapter boundary. Never store display units.
- Round only for display; preserve full precision in queries and snapshots.
- Unit changes must not change the physics or mark a saved vehicle dirty.
- Conversion round-trips are tested with tolerance appropriate to the quantity.

## 13. Worked hand-check vectors

These are **hand calculations**, not simulation outputs. They define expected formula behaviour for the engine tests. Full acceleration/gear-shift results require the numerical solver and are validated by regression fixtures in the validation phase.

### V1 — Engine power
`T = 300 N·m` at `5,000 rpm`.
`ω = 5000 × π/30 = 523.5988 rad/s`.
`P = 300 × 523.5988 = 157,079.6 W = 157.08 kW = 213.57 PS = 210.65 hp`.

### V2 — Wheel torque and force
`T_e = 300 N·m`, `i_g = 4.20`, `i_f = 3.55`, `η_t = 0.92`, `r = 0.32 m`.
`T_w = 300 × 4.20 × 3.55 × 0.92 = 4,115.16 N·m`.
`F_trac = 4,115.16 / 0.32 = 12,859.9 N`.

### V3 — Speed at redline
At `6,500 rpm` in the same gear: `ω_e = 680.6784 rad/s`.
`ω_w = 680.6784 / (4.20 × 3.55) = 45.65 rad/s`.
`v = 45.65 × 0.32 = 14.61 m/s = 52.59 km/h`.

### V4 — Effective mass
`m = 1,480 kg`, `I_w = 3.6 kg·m²`, `I_e = 0.22 kg·m²`, `r = 0.32 m`, `i_g·i_f = 4.20 × 3.55 = 14.91`.
`m_eff = 1480 + 3.6/0.32² + 0.22 × (14.91/0.32)² = 1,992.77 kg`.
The rotating components add **512.77 kg** of equivalent mass in first gear — a material effect that a naive `F/m` model ignores.

### V5 — Aerodynamic drag
`ρ = 1.225 kg/m³`, `C_d = 0.32`, `A = 2.20 m²`.
At `30 m/s`: `F_drag = 0.5 × 1.225 × 0.32 × 2.20 × 900 = 388.08 N`.
At `27.7778 m/s` (100 km/h): `F_drag = 332.72 N`.
Drag power at 30 m/s = `388.08 × 30 = 11,642 W = 11.64 kW`.

### V6 — Grade and rolling resistance
`m = 1,500 kg`, 5% grade: `θ = atan(0.05) = 2.8624°`.
`F_grade = 1500 × 9.80665 × sin(2.8624°) = 734.58 N`.
`F_roll = 1500 × 9.80665 × 0.01 × cos(2.8624°) = 146.92 N`.
At 100 km/h, total resistance = `332.72 + 146.92 + 734.58 = 1,214.22 N`; wheel power = `33.73 kW`.

### V7 — Braking
As in §7.4: 100 km/h, μ = 0.90, 1 s reaction, level → `43.71 m` braking, `27.78 m` reaction, `71.49 m` total, `4.15 s`.
5% downhill: `46.34 m` braking. 5% uphill: `41.46 m` braking.

### V8 — Fuel flow
At 100 km/h on level road with `m = 1,500 kg`, `C_d·A = 0.704 m²`, `C_rr = 0.01`, `η_t = 0.92`:
wheel resistance = `332.72 + 147.10 = 479.82 N`; `P_wheel = 13.33 kW`; `P_engine = 14.49 kW`.
With `BSFC = 300 g/kWh` and petrol density `0.745 kg/L`:
fuel mass = `300 × 14.49 / 1000 = 4.346 kg/h`; volume = `4.346 / 0.745 = 5.83 L/h`; economy = `5.83 L/100 km`.
The BSFC value is an input; this vector checks arithmetic, not engine realism.

### V9 — Traction limit
`m = 1,480 kg`, RWD, dry μ = 0.90, static rear share 0.50:
`F_z,rear = 1480 × 9.80665 × 0.50 = 7,256.9 N`; `F_trac,max = 6,531.2 N`.
The first-gear demand in V2 is `12,859.9 N`, so the launch is **traction-limited** by a wide margin. As speed rises, demand falls and load transfer changes; the solver must find the crossover, not assume it.

### V10 — Nameplate consistency
`P_peak = 280 kW` at `6,500 rpm` implies `T = 280,000 / 680.6784 = 411.35 N·m`.
If the stated peak torque is `450 N·m`, the data is plausible (411.35 < 450). If the stated peak torque is `400 N·m`, the data is inconsistent and must be blocked with a correction suggestion.

## 14. Accuracy expectations and validation plan

MOTTRIX does **not** claim a fixed accuracy percentage. Model error depends on the vehicle, tires, launch, surface, temperature, and driver. The following validation approach starts with the Phase 04 engine gates (items 1–3 and 5) and continues through the Phase 12 validation phase (items 4, 6–7):

1. **Formula-level tests** against the hand vectors in §13 and published textbook relations.
2. **Invariant tests:** more mass cannot improve acceleration; higher drag cannot increase top speed; more grip cannot worsen a traction-limited launch beyond solver tolerance; braking distance grows with speed; a level-road cruise has near-zero net force.
3. **Regression fixtures** for representative configurations: traction-limited, power-limited, redline-limited, diesel low-end torque, and graded road.
4. **Public reference comparison:** record publicly available manufacturer or instrumented-test figures for three reference vehicles, with sources and test conditions. Report deltas; do not tune coefficients to match a single car.
5. **Convergence:** 20/10/5 ms integration steps within 1% for event times and top speed.
6. **Sensitivity:** document which inputs dominate error (μ, launch RPM, shift time, BSFC, Cd, mass).
7. **Disclose, don’t smooth:** if results differ from references by more than the documented model envelope, state the likely cause rather than adjusting constants silently.

## 15. Model versioning

- Engine semver is independent of the application version.
- **Patch:** implementation fix or numerical bug that does not intentionally change expected outputs beyond fixture tolerance.
- **Minor:** new optional input, new module, new output, additional diagnostics.
- **Major:** changed equation, constant, default factor, sign convention, or output semantics.
- Every saved snapshot records the engine version. Updating the engine does not mutate old snapshots; recomputation creates a new snapshot.
- Changing a derived-curve factor, BSFC shape, or default μ is a model change requiring a version decision, fixture updates, and documentation.

## 16. References

- Gillespie, T. D., *Fundamentals of Vehicle Dynamics*, SAE International, 1992.
- Milliken, W. F., and Milliken, D. L., *Race Car Vehicle Dynamics*, SAE International, 1995.
- Heywood, J. B., *Internal Combustion Engine Fundamentals*, 2nd ed., McGraw-Hill, 2018.
- Wong, J. Y., *Theory of Ground Vehicles*, 4th ed., Wiley, 2008.
- Pacejka, H. B., *Tire and Vehicle Dynamics*, 3rd ed., Butterworth-Heinemann, 2012.
- *Bosch Automotive Handbook*, current edition, Robert Bosch GmbH.
- SAE J1263, *Road Load Measurement and Dynamometer Simulation Using Coastdown Techniques* (reference for road-load concepts; not a direct implementation in v1).

These references inform the models; MOTTRIX does not reproduce their full scope.

## 17. Glossary

| Term | Definition |
|---|---|
| **Brake-specific fuel consumption (BSFC)** | Fuel mass per unit of brake work, g/kWh. Lower is more efficient. |
| **Crank power/torque** | Values at the engine flywheel, before transmission losses. |
| **Drag coefficient (Cd)** | Dimensionless measure of aerodynamic resistance for a given shape and reference area. |
| **Effective mass** | Vehicle mass plus the equivalent mass of rotating components in the current gear. |
| **Final drive** | Fixed gear reduction between the transmission output and the driven wheels. |
| **Grade** | Rise divided by run, expressed as a percentage; converted to angle by `atan`. |
| **Load transfer** | Shift of normal force between axles under acceleration or braking. |
| **Peak μ** | Maximum longitudinal friction coefficient before significant slip in this model. |
| **Rolling resistance coefficient (Crr)** | Ratio of rolling resistance to normal load. |
| **Slip ratio** | Difference between wheel surface speed and vehicle speed, normalized by vehicle speed. Not modelled as a curve in v1. |
| **Test mass** | Curb mass plus driver/cargo, used for all dynamics. |
| **Tractive force** | Force at the tire contact patch available to propel the vehicle. |
| **Wheel torque** | Torque delivered to the driven wheels after gearbox, final drive, and efficiency. |
