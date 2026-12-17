# Phase 02 Completion Report

**Phase:** 02 — Application shell, navigation, core layouts
**Date:** 2026-12-13
**Status:** Complete, awaiting approval to start Phase 03
**Scope source:** Phase 02 instruction plus [Roadmap §4, Phase 02](roadmap.md#phase-02--application-shell-navigation-core-layouts)

---

## 1. Summary

Phase 02 turns the Phase 01 specification into a runnable, navigable application. `frontend/` now contains a Vite 8 + React 19 + TypeScript 7 project with the complete shell: grouped sidebar navigation, topbar with breadcrumbs, active-vehicle context chip, mobile drawer, a branded dashboard backed by real local state, six module entry points, honest module/topic placeholder pages, a garage shell, saved-runs empty state, Learn index, Settings, and a not-found route.

No simulation result, vehicle record, chart, or backend call is fabricated. Every engineering link resolves to a page that states what the module will calculate, what inputs it will take, and what the learner should expect — not invented output.

Verification: `typecheck`, `lint`, `test`, and `build` all pass; 27 tests across 4 files; initial JS 107.60 kB gzip.

## 2. Requested deliverables

| Requirement | Delivered | Where |
|---|---|---|
| Application shell | Sidebar, topbar, content frame, route focus management | `src/components/layout/` |
| Navigation | MAIN / ENGINEERING / WORKSPACE groups, active states, collapsed mode | `src/app/navigation.ts`, `SidebarNav.tsx` |
| Dashboard foundation | Welcome, product description, actions, live workspace summary, six modules, recent-runs empty state, four-step guide | `src/pages/DashboardPage.tsx` |
| Design tokens | Dark "Instrument Grade" palette, type scale, spacing, radii, motion, layout tokens | `src/styles/tokens.css` |
| Reusable primitives | Button, ButtonLink, IconButton, Input, Select, Tooltip, Badge/StatusPill, EmptyState, Dialog, ConfirmationDialog, Spinner, Skeleton, Notice, Panel, PageHeader, SectionHeader, MetricStrip, Breadcrumb, Icon, Wordmark | `src/components/ui/`, `src/components/feedback/` |
| Responsive layout | 360–1920 px, no horizontal page scroll, drawer below 960 px, stacked actions, mobile dialogs | CSS modules across shell and pages |
| Working interactions | Vehicle activation, filter, drawer, dialogs, settings persistence, clear-all, theme/motion preference, keyboard menus | pages + contexts |
| Local-first workspace summary | Repository port + local adapter; real counts, storage estimate, active vehicle | `src/services/repositories/` |
| Shell preferences | Unit system, motion, sidebar collapse, persisted through the repository | `PreferencesContext.tsx` |

## 3. Design system implementation

- **Tokens are authoritative.** All component styling references CSS custom properties in `src/styles/tokens.css`; no raw component colours. Dark surface ladder (`#0A0C0E` → `#1D242C`), signal orange `#FF5A1F`, near-black `--color-on-accent` for orange fills, hairline `#28313A` borders, 2–4 px radii, Sora/Inter/IBM Plex Mono with tabular numerals.
- **No white-on-orange.** Primary buttons and accent fills use `--color-on-accent`.
- **Type and rhythm.** Shared scale for display, heading, body, label, and mono numerics; spacing scale; consistent panel and section anatomy.
- **Motion.** Global durations/easings; `prefers-reduced-motion` and `:root[data-motion="reduce"]` collapse transitions and animation. Settings exposes system/reduce.
- **Fonts.** `@fontsource` Sora, Inter, and IBM Plex Mono, imported as Latin-only subset files so Cyrillic/Greek/Latin-ext assets are not shipped.
- **Primitive quality.** Button variants (`primary`, `secondary`, `ghost`, `danger`, `danger-solid`, `link`) and sizes; labelled form controls with hint/error wiring; tooltips that are keyboard- and hover-operable; dialog with portal, focus trap, Escape, scrim click, scroll lock, and focus restore.
- **Feedback states.** Empty states carry an icon, reason, and real next action. Loading uses `Spinner`, `Skeleton`, and an `aria-busy` region. Storage/load errors render inline notices rather than silent failure.

## 4. Routes and navigation

| Path | Page | Behaviour |
|---|---|---|
| `/` | Dashboard | Live workspace summary, module grid, recent-runs empty state, getting-started guide |
| `/garage` | Garage | Vehicle list shell; filters, active-vehicle change, deep-link completion via `?next=<module>` |
| `/garage/new` | New vehicle | Honest "authoring arrives in Phase 03" state with next actions |
| `/vehicles/:vehicleId/edit` | Edit vehicle | Same Phase 03 placeholder, guarded by vehicle existence |
| `/vehicles/:vehicleId/:moduleKey` | Module brief | Scope, inputs, outputs, learning outcomes, phase; validates vehicle and module key |
| `/simulations` | Simulations | Six module briefs, grouped entry points |
| `/runs` | Saved runs | Empty state; no fabricated history |
| `/learn` | Learn | Principles and topic index |
| `/learn/:slug` | Topic primer | Published-topic placeholder; unknown slug falls through to 404 |
| `/settings` | Settings | Units, motion, sidebar, storage usage, clear-all confirmation, about/version/disclaimer |
| `*` | Not found | Recovery links to Overview and Garage |

Navigation groups match the requested IA: **MAIN** (Overview, My vehicles, Simulations), **ENGINEERING** (Engine, Gearbox, Acceleration, Braking, Fuel, Road), **WORKSPACE** (Saved runs, Learn, Settings). Engineering links resolve to the active vehicle's module route when one exists, otherwise to Garage with a stated reason — never to a dead link. Breadcrumbs mirror the route, truncate safely, and collapse to the current page label on narrow screens. The vehicle chip promotes a vehicle to the workspace default and, on a module route, moves the URL to the same module for that vehicle so URL and context never disagree.

## 5. Interactions and accessibility

- Skip link to `#main-content`; route change moves focus to the page `h1` and updates `document.title`.
- Semantic landmarks (`aside` labelled "Sidebar", `header`, `main`, `nav` labelled "Primary"/"Breadcrumb"), single `h1` per page, ordered headings.
- Dialogs use `role="dialog"` / `role="alertdialog"`, `aria-modal`, labelled title/description, focus trap, initial focus, Escape and scrim close, scroll lock, and focus restoration. Confirmation dialogs autofocus the safe (cancel) action.
- Menus support Arrow keys, Home/End, Escape, outside click, and `menuitemradio` semantics for active vehicle selection.
- Tooltips supplement visible labels, never replace them; icon-only buttons always have `aria-label`.
- Loading and error states are announced (`role="status"` / `role="alert"`, `aria-busy`); storage failures surface actionable text.
- No dead controls: every button/link either performs an action, persists a preference, opens a verified placeholder, or navigates to a real page.
- Reduced motion is honoured at the token and component level.

## 6. Responsive behaviour

- 360 px: 16 px content padding, single-column module grid, two-column metric strip, stacked page-header actions, bottom-sheet dialogs, capped chip/menu widths, sidebar replaced by a full-height drawer, breadcrumb collapses to the current label. No horizontal page scroll by construction (grid/flex `min-width: 0`, `max-width`, wrapping).
- 640 px+: multi-column module and metric layouts, inline header actions.
- 960 px+: persistent sidebar; below it, the drawer and menu button.
- 1280 px+: full sidebar unless the user collapses it; collapsed mode is 68 px with tooltips.
- 1600 px+: content capped at 1440 px, reading measure 72ch, parameter rail 320 px for later modules.
- Desktop-first design, with narrow layouts treated as first-class rather than an afterthought.

## 7. Verification performed

All commands run from `frontend/` on Node 22.14.0 / npm 10.9.2.

| Command | Result |
|---|---|
| `npm run typecheck` | **Pass** — app and node configs, strict TypeScript 7.0.2 (`npx tsc --version` → 7.0.2) |
| `npm run lint` | **Pass** — ESLint 10.17.0, typescript-eslint 8.75.0, React Hooks rules |
| `npm run test -- --run` | **Pass** — 4 files, 27 tests |
| `npm run build` | **Pass** — `dist/assets/index-E55RAkOc.js` 349.29 kB / **107.60 kB gzip**; CSS 60.86 kB / 10.39 kB gzip; Latin-only woff2/woff fonts |

Test coverage by file:

- `lib/format.test.ts` — number/byte/time/count formatting.
- `services/repositories/localWorkspaceRepository.test.ts` — read/write, corrupt-document handling, clear, preferences, active vehicle.
- `components/ui/Dialog.test.tsx` — focus trap, Escape, scrim close, focus restore.
- `tests/app.test.tsx` — shell navigation, dashboard summary, garage filtering/activation, deep-link completion, module vehicle switch, Learn topic placeholder/404, Settings persistence/clear-all, not-found, missing vehicle.

Bundle budget: initial JS ≤ 180 kB gzip — **107.60 kB, within budget**. Recharts is not installed and is absent from the initial chunk.

## 8. Deviations and decisions

1. **Roadmap primitive list tightened.** The user-authorized Phase 02 primitive set (including MetricDisplay, loading indicators) was implemented. Slider, Switch, SegmentedControl, Tabs, Toast, NumberInput, and DataTable are deferred until the first feature that consumes them, avoiding unused and untested API surface. This narrows Roadmap Phase 02's broader list without changing the requested outcome.
2. **CI and docs link-check deferred.** The workspace is not a Git repository and no remote exists, so a GitHub Actions workflow could not be exercised; adding an untested YAML file would overclaim. `tools/check-docs.mjs` is likewise not implemented. Both remain roadmap obligations for the phase where the repo/CI exists. Local verification substitutes for CI this phase.
3. **Engineering nav links resolve to briefs.** Phase 01's navigation contract listed module routes; Phase 02 makes them reachable through active-vehicle or Garage resolution so no nav item is dead before modules exist. Routes match the Phase 01 contract.
4. **Learn topic route added.** `/learn/:slug` was in the Phase 01 route contract but not in the Phase 02 route list; it is registered with a published-topic placeholder and 404 fallback.
5. **Toolchain compatibility shim retained.** `typescript` is aliased to `@typescript/typescript6@6.0.2` for typescript-eslint 8.75.0, while `@typescript/native` provides TypeScript 7.0.2 for `tsc`. Both pinned versions are kept; `npx tsc --version` reports 7.0.2.
6. **jsdom pinned to 29.1.1.** jsdom 30/31 require Node ≥ 22.19/22.22; the environment runs 22.14.0. Pinning avoids unsupported-engine warnings without changing the app.
7. **Local persistence narrowed.** Only shell preferences, active vehicle, and clear-all write to storage. Vehicle CRUD and run persistence remain Phase 03+; the repository shape already includes `vehicles` and `runs` so the adapter can grow without a document migration.
8. **Dark-only shell.** Light tokens exist but are not exposed; Phase 11 remains the verification gate.
9. **Active-vehicle and URL reconciliation.** Selecting a vehicle on a module route rewrites the path to the same module for the chosen vehicle; elsewhere the path is untouched. This keeps the "URL is authoritative on module routes" rule true.

## 9. Not implemented (intentionally)

- Simulation calculations, engine code, charts, and any numeric result.
- Vehicle create/edit forms, validation, and deletion (Phase 03).
- Run saving/loading and history (Phase 03/05).
- Backend API, MySQL, auth, and HTTP repository adapter (Phase 10).
- Light theme exposure, export/import, advanced primitives with no consumer.
- GitHub Actions CI and the documentation link checker (see deviation 2).

## 10. Next phase

**Phase 03 — Vehicle configuration and garage.** Create, edit, validate, activate, and delete vehicles locally through the existing repository port; replace the garage and vehicle-form placeholders; keep engine, router, and browser APIs out of the domain models. Phase 03 must not add simulation output.

Recommended pre-flight: confirm the Phase 02 UX on a 360 px device/browser, then implement vehicle schema and validation before wiring forms.

---

**Status:** Phase 02 complete. Awaiting approval before starting Phase 03.
