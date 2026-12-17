# Frontend Architecture

**Stack:** React 19.3, TypeScript 7.0 (strict), Vite 8.4, React Router 7.18, Recharts 3.11, CSS Modules + design tokens. Vitest 5 + React Testing Library.
**Scope:** Phase 02 onward. This document defines structure and rules, not implementation.

---

## 1. Design goals

- Keep the simulation engine physically and structurally separate from React.
- Make feature boundaries obvious so modules can be built in sequence without cross-coupling.
- Prefer the platform: CSS, native inputs, semantic HTML, and a small number of focused dependencies.
- Make loading, empty, stale, and error states first-class rather than afterthoughts.
- Deliver a dense desktop instrument without sacrificing mobile or keyboard use.

## 2. Application shape

Single-page application, client-rendered, with route-level code splitting. No server-side rendering in v1: the product is a local-first instrument, and SEO is not a primary channel. Public Learn content may be pre-rendered in Phase 13 if acquisition requires it; it must not force SSR on simulation routes.

```mermaid
flowchart TB
  ROUTER[React Router] --> SHELL[AppShell]
  SHELL --> NAV[Sidebar + Topbar]
  SHELL --> OUTLET[Route Outlet]
  OUTLET --> PAGES[Feature Pages]
  PAGES --> UI[UI primitives]
  PAGES --> CHART[Chart components]
  PAGES --> STORE[Stores / hooks]
  STORE --> ENGINE[Pure simulation engine]
  STORE --> PORTS[Repository ports]
  PORTS --> LOCAL[localStorage adapters]
  PORTS --> API[HTTP adapters]
```

## 3. Directory structure

```
frontend/
├── public/
│   ├── favicon.svg
│   └── fonts/                      # self-hosted WOFF2 (if not using @fontsource)
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── router.tsx              # route table, lazy imports
│   │   ├── providers.tsx           # preferences, vehicle, toast, error boundary
│   │   ├── ErrorBoundary.tsx
│   │   └── RouteError.tsx
│   ├── components/
│   │   ├── ui/                     # Button, Input, Slider, Panel, Tabs, Tooltip...
│   │   ├── charts/                 # ChartFrame, axes, tooltip, data table, series helpers
│   │   ├── layout/                 # AppShell, Sidebar, Topbar, Page, SplitView
│   │   └── feedback/               # EmptyState, Skeleton, InlineNotice, Toast
│   ├── engine/                     # PURE. No React/browser imports.
│   │   ├── core/
│   │   │   ├── units.ts
│   │   │   ├── constants.ts
│   │   │   ├── numerics.ts
│   │   │   ├── diagnostics.ts
│   │   │   ├── result.ts
│   │   │   └── validation.ts
│   │   ├── models/
│   │   │   ├── vehicle.ts          # normalized vehicle model
│   │   │   ├── engine-curve.ts
│   │   │   ├── powertrain.ts
│   │   │   ├── resistance.ts
│   │   │   ├── acceleration.ts
│   │   │   ├── braking.ts
│   │   │   ├── fuel.ts
│   │   │   └── road.ts
│   │   ├── presets/
│   │   ├── __tests__/
│   │   └── index.ts                # public API only
│   ├── features/
│   │   ├── overview/
│   │   ├── garage/
│   │   ├── vehicle-config/
│   │   ├── engine/
│   │   ├── gearbox/
│   │   ├── acceleration/
│   │   ├── braking/
│   │   ├── fuel/
│   │   ├── road/
│   │   ├── learn/
│   │   └── settings/
│   ├── hooks/                      # cross-feature hooks only
│   ├── lib/                        # formatting, ids, debounce, guards
│   ├── services/
│   │   ├── repositories/           # ports, local + HTTP adapters, bundle factory
│   │   ├── storage/                # versioned localStorage wrapper
│   │   └── export/                 # JSON/CSV/PNG exporters
│   ├── state/
│   │   ├── VehicleContext.tsx
│   │   ├── PreferencesContext.tsx
│   │   ├── ToastContext.tsx
│   │   └── migrations/             # persisted schema migrations
│   ├── styles/
│   │   ├── tokens.css              # CSS custom properties (light + dark)
│   │   ├── base.css                # reset, typography, focus, scrollbars
│   │   ├── charts.css              # shared chart layout rules
│   │   └── animations.css          # keyframes + reduced-motion overrides
│   ├── content/                    # Learn topics, assumptions copy, glossary
│   ├── types/                      # shared UI types only (not engine domain types)
│   └── main.tsx
├── tests/
│   ├── setup.ts
│   └── a11y/                       # manual/automated accessibility checks
├── index.html
├── vite.config.ts
├── tsconfig.json
├── eslint.config.js
└── package.json
```

**Naming:** components `PascalCase.tsx`; hooks `useThing.ts`; pure utilities `camelCase.ts`; CSS Modules `Component.module.css`; tests co-located `*.test.ts(x)` except integration tests under `tests/`.

## 4. Module boundaries

| Layer | May import | May not import |
|---|---|---|
| `engine/**` | engine internals, TS/JS built-ins | React, router, DOM, storage, fetch, features, services |
| `components/ui/**` | tokens, hooks, lib | engine models, feature modules, repositories |
| `components/charts/**` | UI primitives, formatting, chart theme | feature internals, engine models |
| `features/<x>/**` | UI, charts, engine public API, hooks, services, state | another feature’s internals |
| `services/**` | engine types, lib | components, features |
| `app/**` | everything public | deep feature internals (route entry points only) |

**Enforcement:** ESLint `no-restricted-imports` patterns, an engine `tsconfig` with `"types": []` and no DOM lib where practical, and review. Add a dependency-cruiser check only if violations recur; avoid tooling for its own sake.

**Engine public API:** `src/engine/index.ts` exports only normalized types, validators, model functions, constants intended for UI (e.g., validation ranges), and result types. Tests import internals directly; features do not.

## 5. Routing and rendering

- React Router 7 in **library/data-agnostic mode**; route definitions in `app/router.tsx`.
- Every module route is lazily imported (`React.lazy` + `Suspense`). Engine and core UI stay in the initial chunk.
- Routes are nested under `AppShell`; module pages receive `vehicleId`.
- Route-level error boundary plus a root boundary. Chunk-load failures offer “Reload”.
- Scroll restoration: top on navigation to a new module, restore on back/forward within a page.
- Document title format: `Acceleration · Reference Sports Coupe · MOTTRIX`.
- No route may render a dead end. Unknown vehicle → not-found state with Garage and Cockpit actions.
- Phase 02 implements shell + placeholder module landing pages? **No.** Only routes that are actual product surfaces are exposed; unavailable modules show an honest “In development — Phase 06” state behind a feature flag, not fake controls. Navigation items for unbuilt modules remain hidden until their phase, except the Cockpit module list may show “Planned” labels without links. This avoids non-functional controls.

## 6. State management

### 6.1 Principles

- Server-state library is unnecessary in v1 and is not added until the API introduces caching concerns.
- Use React Context + `useReducer` for long-lived domains; local component state for interaction.
- Persist only what must survive refresh: vehicles, preferences, active vehicle, pinned runs (Phase 11).
- Derive everything else. Do not store normalized results or duplicated display values.
- Store SI only. Display conversion happens at render; unit changes never mutate saved data.

### 6.2 Stores

| Store | Contents | Persistence |
|---|---|---|
| `PreferencesContext` | unit system, power unit, reduced-motion override, last module per vehicle | localStorage, versioned |
| `VehicleContext` | vehicle collection, active vehicle ID, drafts, validation state | localStorage via repository |
| Feature-local state | selected gear, chart mode, run inputs, pinned comparison | memory, optionally sessionStorage for pinned |
| `ToastContext` | transient success/error messages | none |

### 6.3 Vehicle state transitions

```mermaid
stateDiagram-v2
  [*] --> Loading
  Loading --> Empty: no data
  Loading --> Ready: valid data
  Loading --> Recovering: migration/corruption
  Empty --> Draft: create/import/preset
  Ready --> Draft: edit/duplicate
  Draft --> Ready: save
  Draft --> Ready: cancel
  Recovering --> Ready: recover/export
  Recovering --> Empty: reset
```

- A **draft** is isolated from the saved vehicle. Module simulations use saved data unless the user is in an edit flow; the edit form is not a live simulation surface in v1.
- Unsaved navigation triggers a confirmation dialog.
- Deleting the active vehicle selects the next most recently updated or returns to the empty state.

### 6.4 Repository ports

```ts
interface VehicleRepository {
  list(query?: VehicleListQuery): Promise<PageResult<VehicleSummary>>;
  get(id: string): Promise<VehicleRecord | null>;
  create(input: VehicleInput): Promise<VehicleRecord>;
  update(id: string, input: VehicleInput, version: number): Promise<VehicleRecord>;
  remove(id: string): Promise<void>;
  clone(id: string, name?: string): Promise<VehicleRecord>;
}

interface SimulationRunRepository {
  list(query?: SimulationListQuery): Promise<PageResult<SimulationRunSummary>>;
  listByVehicle(vehicleId: string): Promise<SimulationRunSummary[]>;
  get(id: string): Promise<SimulationRun | null>;
  save(run: NewSimulationRun): Promise<SimulationRun>;
  remove(id: string): Promise<void>;
}

interface RepositoryBundle {
  workspace: WorkspaceRepository;
  vehicles: VehicleRepository;
  simulations: SimulationRunRepository;
}
```

Adapters: `LocalVehicleRepository` / `LocalSimulationRepository` (workspace document) and `HttpVehicleRepository` / `HttpSimulationRunRepository` (Spring API). `repositoryBundle.ts` selects a bundle from `VITE_DATA_SOURCE`; `HttpWorkspaceRepository` keeps preferences and the active-vehicle pointer local-first while reading counts from the API. UI depends on ports and hooks through `RepositoryBundleContext`, never on adapters or `fetch` directly. Async signatures are kept even for localStorage so the swap does not rewrite callers.

### 6.5 Persistence format

```ts
interface PersistedRoot {
  schemaVersion: number;       // integer, owned by frontend
  savedAt: string;             // ISO
  vehicles: VehicleRecord[];
  runs: SimulationRun[];       // saved snapshots, capped per vehicle with visible pruning
  preferences: Preferences;
  activeVehicleId: string | null;
}
```

Rules: write atomically (single key), validate after parse, keep a `mottrix:backup` copy before migration, never migrate destructively. Quota failure is surfaced with an export path. Cap saved run count per vehicle (e.g., 50) with user-visible pruning, not silent deletion.

## 7. Forms and validation

- Controlled inputs; no form library in v1. A small `useVehicleForm` reducer handles field state, touched state, and cross-field validation.
- Numeric inputs are `inputMode="decimal"`, type `text` (avoid browser number quirks), parsed with locale-aware helper, and show a unit suffix.
- Validation timing: parse on change; range/cross-field on blur and submit; never show an error while the user is still typing an incomplete value, except a hard format error after blur.
- Engine validators return structured diagnostics: `{ code, field, severity, message, suggestion? }`.
- Form-level error summary links to fields and receives focus on failed submit.
- Range warnings do not block; physical impossibilities (mass ≤ 0, gear ratio ≤ 0, power ≤ 0) block.
- Auto-correction is forbidden. Suggestions are explicit (“Use 6,500 rpm, the highest valid value”) and require user action.
- Unit changes convert field displays and re-run validation; the dirty state is preserved.

## 8. Simulation invocation

| Module | Update strategy | Rationale |
|---|---|---|
| Engine curve | Live, 150 ms debounce | Cheap interpolation |
| Gearbox | Live, immediate | Closed-form |
| Acceleration | Live, 250 ms debounce, explicit “Pin run” | Solver is fast; pinning supports comparison |
| Braking | Live, immediate | Closed form |
| Fuel | Live, 200 ms debounce | Scenario evaluation |
| Road | Live, immediate | Closed form at an operating point |

Rules:
- Compute in a `useSimulation` hook that owns cancellation tokens and stale-result rejection.
- Never animate charts on incidental updates; animate only first mount and explicit run.
- Show “Updating…” in a polite live region after 150 ms; replace with “Updated” for 1.5 s, with `aria-live="polite"`.
- If compute exceeds 50 ms on the reference laptop, move to a Web Worker. A worker is not added pre-emptively.
- Engine inputs are immutable snapshots; the result records the exact normalized inputs used.
- Suppress results when validation errors exist. If inputs become invalid after a valid result, mark the result **stale** and visually de-emphasize it; never present it as current.

## 9. Styling

- **CSS Modules** for component-scoped styles; global CSS only for tokens, reset, typography, and shared chart mechanics.
- No utility-first framework and no CSS-in-JS runtime. The visual identity is bespoke; utility classes would encourage generic composition and add a dependency.
- Tokens are CSS custom properties defined in `styles/tokens.css`. Components reference semantic tokens (`--color-surface-1`), not raw palette values.
- Use `color-mix()` sparingly for transparent accents; provide fallbacks where browser support is uncertain.
- Layout uses CSS Grid for page composition and Flexbox for control internals. Container queries may be used for chart panels in Phase 11.
- No inline styles except dynamic geometry/values that cannot be expressed in CSS (e.g., a computed chart offset). Charts may pass CSS variables as SVG attributes.
- Dark theme is default via `:root`; light tokens are defined under `[data-theme="light"]` and deferred for release until Phase 11. No half-implemented theme switch.
- `prefers-reduced-motion` is honored globally; the user preference can only reduce motion further, never force it.

## 10. Charts

- Recharts is the primary charting engine. All charts are composed through shared components: `ChartFrame`, `ChartAxes`, `ChartTooltip`, `ChartLegend`, `ChartEmpty`, `ChartDataTable`.
- A central `chartTheme.ts` maps design tokens to axis, grid, line, tooltip, and series colours. Feature code selects named series (`primary`, `compare`, `limit`), not hex values.
- Rules: horizontal grid only; no 3D, pie, donut, or gauge charts; no dual axis unless units differ and both are labelled; direct labels preferred over legends; reference lines for peaks, limits, and shift points; no smoothed curves that misrepresent data.
- Downsample to ≤ 600 points for rendering while preserving event points; keep full-precision series in the result for export/tables.
- Charts expose a summary sentence, an accessible data-table toggle, and a keyboard-reachable “Show data” control. SVG is `aria-hidden` when a duplicate table is present and labelled when it is not.
- Tooltip values use tabular numerals and include units. Crosshair is enabled for time/speed series.
- Comparison series: primary solid 2 px, comparison dashed 2 px, limit 1 px dashed with a distinct semantic colour.
- Empty/insufficient data renders `ChartEmpty` with the reason, never axes with no data.
- Three.js is not used for standard charts. See §13.

## 11. Accessibility implementation

- Semantic landmarks: `header`, `nav`, `main`, `aside`, `footer`; one `h1` per page; skip link.
- Focus-visible ring from tokens; never `outline: none` without replacement.
- All controls reachable and operable by keyboard. Sliders use native range inputs or a fully keyboard-implemented ARIA slider with arrow/Home/End/Page keys.
- Dialogs and the Learn slide-over trap focus, close on Escape, and restore focus.
- Toasts are `role="status"`; errors are `role="alert"` and associated with fields.
- Live regions for simulation status, validation summary, and save confirmation. Avoid announcing every keystroke.
- Charts: text summary + data table; colour is never the only encoding; patterns/dashes for comparison series.
- Tables: `<caption>`, `<th scope>`, sortable headers with `aria-sort`.
- Touch targets ≥ 44×44 px on coarse pointers; ≥ 32×32 px on desktop.
- Respect `prefers-contrast` by strengthening borders and secondary text.
- Zoom to 200% and 400% without loss of function; no fixed-height text containers.

## 12. Performance

| Budget | Target |
|---|---|
| Initial JS (excl. lazy charts) | ≤ 180 kB gzip |
| Route chunk | ≤ 120 kB gzip |
| LCP (desktop, local) | ≤ 1.5 s |
| INP | ≤ 200 ms |
| Simulation recompute | ≤ 100 ms typical |
| Chart update | ≤ 50 ms after result |
| Layout shift on result update | 0 (reserve space) |

Techniques: route-level splitting; lazy-load Recharts with charts; lazy-load Three.js only on its route; self-host only used font weights with `font-display: swap`; memoize derived series; avoid recreating chart data arrays on every render; use `startTransition` for non-urgent chart updates; no global animation loops.

## 13. Three.js policy

Three.js is **conditional**, not part of the v1 critical path. It may be used only when a 3D view explains something 2D cannot — for example, a future load-transfer or drivetrain layout explainer. It must be:

- isolated in a lazily loaded route/component,
- optional with a 2D fallback,
- disabled under reduced motion and on low-power devices,
- absent from the initial bundle and from decorative hero sections.

Until such a feature is designed and justified, no Three.js dependency is installed. See [ADR-004](../decisions/architecture-decisions.md#adr-004--recharts-first-threejs-only-with-a-job).

## 14. Error handling

- **Root boundary:** catches render failures, shows a recovery screen with “Reload”, “Export data”, and a copyable error ID.
- **Route boundary:** retains shell and navigation; shows module-specific failure and retry.
- **Chart boundary:** a failed chart does not take down metrics or inputs; renders a compact error with “Show data table”.
- **Persistence errors:** non-blocking banner, retry, export; never discard the in-memory draft.
- **Unhandled promise rejections:** logged through a single client logger; not shown raw to users.
- Error messages contain no stack traces in production; development builds may show details behind a disclosure.

## 15. Testing

- Vitest + jsdom for unit and component tests; React Testing Library queries by role/label, not test IDs.
- Engine tests are framework-free and live beside engine code.
- Hook tests cover debounce, stale-result rejection, unit changes, and invalid-input suppression.
- Route tests cover guards, not-found, and unsaved-changes confirmation.
- Visual regression is deferred to Phase 12; no screenshot infra in Phase 02.
- Accessibility: automated checks for critical routes in Phase 12; manual keyboard and screen-reader passes at each UI phase.
- Commands: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`. CI runs all four from Phase 02.

## 16. Dependency policy

**Allowed now:** `react`, `react-dom`, `react-router-dom`, `recharts`, fonts (`@fontsource/*` or self-hosted files), dev tooling (Vite, TS, Vitest, RTL, jsdom, ESLint, Prettier).
**Deferred:** Three.js (Phase 11 conditional), `fast-check` (Phase 12 property tests), Playwright (Phase 12 E2E), any state/data library (only when backend caching demands it), form/schema libraries (only if the hand-rolled form becomes a proven maintenance burden).
**Forbidden:** UI component kits, utility CSS frameworks, animation libraries, chart libraries beyond Recharts, analytics SDKs, icon packs (curated inline SVG instead), moment.js.

## 17. Frontend Definition of Done (per phase)

- Typecheck, lint, tests, and production build pass.
- Keyboard and screen-reader smoke test completed for new surfaces.
- Loading, empty, error, and stale states implemented.
- No hard-coded simulation values; all results come from the engine.
- Responsive check at 360, 768, 1024, 1440, 1920 px.
- Design tokens only — no arbitrary hex values or one-off spacing.
- Docs and model notes updated when behaviour or assumptions change.
