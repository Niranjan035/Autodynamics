# UX Patterns

**Purpose:** Define how MOTTRIX behaves, independent of visual styling. Visual tokens and components live in the [Design System](design-system.md).
**Principle:** Every interaction must change a real input, reveal a real phenomenon, or preserve the user’s work.

---

## 1. Experience principles

1. **Visible cause and effect.** Inputs and results sit together; the changed parameter remains identifiable after recompute.
2. **No dead ends.** Every empty, error, and loading state offers a next action.
3. **No false certainty.** Derived data is labelled; unavailable results say why.
4. **No silent state changes.** Stale, updating, saved, and unsaved states are explicit.
5. **The instrument disappears.** Users think about the vehicle, not the interface.
6. **Density with air.** Technical density is welcome; visual crowding is not.
7. **Accessible by construction.** Keyboard, focus, contrast, and chart alternatives are part of the component contract.

## 2. Page archetypes

### 2.1 Cockpit
- Vehicle identity header.
- Instrument strip: only real data. Configuration facts before simulations exist; simulated metrics only after a run.
- Module launcher: numbered modules, one-sentence purpose, last-run status.
- Empty state with preset/manual/import paths.
- No marketing hero, no decorative vehicle render, no fake gauges.

### 2.2 Module workspace
- Breadcrumb and page header with the module’s core question.
- Instrument strip (3–5 metrics).
- Parameter rail (left) and result stage (right).
- Status line: “Updated 14:32:08 · model 0.1.0 · standard step”.
- Model notes near the result, with a link to Learn.
- Tables and charts share the same engine result object.

### 2.3 Vehicle configuration
- Preset-first creation; manual configuration available without a preset.
- Grouped sections with a sticky section index on desktop.
- Validation summary at the top and inline beside fields.
- Sticky save/cancel bar, unsaved-changes guard.
- No simulation results in the edit form; configuration is a deliberate mode.

### 2.4 Garage
- Vehicle rows/cards with the facts needed to choose: name, layout, mass, power, torque, updated.
- Search and sort once the list exceeds five items.
- Actions: Open, Edit, Duplicate, Export, Delete. Delete is destructive and explicit.
- Empty state mirrors the first-run experience.

### 2.5 Learn
- Reading layout, 72ch, grouped by module.
- Equation, symbols, assumptions, limitations, related module.
- A slide-over version preserves module context; the full page is for browsing.
- Searchable once content exceeds ~12 topics.

### 2.6 Settings
- Units, data management, accessibility, about/version.
- Preferences apply immediately and persist; destructive data actions require confirmation.
- No account or billing surfaces in v1.

## 3. Simulation interaction model

### 3.1 Live versus explicit

| Module | Recomputation | User-facing status |
|---|---|---|
| Engine | Live after 150 ms | “Updating…” → “Updated” |
| Gearbox | Live immediately | Same |
| Acceleration | Live after 250 ms | Same + “Pin run” |
| Braking | Live immediately | Same |
| Fuel | Live after 200 ms | Same |
| Road | Live immediately | Same |

Rules:
- The last result is **stale** the moment an input changes. Stale results are visibly de-emphasized and labelled; they are never presented as current.
- If inputs become invalid, results are suppressed with an inline explanation. Do not keep showing old values as if valid.
- Pin/save actions capture a complete immutable snapshot (normalized inputs + result + engine version). Pinned runs survive parameter changes and can be compared.
- Charts do not animate on updates. A first mount or explicit “Run” may animate once.
- The compute status is announced politely, not on every keystroke.

### 3.2 Pinning and comparison
- “Pin run” is secondary, always available when a valid result exists.
- Pinned runs appear in a compact tray above the chart with name, key metric, and remove action.
- Maximum three overlays (including current). More requires removing one; explain rather than silently ignoring.
- Comparison series use the same units and axes. If units change, all overlaid series convert together.
- Pinned runs from a different engine version show a version badge; comparison is allowed with a note, but the UI never implies identical methodology.

### 3.3 Assumptions and warnings
- Every result includes a model-notes block with assumptions.
- Warnings are specific: which input, which mechanism, what to try.
- Example: “Launch is traction-limited: requested wheel force exceeds μ·Fz at the driven axle. Increase grip, reduce launch RPM, or lower first-gear torque.”
- Never hide a warning behind a tooltip or a single icon.
- Errors block the result and explain the physical or numerical reason.

### 3.4 Units
- A global unit system (metric/imperial) plus a power unit preference (kW/PS/hp) and fuel-economy unit.
- Stored values are SI. Switching units changes labels and converted values only.
- Inputs convert on blur, not on each keystroke, to prevent round-trip jitter.
- Results expose the unit in the same visual position after switching; layout must not jump.
- Charts convert axes and tooltips together. The underlying series does not change.
- Unit changes never dirty a saved vehicle.

## 4. Forms

### 4.1 Anatomy
Label → control → helper/error. Optional micro-label for section context. Units inside the control, right-aligned. Related fields grouped (e.g., peak power + RPM).

### 4.2 Validation timing
- **On change:** parse and format; clear resolved errors.
- **On blur:** range and dependency errors.
- **On submit:** all errors; focus the summary.
- **Cross-field:** after both fields are touched, and on submit.
- Do not show “required” before the user has interacted, except when the field is cleared.
- Do not validate an incomplete numeric string as an error while typing (`-`, `.`, `1e`).
- Errors persist until corrected, not until the next keystroke.

### 4.3 Error copy
Every error answers: what is wrong, why it matters, how to fix it.

| Bad | Good |
|---|---|
| Invalid input | Redline must be higher than peak-power RPM (6,500). |
| Value out of range | Mass must be between 50 and 10,000 kg. |
| Error | Peak power implies 468 N·m at 6,500 rpm, above the stated 450 N·m peak torque. Raise peak torque or lower peak power. |
| Something went wrong | Simulation could not run: no traction at the driven axle (μ = 0). Set a surface grip above 0. |

### 4.4 Warnings versus errors
- **Error:** physically impossible or numerically invalid; blocks save/run.
- **Warning:** unusual but valid; allows save/run; requires no acknowledgement unless destructive.
- **Info:** explains a derivation or assumption.
- Never turn a warning into a blocking error without a model justification.

### 4.5 Unsaved changes
- Editing a vehicle form creates a draft. Navigating away prompts: “Discard unsaved changes?” with Stay/Discard.
- Browser refresh/close uses the native beforeunload prompt only when a draft is dirty.
- Simulation parameter changes are live and do not prompt; pinned runs are in-memory unless saved.
- Import and delete are confirmed explicitly.

## 5. Feedback and state

### 5.1 Loading
- App shell renders immediately; route content is lazy.
- Skeletons mirror the final layout: header, metrics, chart rectangle, table rows.
- No spinner for a local computation under 150 ms. After 150 ms, show “Updating…” and keep layout stable.
- Route chunk loading shows a shell-level progress bar and a reserved content area.
- Never show a full-screen spinner after the shell is interactive.

### 5.2 Empty
- Explain what will appear and why it matters.
- Provide one primary action and one secondary (e.g., “Create vehicle” / “Import”).
- Never show a chart with invented sample data.
- Empty module with no active vehicle: explain and link to Garage; do not auto-create.

### 5.3 Error
- Inline where possible; route-level for render/load failures.
- Provide retry when retry is meaningful; provide export when data is at risk.
- Include a short error ID for support; hide stack traces in production.
- A failed chart must not remove the metrics, inputs, or table.

### 5.4 Success
- Quiet and local: “Saved 14:32”, “Copied”, “Download started”.
- Toasts only for cross-page actions or actions without an inline anchor.
- No celebratory animation, no sound, no confetti.

### 5.5 Stale
- Amber hairline notice above the affected result: “Inputs changed. This result used the previous values.”
- The old result remains inspectable for comparison but is visibly de-emphasized.
- Recompute happens automatically where live; for explicit runs, the notice includes a “Recompute” action.

## 6. Charts and tables as UX

- Every chart answers one question stated in its header.
- Axis labels include units; series are directly labelled where possible.
- Event markers (100 km/h, shift, traction limit) are annotated, not just coloured.
- Hover is an enhancement, not the only way to read values; a data table is always available.
- Charts never animate values that imply physical motion; the chart is a measurement, not a dashboard toy.
- The chart type must match the relationship: continuous variables → line; categories → bar; force composition → stacked/grouped bar. No pie charts.
- Tables are the canonical precise view; charts are the perceptual view. Both derive from the same result object.
- Sorting and selection are keyboard accessible; numeric columns right-align.
- Empty charts show a reason, not empty axes.
- Downsampling must preserve peaks and events; the UI states when the view is downsampled for performance.

## 7. Units and number formatting

- Display with `Intl.NumberFormat` using the user’s locale, but keep a consistent number of decimals per metric within a view.
- Suggested precision: mass 0 kg, power 0–1 kW, torque 0–1 N·m, speed 0–1 km/h, time 0.01 s, distance 0.1 m, fuel 0.1 L/100 km, μ 0.01, Cd 0.01, ratio 0.01.
- Do not pad insignificant zeros in prose; tables may align with fixed decimals for scanability.
- Very large/small values use scientific notation only where the quantity warrants it (e.g., drag force in N is always readable; avoid exponent notation in normal ranges).
- Negative zero is normalized to zero.
- Unavailable values are `—`, never `0`, `NaN`, `Infinity`, or blank.
- Use a thin space between value and unit; `°C` and `%` follow the value with a normal space or no space per SI convention used consistently.
- Imperial display: mph, ft, lb, hp, lb·ft; fuel in US MPG; do not mix metric and imperial within one view unless the user explicitly overrides a unit.

## 8. Content and microcopy

### Voice
Direct, technical, calm. Short sentences. Specific nouns. No exclamation marks. No anthropomorphism (“the car wants…”). No marketing adjectives in the product UI.

### Patterns
- Buttons: verb + object — “Save vehicle”, “Pin run”, “Export CSV”, “Open engine”.
- Empty titles: state the situation — “No vehicles yet”, “No result for these inputs”.
- Warnings: mechanism + consequence + action.
- Tooltips: definition first, formula second, range third.
- Units: always explicit.
- Errors: no blame; no “oops”; no “something went wrong”.
- Derived data: “Derived from nameplate peaks — approximate shape.”
- Model limits: “Not modelled: tire slip curve, brake fade, ABS cycling.”

### Terminology consistency
Use the definitions in the [Product Brief §9](../product/product-brief.md#9-terminology-and-data-semantics). Do not alternate between “mass”, “weight”, and “curb weight”. Label “Vehicle mass (test)” and explain inclusions.

## 9. Onboarding

- No modal tour, no carousel, no forced account.
- First-run value comes from a preset and a working simulation.
- Preset cards show enough facts to choose: layout, mass, power, torque, “best for”.
- “Add to garage” is one action; “Customize first” is the alternative.
- Units default to metric; a compact switch is available in the topbar or Settings.
- A single, dismissible inline note explains that results are engineering estimates with model notes.
- The first simulation should be one click from the Cockpit after a vehicle exists.

## 10. Keyboard and shortcuts

- Everything must work without shortcuts.
- Global: `Tab`/`Shift+Tab`, `Enter`/`Space`, `Escape` to close overlays, `?` for shortcut help (Phase 11).
- Segmented controls/tabs: arrow keys, Home/End.
- Sliders: arrows, Page Up/Down, Home/End.
- Tables: arrow navigation only if a grid pattern is implemented; otherwise native tab order.
- Dialogs: focus trap, initial focus, restore on close.
- Route change: focus page heading and announce the page.
- Optional go-to shortcuts (`g` then `c`, `g` then `a`) are additive and never override browser or screen-reader shortcuts.
- Do not bind single-letter shortcuts while an input is focused.

## 11. Responsive interaction

- Desktop prioritizes simultaneous input and result visibility.
- On mobile, controls and results cannot be visible together indefinitely; use a bottom sheet for parameters and keep the primary metric visible.
- Sticky action bars must not cover chart tooltips or the last table row; add safe-area padding.
- Hover-only affordances are duplicated with focus/click behavior.
- Tables become scrollable, not card-transformed, when the data is comparative; card transformation loses column meaning.
- Charts preserve axis labels at 360 px; if impossible, switch to a compact labelled list as the primary view.
- Touch targets ≥ 44 px; sliders ≥ 44 px interaction height.
- Orientation changes preserve state.

## 12. Destructive and irreversible actions

- Delete vehicle: confirmation names the vehicle and states that saved runs are deleted. Require explicit “Delete vehicle”.
- Clear local data: second confirmation with typed word `DELETE` or an explicit checkbox; offer export first.
- Discard draft: confirmation with Stay/Discard; destructive button is not the default focus.
- Overwrite import: never overwrite; import creates a new vehicle.
- Undo is offered where technically safe (e.g., deleting a pinned run in-session). Vehicle deletion is not undoable in v1; be explicit.

## 13. Anti-patterns (reject in review)

- A button that only shows a toast saying “Coming soon”.
- Fake charts, sample data presented as results, or hard-coded 0–100 times.
- Disabled primary actions without an explanation.
- Clamping an out-of-range value silently.
- Hiding assumptions in a footer, tooltip, or external PDF.
- Auto-running a simulation with stale inputs after a unit switch.
- Re-animating charts on every slider movement.
- Modals for content that should be a page; pages for quick confirmations.
- Nested scroll areas that trap the wheel.
- Error messages that expose stack traces or internal class names.
- Colour-only warnings or series identification.
- Score/count-up animations for engineering values.
- Generic dashboard KPI cards with no physical meaning.

## 14. UX QA checklist (per phase)

- [ ] Every control has a real effect and a visible state.
- [ ] Every result has units, model version, assumptions, and a limitation link.
- [ ] Every invalid input produces a specific, associated message.
- [ ] Stale and updating states are distinguishable from current results.
- [ ] Charts have a text summary and data-table alternative.
- [ ] Keyboard-only completion of the primary journey.
- [ ] Screen-reader smoke test of the primary journey.
- [ ] Reduced-motion mode verified.
- [ ] 360 px, 768 px, 1024 px, 1440 px layouts verified.
- [ ] Light theme not exposed until complete.
- [ ] No console errors or unhandled rejections in the primary journey.
- [ ] No horizontal page scroll at 360 px.
- [ ] Empty, loading, error, and success states reviewed for every async surface.
- [ ] Copy reviewed for units, terminology, and claim strength.
