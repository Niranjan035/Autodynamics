# User Journeys

This document defines the end-to-end experience the UI must support. It is the acceptance basis for Phases 02–11. Routes referenced here are specified in [Navigation & Routes](../architecture/navigation-and-routes.md).

---

## 1. Personas

### Maya — mechanical engineering student
- 21, third-year automotive engineering.
- Comfortable with equations, not with opaque software.
- Uses a laptop, often in a dorm or library, sometimes on a phone between lectures.
- Wants to see *why* a result changes and to reproduce a lecture example.
- Will abandon a tool that hides its assumptions or produces unexplained numbers.

**Success for Maya:** she changes final drive, sees top speed fall and acceleration rise, opens the model note, and can explain the trade-off.

### Daniel — automotive enthusiast
- 34, software engineer, weekend track-day driver.
- Knows power, torque, gearing, and drag conceptually; not a dynamics specialist.
- Wants to compare plausible modifications and understand feel.
- Impatient with forms; expects immediate feedback and polished interaction.
- Will notice fake data and dead controls.

**Success for Daniel:** he duplicates a preset, changes mass and tire grip, compares two acceleration runs, and saves the configuration in under five minutes.

### Priya — vehicle dynamics engineer
- 41, works on longitudinal performance and brake systems.
- Needs SI consistency, credible assumptions, reproducibility, and exportable evidence.
- Uses a large desktop monitor and keyboard shortcuts.
- Will interrogate model limits and input validation.

**Success for Priya:** she can trace every displayed value to an equation, see the model version and input hash on a saved run, and know exactly which effects are excluded.

---

## 2. Journey map overview

```mermaid
flowchart LR
  A[First visit] --> B[Choose preset or manual]
  B --> C[Review & save vehicle]
  C --> D[Cockpit]
  D --> E[Engine]
  D --> F[Gearbox]
  D --> G[Acceleration]
  D --> H[Braking]
  D --> I[Fuel]
  D --> J[Road]
  E --> K[Learn / model notes]
  F --> K
  G --> K
  H --> K
  I --> K
  J --> K
  G --> L[Compare / pin run]
  H --> L
  L --> M[Save / export]
```

---

## 3. Journey 01 — First run

**Trigger:** user opens `/` with no saved vehicles.
**Goal:** understand the product and reach a meaningful result quickly.

1. User sees a full-page **Cockpit empty state**:
   - one-line proposition: “Configure a vehicle. Change a parameter. See the physics.”
   - three preset cards with name, layout, mass, power, torque, and a short “best for” line;
   - secondary actions: “Configure manually” and “Import vehicle (.json)”.
2. User selects a preset. A side panel previews the full specification in read-only form, with a clear **“Add to garage”** primary action and “Customize first” secondary action.
3. “Add to garage” creates the vehicle, sets it active, shows a toast (“Reference Sports Coupe added”), and opens the Cockpit. No blocking tour or modal carousel.
4. Cockpit shows the vehicle identity, a specification summary, and the module launcher. Metrics that require simulation are marked “Run Acceleration” rather than showing fabricated values.
5. User opens Acceleration. Sensible defaults are selected (level road, dry asphalt, automatic run).
6. Result appears with summary metrics and a speed–time chart. A note states the model version and key assumptions.
7. User changes mass. Results update after a short debounce. A subtle status line reads “Updated” and the chart does not re-animate.

**Success:** first simulation result in under three minutes from first paint.
**Edge cases:**
- Import invalid JSON → modal with a plain-language error and the offending path; nothing is saved.
- Preset creation fails (storage unavailable) → error state with retry and “download configuration instead”.
- Reduced motion enabled → no entrance animations; results still announced.

**Acceptance criteria**
- No vehicle is created until the user confirms.
- Preset data is labelled as a reference engineering baseline, not a manufacturer claim.
- Empty state is functional at 360 px and keyboard-only.
- After creation, active vehicle survives a refresh.

---

## 4. Journey 02 — Configure or edit a vehicle

**Trigger:** “Configure manually”, “Edit vehicle”, or Garage → New.
**Goal:** enter a coherent vehicle specification with confidence.

1. Form is grouped into **Identity**, **Mass & chassis**, **Engine**, **Transmission**, **Wheels & tires**, **Aerodynamics**, **Fuel**, **Advanced dynamics**.
2. Each field has a label, unit suffix, helper text, and a tooltip with definition and valid range.
3. Validation occurs on blur and on submit:
   - format errors immediately;
   - range warnings appear inline but do not block unless physically impossible;
   - cross-field checks (redline > peak-power RPM > idle; gear count matches ratios; nameplate power/torque consistency) appear in a **Validation summary** at the top and next to affected fields.
4. “Save vehicle” is disabled only while errors exist; warnings allow save with acknowledgement.
5. Saving shows inline confirmation (“Saved just now”) and updates the active vehicle without losing module state.
6. “Duplicate” creates “Name (copy)” and opens it. “Delete” requires typed or explicit confirmation and explains that saved runs will also be removed.
7. “Export” downloads a versioned JSON file. “Import” accepts the same schema.

**Success:** a user can correct every error without guessing; no value is silently clamped.
**Edge cases:**
- User enters peak power that implies more torque at peak-power RPM than the stated peak torque → error with a suggested correction.
- Redline below peak-power RPM → error.
- Fewer gear ratios than declared gears → error on the transmission section.
- Unit switch mid-edit → displayed values convert, stored SI values unchanged, validation re-evaluates.

**Acceptance criteria**
- Keyboard-only completion is possible.
- The form restores unsaved edits after accidental navigation with a confirmation prompt.
- Data persists locally with a schema version; a failed migration never destroys the last valid data.

---

## 5. Journey 03 — Engine performance

**Trigger:** Cockpit → Engine, or deep link `/vehicles/:id/engine`.
**Goal:** understand torque and power delivery across the rev range.

1. Page opens with the active vehicle’s engine summary and a live torque/power chart.
2. Two curves share the RPM axis, with a secondary power axis or a clearly separated dual-axis treatment. Peak torque and peak power are marked with reference lines and readouts.
3. Changing idle, redline, peak torque, or peak power updates curves after debounce. Values are recomputed, never interpolated in the UI.
4. A **model badge** states whether the curve is nameplate-derived or user-supplied. Derived curves carry an explicit “approximation” note.
5. Hovering or focusing a curve reveals RPM, torque, power, and the gear-independent operating point. A “Show data” toggle exposes a table.
6. A warning appears if the nameplate values are inconsistent or if the curve produces non-physical behaviour.
7. “Model notes” opens the Learn sheet with equations, assumptions, and a link to the full documentation.

**Success:** user can explain where the engine is strongest and why power keeps rising after torque peaks.
**Edge cases:** zero torque at redline → warning but valid display; single-point custom curve → blocked with a clear minimum-point requirement.

**Acceptance criteria**
- Power is always derived as `P = T·ω`; it is never independently fabricated.
- Chart has a text summary and a data table.
- Changing to imperial units changes labels and ticks, not the physics.

---

## 6. Journey 04 — Gearbox exploration

**Trigger:** Cockpit → Gearbox.
**Goal:** connect ratios to wheel torque, speed, and traction.

1. Page shows a gear selector, overall ratio, wheel torque, wheel speed, engine speed, and road speed for the current operating point.
2. A **wheel torque vs road speed** chart shows every gear as a sawtooth, with a traction-limit overlay and shift points.
3. Selecting a gear updates the readouts and highlights its segment. Keyboard arrow keys move between gears.
4. Changing final drive or an individual ratio updates all gears and shows the new top speed per gear.
5. A table compares ratios, overall ratio, speed at redline, torque multiplication, and percentage step between gears.
6. An inline explanation states: “Wheel torque = crank torque × gear ratio × final drive × efficiency.”

**Success:** user can see why first gear multiplies torque but limits speed.
**Edge cases:** ratio ≤ 0 blocked; ratio producing a post-shift RPM below idle warns; non-monotonic ratios warn but remain inspectable.

**Acceptance criteria**
- Chart and table derive from the same engine calculation.
- Gear selection is keyboard accessible and announced.
- Traction limit is labelled as a model cap, not a measured tire curve.

---

## 7. Journey 05 — Acceleration

**Trigger:** Cockpit → Acceleration.
**Goal:** estimate acceleration performance and understand its limits.

1. Page provides run settings: road grade, surface μ, launch RPM, shift time, integration quality (standard/precise), and target speeds.
2. A result is computed automatically after input changes (debounced) and clearly marked as updating during recompute.
3. Instrument strip shows 0–60 km/h, 0–100 km/h, 0–60 mph, 0–200 km/h, quarter-mile, and top speed — each with a unit and a confidence/assumption affordance.
4. Main chart can switch between speed–time, acceleration–time, distance–time, and force breakdown. Gear-shift moments are marked.
5. A results table lists events with time and distance.
6. Changing mass or power updates results; the previous run can be pinned for overlay comparison. Pinned runs are labelled with their inputs.
7. A **limiting factor** callout states whether the launch or a segment is traction-limited, power-limited, or redline-limited, with a link to the force chart.
8. “Model notes” lists launch, shift, inertia, traction, and grade assumptions.

**Success:** user can answer “what limits my 0–100?” without leaving the page.
**Edge cases:**
- Zero traction (μ=0) → valid model response with a prominent “no traction” state, not a crash.
- Redline speed in first gear below 60 km/h → 0–60 marked unreachable.
- Vehicle cannot reach a target → event shown as “not reached”.
- Very high power with low grip → traction-limited warning.

**Acceptance criteria**
- No stale result is presented as current after an input change.
- All events use SI internally, converted at render only.
- Results are deterministic and include engine version, input hash, and assumptions.
- Chart tables and screen-reader summaries cover every displayed event.

---

## 8. Journey 06 — Braking

**Trigger:** Cockpit → Braking.
**Goal:** compare stopping performance across speed, surface, grade, and reaction time.

1. Inputs: initial speed, road-surface preset (dry, wet, snow, ice, custom μ), reaction time, grade, and optional brake-system deceleration cap.
2. Summary shows stopping distance, braking distance excluding reaction, stopping time, and peak deceleration.
3. A distance-versus-speed chart and a deceleration trace are available, along with a surface comparison chart.
4. Switching surface updates both the result and the comparison table, with dry as the default reference.
5. A grade sign convention explains uphill versus downhill effects.
6. If the denominator of the stopping equation approaches zero or becomes negative, the result is blocked with a physical explanation (“grade exceeds available grip”).
7. Model note states constant-deceleration assumptions and excluded effects (ABS, fade, weight transfer dynamics, reaction variability).

**Success:** user can explain why wet-surface distance grows faster than speed and why downhill braking is longer.
**Edge cases:** reaction time 0 allowed; speed 0 shows an empty-but-valid state; μ=0 blocked with explanation.

**Acceptance criteria**
- Reaction distance is shown separately from braking distance.
- The selected surface preset is visibly identified; custom μ is not mislabelled.
- Comparison uses the same initial speed and grade.

---

## 9. Journey 07 — Fuel economy

**Trigger:** Cockpit → Fuel.
**Goal:** estimate fuel flow, economy, and range under stated assumptions.

1. Inputs: fuel type (petrol, diesel, E10, E85, custom density), BSFC source (preset/custom), accessory load, driving condition (steady speed or simplified urban/extra-urban/motorway profile), and start-stop toggle.
2. Results: fuel flow (L/h), economy (L/100 km), distance per litre, range on current tank, and CO₂ estimate only if a documented fuel-carbon factor is enabled.
3. A chart shows economy versus speed with the selected condition marked.
4. A load-sensitivity panel shows how low engine load increases BSFC.
5. The page clearly states that results are not homologation figures and exclude cold start, transient enrichment, and real traffic.

**Success:** user understands that fuel economy is an engine-efficiency model, not a mileage guarantee.
**Edge cases:** missing BSFC → use documented preset with a visible badge; tank capacity 0 blocked; speed 0 returns idle flow and “— L/100 km”, not division by zero.

**Acceptance criteria**
- Units support L/100 km, km/L, US MPG, and UK MPG without changing stored values.
- All assumed values are visible and editable.
- No CO₂ figure without a stated factor.

---

## 10. Journey 08 — Road and gradient

**Trigger:** Cockpit → Road.
**Goal:** quantify how grade changes resistance, gradeability, and performance.

1. Inputs: speed, gear (or automatic), grade (%, with degree equivalent), surface μ.
2. Outputs: drag, rolling, gradient, and net forces; wheel force available; gradeability limit; power required.
3. A force-breakdown chart shows contributions at the chosen operating point and across speed.
4. A grade slider changes results live; presets 0%, 5%, 10%, and −5% enable quick comparison.
5. A gradeability card states the steepest grade the vehicle can hold in the selected gear, and whether it is traction- or power-limited.
6. A speed-on-grade chart shows attainable speed for a range of grades.
7. Downhill behaviour notes that engine braking and brake thermal limits are not modelled.

**Success:** user can explain why a 10% grade costs far more power than the extra distance suggests.
**Edge cases:** grade beyond model warning range → allowed with explicit warning; negative grade below −30% → warning; gear whose redline speed is below selected speed → warning and automatic recommendation.

**Acceptance criteria**
- Grade conversion (`atan`) is shown and correct.
- Force components sum to the displayed net force within rounding.
- Chart and cards use the same operating point.

---

## 11. Journey 09 — Learn and model transparency

**Trigger:** “Model notes” anywhere, or `/learn`.
**Goal:** understand a model without leaving the task.

1. A slide-over panel opens from the right, preserving page state and focus return.
2. Content includes: plain-language explanation, equation, symbol table, assumptions, limitations, and a link to the full Learn topic.
3. Values from the current result can be referenced (for example, “your current mass is 1,480 kg”) without duplicating the engine.
4. “Open full topic” navigates to `/learn/:topic` with a back link.
5. Full topics are searchable and grouped by module.

**Success:** the user can connect the displayed number to its equation in under 30 seconds.
**Edge cases:** deep link to an unknown topic → accessible not-found state with topic index.

**Acceptance criteria**
- Panel traps focus, closes on Escape, and returns focus to the trigger.
- Content is readable at 200% zoom.
- Equations are rendered as text/HTML, not images.

---

## 12. Journey 10 — Return, compare, and persist

**Trigger:** returning user opens the app.
**Goal:** resume work without re-entering data.

1. Cockpit restores the last active vehicle and module shortcuts.
2. Garage lists vehicles with name, layout, power, mass, and last-updated time. Search and sort are available once more than five vehicles exist.
3. Saved runs appear in the vehicle’s activity list with module, timestamp, model version, and key metric.
4. Opening a saved run restores its input snapshot and result, marked “saved snapshot” rather than recomputed live.
5. “Compare” (Phase 11) overlays up to three pinned runs with matching modules.
6. Delete and export actions are available and confirmed.

**Success:** a user can resume a comparison after a week without losing context.
**Edge cases:** snapshot from an older model version → banner explains version and offers “recompute with current model”; incompatible schema → read-only view with export.

**Acceptance criteria**
- Local data has a schema version and migration path.
- Deleting a vehicle requires explicit confirmation and states the consequence for runs.
- A saved snapshot is never silently recomputed.

---

## 13. Cross-journey failure and recovery rules

| Situation | Required behaviour |
|---|---|
| Invalid input | Inline error, field association, error summary, results suppressed or marked stale — never a fabricated fallback. |
| Simulation cannot run | Specific diagnostic with the offending parameter and a suggestion; preserve other inputs. |
| Storage quota exceeded | Non-destructive error, export option, retry; do not drop existing data. |
| Corrupt local data | Load last valid backup, show recovery notice, offer export of raw data. |
| Route to missing vehicle | Vehicle-not-found page with Garage link; no redirect loop. |
| Backend unavailable (API mode) | Adapter surfaces a typed error; no partial writes; local preferences remain usable; retry when reachable. |
| Slow computation | Progress state after 150 ms; cancel not required if under 1 s; results announced on completion. |
| Unsupported browser | Feature-detection notice with supported-browser guidance; no blank screen. |

---

## 14. Journey-level acceptance checklist

- [ ] Every journey is completable with keyboard only.
- [ ] Every journey preserves active vehicle context across navigation and refresh.
- [ ] Every result has a unit, model version, assumptions, and limitation link.
- [ ] Every destructive action is confirmed and reversible where feasible.
- [ ] Every error names the field and explains the fix.
- [ ] Every chart has a text alternative and a data-table toggle.
- [ ] No journey requires reading documentation to complete.
- [ ] Mobile layouts preserve all actions, with no hover-only affordance.
