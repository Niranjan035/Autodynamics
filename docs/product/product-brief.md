# Product Brief

**MOTTRIX** — Understand the Physics. Experience the Performance.

| | |
|---|---|
| Product type | Automotive performance & vehicle-dynamics simulation platform |
| Surface | Responsive web application, desktop-first |
| Business model | Not defined in v1. Build the best single-user engineering tool first. |
| Version | 1.0 scope defined below; this document governs Phases 01–13 |

---

## 1. The problem

Vehicle performance is usually presented as a finished number: a 0–100 time, a peak power figure, a braking distance. Those numbers hide the chain of physics that produced them. Existing tools sit at two unhelpful extremes:

1. **Single-purpose calculators** that return an answer with no curve, no comparison, and no statement of assumptions.
2. **Professional simulation suites** whose cost, data requirements, and interface complexity exclude students and enthusiasts.

The gap is a **transparent engineering workbench**: approachable enough to start in minutes, rigorous enough that every result can be inspected, challenged, and reproduced.

## 2. The product

MOTTRIX is organised around one **active vehicle** and a set of engineering modules that share the same physical model layer.

A user configures a vehicle once — mass, engine, gearing, wheels, aero, tires, fuel — then explores how each subsystem shapes performance. Parameter changes propagate through real equations. Charts expose the shape of the behaviour, not just an endpoint. Every result carries its assumptions, warnings, and model version.

### What makes it different

| Common alternative | MOTTRIX |
|---|---|
| One formula per page | One coherent vehicle model reused across all modules |
| A single answer | Curves, force breakdowns, and sensitivity to parameters |
| Hidden assumptions | Assumptions and limitations attached to every result |
| Generic dashboard aesthetics | An instrument-grade visual language built around telemetry |
| Fake or hand-waved outputs | Deterministic calculations with test vectors and model versions |
| Feature sprawl | Seven focused modules, each with a clear physical question |

## 3. Target users

### Primary — Mechanical engineering student
Studying vehicle dynamics, powertrains, or thermodynamics. Needs to connect lecture equations to visible behaviour, test “what if” questions, and understand why a result changes. Values clarity, units, and honest limitations more than pixel-perfect realism.

### Primary — Automotive enthusiast
Knows the vocabulary of power, torque, gearing, and drag. Wants to compare configurations, understand why a car feels a certain way, and explore modifications without buying software or building a spreadsheet.

### Secondary — Engineering professional
Uses the tool for early-stage intuition, quick sanity checks, and communication. Needs credible inputs, SI consistency, reproducible runs, and exportable evidence. Will notice unsupported claims and sloppy units immediately.

### Secondary — Educator / content creator
Needs a reliable demonstration surface for lessons, articles, and videos. Values stable presets, clear charts, and the ability to explain a result on screen.

## 4. Jobs to be done

1. *“When I change a parameter, show me what actually changed and why.”*
2. *“Help me build a credible vehicle without requiring a dynamometer sheet.”*
3. *“Let me compare two configurations without losing my place.”*
4. *“Show me the force balance, not just the final time.”*
5. *“Tell me when the model stops being valid.”*
6. *“Let me save, reopen, and reproduce a configuration.”*
7. *“Teach me the equation while I use it.”*

## 5. Product principles

1. **Physics first.** The simulation engine is the product’s core. UI exists to expose it, never to invent it.
2. **Transparent by default.** Assumptions, warnings, model version, and units are part of the result — not hidden in a help page.
3. **One vehicle, one truth.** Every module reads the same normalized vehicle model. No module-specific shadow parameters.
4. **Precision over decoration.** Hairlines, tabular numerals, and restrained colour. No gradients, glass panels, floating blobs, or ornamental animation.
5. **Interaction with intent.** Every control changes a real input or triggers a real action. No dead buttons, no fake charts.
6. **Progressive depth.** A first-time user can run a simulation in under three minutes; an expert can open advanced dynamics and inspect the full model.
7. **Failure is designed.** Invalid inputs produce clear, local errors — never `NaN`, a blank chart, or a silent clamp.
8. **Quality is cumulative.** Tests, accessibility, and model documentation are built with each phase, not retrofitted.

## 6. Scope — v1

### In scope

- Vehicle configuration with save, duplicate, delete, import, and export.
- Three engineering presets plus manual configuration.
- Engine torque/power curves with nameplate-derived or user-supplied data.
- Gearbox analysis: ratios, wheel torque, wheel speed, traction force, shift points.
- Acceleration: 0–60 km/h, 0–100 km/h, 0–60 mph, 0–200 km/h, quarter mile, top speed, curves.
- Braking: stopping distance/time, speed curves, road-surface comparison, grade and reaction time.
- Fuel: steady-state economy, range, driving-condition comparison, explicit BSFC assumptions.
- Road: grade, resistance breakdown, gradeability, performance on incline.
- Learn: user-facing explanations of models and limitations.
- Responsive, keyboard-accessible interface with metric/imperial display units.
- Local-first persistence with an optional backend (API mode) delivered in Phase 04.
- Saveable simulation snapshots with model version and input hash.

### Explicit non-goals for v1

- Lap-time or track simulation.
- Lateral dynamics, suspension geometry, ride comfort, or NVH.
- Tire slip-curve / Pacejka parameter identification.
- CFD or detailed thermal modelling.
- ABS, ESC, launch-control, or transmission-control strategy validation.
- EV battery, motor-efficiency-map, or hybrid energy management (architecture leaves room).
- Homologation, certification, insurance, or safety-critical use.
- Multiplayer collaboration, social feeds, or public sharing.
- Accounts and authentication in v1; schema leaves a clear extension point.
- Mobile-native apps.

### Deferred but designed for

- EV powertrain module (motor torque curve, regen, battery).
- Optimal shift strategy and torque-converter automatics.
- Custom drive cycles and GPS route import.
- Run comparison workspace and report export.
- Accounts, cloud sync, and share links.

## 7. Experience principles

- **The vehicle is the context.** The active vehicle persists across modules and is always visible. Users should never wonder which car they are editing.
- **Results update where possible, run explicitly where necessary.** Cheap calculations update live after a short debounce. Expensive or history-worthy runs are pinned explicitly. Stale results are always labelled.
- **Charts are instruments, not wallpaper.** Every chart answers a named question, has labelled axes and units, direct series identification, and an accessible data-table alternative.
- **Units are visible and changeable.** Display units never alter stored physics. API and engine remain SI.
- **Assumptions are one click away.** A persistent “Model notes” affordance sits beside results, not buried in a footer.
- **Warnings are specific.** “Nameplate power and torque are inconsistent by 4.2%; check the RPM points” — not “Invalid input”.

## 8. Success criteria

### Product

- A new user can create a vehicle from a preset and complete a first acceleration simulation in **under 3 minutes** without documentation.
- Every module exposes at least one **comparison** or **sensitivity** interaction (road surface, gear, grade, mass, speed).
- 100% of simulation results include model version, assumptions, and validation state.
- No reachable control is non-functional. No result is fabricated or hard-coded.

### Engineering

- Zero `NaN`/`Infinity` values reachable through the UI for any accepted input.
- Engine unit and branch coverage ≥ 90% on core equations.
- Deterministic outputs: identical inputs + model version ⇒ identical numeric outputs.
- Acceleration results converge within 1% when the integration step is halved.
- Golden fixtures shared between TS and any future Java port.

### UX and quality

- WCAG 2.2 AA: keyboard-operable, visible focus, contrast ≥ 4.5:1 for body text, charts have text alternatives.
- Responsive from 360 px to 1920 px; no horizontal page scroll at 360 px.
- Initial route JS (excluding lazily loaded charts) ≤ 180 kB gzip; simulation recompute ≤ 100 ms for typical vehicles on a mid-range laptop.
- No layout shift when results update; charts do not re-animate on parameter tweak.

## 9. Terminology and data semantics

Precision starts with labels. These definitions are canonical across UI, engine, API, and docs.

| Term | Meaning in MOTTRIX |
|---|---|
| **Test mass** | Total mass used in dynamics: curb mass + driver/cargo. The UI labels it “Vehicle mass (test)” with a tooltip. |
| **Peak power / torque** | Crank (flywheel) values unless explicitly marked otherwise. Drivetrain loss is applied through transmission efficiency. |
| **Redline** | Maximum engine speed used by the model. Rev limiter cuts torque at this speed. |
| **Wheel radius** | Rolling radius, not unloaded tire radius. A tire-size helper may estimate it; the value used is shown. |
| **Transmission efficiency** | Lumped mechanical efficiency from crank to driven wheel. Not a full loss map. |
| **Grade** | Rise / run × 100. Converted to angle with `atan` for force resolution. |
| **Road-surface μ** | Peak longitudinal friction coefficient used as a traction/braking cap. Not a slip-curve model. |
| **BSFC** | Brake-specific fuel consumption, g/kWh. A modelled or user-supplied engine efficiency assumption. |
| **Steady state** | Constant-speed operation with no acceleration. |
| **Snapshot** | A saved simulation containing inputs, result, model version, and input hash. |
| **Model version** | Semver of the calculation engine, independent of the application version. |

## 10. Voice and content

MOTTRIX speaks like a good engineering colleague: direct, specific, unexcited, and honest about uncertainty.

- Prefer **“estimated”** over implied certainty.
- Name the mechanism: “traction-limited”, “drag-dominated”, “below the torque peak”.
- Explain warnings with the input that caused them.
- Never market a model as “real-world accurate”. State what it includes and excludes.
- Units always carry a space and correct symbol: `320 N·m`, `147 kW`, `27.8 m/s`, `8.4 L/100 km`.
- Use sentence case for UI, uppercase micro-labels only for metadata.
- Avoid hype words: *revolutionary, seamless, cutting-edge, unleash, supercharge*.

## 11. Constraints

- The stack is fixed by the brief: React 19, TypeScript, Vite, Recharts, optional Three.js; Java/Spring Boot/JPA/MySQL; Vitest/RTL/JUnit/Mockito.
- Desktop is the primary experience; mobile must remain fully usable.
- Local-first v1: simulation must work without the backend.
- Simulation engine remains UI-independent and independently testable.
- No unnecessary dependencies. Every added package needs a stated reason and an owner.
- All engineering constants and assumptions must be documented.

## 12. Product risks

| Risk | Impact | Mitigation |
|---|---|---|
| Model scope creep (“just add a track mode”) | Delays, shallow quality | Non-goals list; new modules require a phase and ADR |
| Nameplate data inconsistency | Misleading curves | Validation, derived-curve labelling, optional full torque curve |
| Users treat estimates as certified | Trust and safety | Persistent assumptions, disclaimer, no homologation language |
| Beautiful UI hides weak physics | Product credibility | Engine tests and hand-check vectors gate UI phases |
| Over-engineered state/back end too early | Lost velocity | Local-first, repository ports, backend sequenced after the engine/vehicle contract |
| OneDrive/build-tool friction | Environment failures | Relocate or exclude build folders before Phase 02 |
| Chart performance with dense series | Jank | Downsample, lazy-load charts, disable update animations |

## 13. Definition of product success for v1

A mechanical engineering student can open MOTTRIX, build a plausible vehicle from a preset, change the final drive, watch top speed and acceleration trade off, read why, switch units, compare two runs, save the configuration, and explain the result to someone else — without encountering a single unexplained number.
