# Navigation and Routes

**Owner:** Product + frontend.
**Purpose:** Define the information architecture, URL contract, layout behaviour, and navigation rules from Phase 02 onward.

---

## 1. Information architecture

MOTTRIX has one persistent context — the **active vehicle** — and a small set of destinations.

```mermaid
flowchart TB
  ROOT[App Shell] --> COCKPIT[Cockpit /]
  ROOT --> GARAGE[Garage /garage]
  ROOT --> SIM[Simulate]
  ROOT --> LEARN[Learn /learn]
  ROOT --> SETTINGS[Settings /settings]

  GARAGE --> NEW[New vehicle /garage/new]
  GARAGE --> EDIT[Edit vehicle /vehicles/:id/edit]
  GARAGE --> VEHICLE[Vehicle actions]

  SIM --> ENGINE[Engine /vehicles/:id/engine]
  SIM --> GEARBOX[Gearbox /vehicles/:id/gearbox]
  SIM --> ACCEL[Acceleration /vehicles/:id/acceleration]
  SIM --> BRAKE[Braking /vehicles/:id/braking]
  SIM --> FUEL[Fuel /vehicles/:id/fuel]
  SIM --> ROAD[Road /vehicles/:id/road]

  LEARN --> TOPIC[Topic /learn/:slug]
```

### Navigation groups

| Group | Items | Visibility |
|---|---|---|
| **Context** | Cockpit, Garage | Always |
| **Simulate** | Engine, Gearbox, Acceleration, Braking, Fuel, Road | Available when the module's phase ships; no dead links before then |
| **Reference** | Learn | Always; grows with modules |
| **System** | Settings | Always |

Module items appear in the sidebar only after their page exists. The Cockpit may preview planned modules with a non-interactive “Phase 06” label; planned items are never rendered as clickable navigation.

## 2. Route table

| Path | Page | Auth/guard | Chunk | Phase |
|---|---|---|---|---|
| `/` | Cockpit: active vehicle overview and module launcher | none; empty state if no vehicle | `overview` | 02 |
| `/garage` | Vehicle list, search, create/import | none | `garage` | 02/03 |
| `/garage/new` | Create vehicle: preset picker → form | none | `vehicle-config` | 03 |
| `/vehicles/:vehicleId/edit` | Edit vehicle | vehicle must resolve | `vehicle-config` | 03 |
| `/vehicles/:vehicleId/engine` | Engine performance | vehicle must resolve | `engine` | 05 |
| `/vehicles/:vehicleId/gearbox` | Gearbox simulator | vehicle must resolve | `gearbox` | 05 |
| `/vehicles/:vehicleId/acceleration` | Acceleration simulation | vehicle must resolve | `acceleration` | 06 |
| `/vehicles/:vehicleId/braking` | Braking simulation | vehicle must resolve | `braking` | 07 |
| `/vehicles/:vehicleId/fuel` | Fuel economy | vehicle must resolve | `fuel` | 08 |
| `/vehicles/:vehicleId/road` | Road and gradient | vehicle must resolve | `road` | 09 |
| `/vehicles/:vehicleId/runs/:runId` | Saved run snapshot | vehicle + run must resolve | `runs` | 11 |
| `/learn` | Learn index | none | `learn` | 02 (shell) / 05+ (content) |
| `/learn/:slug` | Learn topic | topic must resolve | `learn` | 05+ |
| `/settings` | Units, data, about | none | `settings` | 02 |
| `*` | Not found | none | initial | 02 |

**Planned, not in v1 routes:** `/compare`, `/share/:token`, `/account`.

### Why module routes carry `vehicleId`
A deep link must reproduce exactly what the user saw. It also prevents “active vehicle changed in another tab” from silently altering a shared URL. The route ID is authoritative; on successful load it becomes the active vehicle. The Cockpit (`/`) intentionally uses the active vehicle so it can be a stable home.

## 3. URL query parameters

Query parameters are used only for view state worth preserving or sharing.

| Page | Parameter | Values | Default |
|---|---|---|---|
| Acceleration | `chart` | `speed`, `accel`, `distance`, `forces` | `speed` |
| Acceleration | `quality` | `standard`, `precise` | `standard` |
| Braking | `chart` | `distance`, `decel`, `compare` | `distance` |
| Gearbox | `gear` | integer 1..N | `1` |
| Road | `grade` | number −60..60 | `0` |
| Engine | `chart` | `both`, `torque`, `power` | `both` |

Rules: unknown/invalid query values fall back to defaults **without** an error; the URL is updated with `replace` during live interaction, not on every keystroke. Unit preference is not a query parameter (it is a user setting), so changing units does not create share-link ambiguity.

## 4. Layout system

### 4.1 Desktop (≥ 1280 px)

```
┌──────────────┬───────────────────────────────────────────────────────────┐
│              │ Topbar: breadcrumb · vehicle context · units · actions    │
│  Sidebar     ├───────────────────────────────────────────────────────────┤
│  248 px      │ Page header: eyebrow · title · description · primary CTA  │
│              ├───────────────────────────────────────────────────────────┤
│  Cockpit     │ Instrument strip: 3–5 metric readouts, hairline separated  │
│  Garage      ├───────────────────┬───────────────────────────────────────┤
│              │ Parameter rail    │ Result stage                          │
│  SIMULATE    │ 320 px            │ flexible, max content width           │
│  Engine      │ grouped fields,   │ chart panel, tables, notes            │
│  Gearbox     │ sticky footer     │                                       │
│  ...         │                   │                                       │
│              │                   │                                       │
│  Learn       │                   │                                       │
│  Settings    │                   │                                       │
└──────────────┴───────────────────┴───────────────────────────────────────┘
```

- Sidebar width **248 px**; collapsed **68 px** (icon + tooltip).
- Topbar height **56 px**, sticky.
- Parameter rail is **left**, results dominate the right. On screens below 1280 px, the rail collapses into an accordion above results.
- Page content max width **1440 px**; reading content max **72ch**.
- The rail is independently scrollable on tall pages; the page itself remains the primary scroll container. Avoid nested scroll traps.

### 4.2 Tablet (960–1279 px)
- Sidebar collapses to icon rail (68 px) or drawer.
- Parameter rail becomes a two-column form above results; instrument strip wraps to two rows.
- Charts use full width; tables scroll horizontally with sticky first column.

### 4.3 Mobile (< 960 px)
- Sidebar becomes a modal drawer opened from the topbar; focus trapped, Escape closes.
- Topbar shows menu, active vehicle name, and page title; units move into Settings/overflow.
- Instrument strip becomes a 2-column metric grid.
- Parameter rail becomes an accordion or a bottom-sheet opened by “Parameters (8)”; the primary chart remains visible.
- Actions become full-width or a sticky action bar; no hover-only controls.
- At 360 px: single column, 16 px page gutters, charts minimum 260 px height, no page-level horizontal scroll.

## 5. Navigation behaviour

### Active vehicle
- Stored preference: `activeVehicleId`.
- On `/vehicles/:id/*` success, set active to `:id`.
- Sidebar module links use the active vehicle ID. If no active vehicle exists, the link targets `/garage?next=engine` (or the module slug), and Garage shows a “Select or create a vehicle to open Engine” banner.
- If the active vehicle is deleted, choose the most recently updated remaining vehicle; otherwise go to the empty Cockpit.
- Changing active vehicle in the topbar navigates to the **current module** for that vehicle when possible; otherwise to Cockpit. Never leave the URL pointing at a different vehicle.

### Vehicle context chip
Topbar chip shows name + drivetrain + power. Clicking opens a compact selector (searchable after five vehicles) plus “Manage vehicles”. Keyboard accessible, closes on Escape/outside click, returns focus.

### Unsaved changes
- Vehicle configuration forms guard navigation with a confirmation dialog: “Discard unsaved changes?” with Stay/Discard.
- Simulation parameter changes are not “unsaved” (they are live); pinned runs are session state and do not prompt.
- Import replaces nothing until confirmed.

### Back/forward
- Browser back works for module navigation and chart mode changes (query params use `push` only for deliberate view changes).
- Scroll position restores on back within a page.
- Dialog state is not put in history; Escape closes.

## 6. Page-level structure

### Cockpit (`/`)
1. Vehicle identity header: name, manufacturer/model, drivetrain, edit action.
2. Instrument strip: power-to-weight, 0–100 estimate, top speed, braking 100–0 — each shown only when its module has computed a result; otherwise the strip shows configuration facts (mass, power, torque, power-to-weight) and a “Run Acceleration” action. **No fabricated performance numbers.**
3. Module launcher: six cards with module index, one-sentence purpose, and a “last run” indicator once available.
4. Model notes and recent activity (Phase 11).
5. Empty state when no vehicle: presets, manual create, import.

### Garage (`/garage`)
- Header + “New vehicle”.
- Search and sort once > 5 vehicles.
- Vehicle cards/rows: name, drivetrain, mass, power, peak torque, updated time, actions (Open, Edit, Duplicate, Export, Delete).
- Empty state with same three creation paths.
- Delete confirmation names the vehicle and warns that saved runs are removed.

### Module pages
1. Breadcrumb + page header with module index, title, and one-line question.
2. Instrument strip (results or placeholders with reasons).
3. Parameter rail + result stage.
4. “Model notes” inline panel/link.
5. Last-updated/simulation status line with engine version.

### Config pages
- Section navigation (sticky on desktop), validation summary, save/cancel bar.
- Preset-first creation flow; manual form is one scroll with grouped sections.
- Unit-aware fields; no raw JSON as the primary editor.

### Learn
- Index grouped by module, searchable.
- Topic page: plain-language explanation, equation, symbols, assumptions, limitations, related module link.
- Reading layout, 72ch, no sidebar instrument strip.

### Settings
- Units: system, power unit, fuel economy unit.
- Data: export all, import, clear local data (destructive confirmation), storage usage.
- Appearance: reduced motion override; theme only when light mode ships.
- About: app version, engine version, model documentation links, disclaimer.

## 7. Breadcrumbs

Format: `Garage / Reference Sports Coupe / Acceleration`.

- `Garage` links to `/garage`.
- The vehicle name is **plain text**, not a link. There is no vehicle landing route, and inventing one (or adding a query parameter) would create a second way to express the same context.
- The current module is plain text with `aria-current="page"`.
- On module pages: `Garage / {name} / {Module}`. On edit: `Garage / {name} / Edit`.
- The Cockpit has no breadcrumb; it is home.
- Only the vehicle name may truncate (with a `title` attribute); never the current page.

## 8. Route guards and failure states

| Condition | Behaviour |
|---|---|
| No vehicle at `/` | Empty Cockpit with creation paths; navigation still works. |
| `:vehicleId` loading | Shell + skeleton header/rail; no blank page. |
| `:vehicleId` not found | “Vehicle not found” page with Garage and Cockpit actions; do not auto-create. |
| Corrupt persisted vehicle | Vehicle-level recovery notice; export raw data; do not crash the garage. |
| Module not yet released | Route not registered; planned modules are not linked. Direct URL → not found. |
| Chart/JS chunk fails | Route error with Reload; keep shell when possible. |
| Saved run missing | Run not found within vehicle context; link back to module. |
| Feature requires invalid data | Route loads, results suppressed, validation repair CTA. |

No authentication guard in v1. API mode may add optional sync status, not a login wall.

## 9. Navigation accessibility

- Skip link “Skip to main content”.
- Sidebar is a `nav` with an accessible name; current page uses `aria-current="page"`.
- Mobile drawer: `role="dialog"`, `aria-modal`, focus trap, Escape, return focus to menu button.
- Topbar vehicle selector: button with `aria-expanded`, listbox/menu semantics, type-ahead after five items.
- All icon-only buttons have accessible names and tooltips.
- Keyboard order follows visual order; no positive `tabindex`.
- Route changes move focus to the page `h1` (or main container) and update the document title; announce route via a polite live region.
- Charts and data tables are reachable without traversing every SVG node.
- Shortcuts (Phase 11, optional): `g` then `c/g/e/a/b/f/r/l` to navigate, `?` for help. Never override browser shortcuts; all actions remain available via UI.

## 10. Responsive navigation summary

| Width | Sidebar | Parameter rail | Topbar |
|---|---|---|---|
| ≥ 1280 | Expanded 248 px | Left column 320 px | Full context + actions |
| 960–1279 | Collapsed 68 px | Accordion above results | Full context |
| 640–959 | Drawer | Accordion / bottom sheet | Menu, title, key action |
| < 640 | Drawer | Bottom sheet | Menu, compact title; actions in overflow |

## 11. Journey-to-route mapping

| Journey | Entry route | Primary outcome route |
|---|---|---|
| First run | `/` | `/vehicles/:id/acceleration` |
| Configure | `/garage/new` | `/` |
| Engine | `/vehicles/:id/engine` | same |
| Gearbox | `/vehicles/:id/gearbox` | same |
| Acceleration | `/vehicles/:id/acceleration` | same |
| Braking | `/vehicles/:id/braking` | same |
| Fuel | `/vehicles/:id/fuel` | same |
| Road | `/vehicles/:id/road` | same |
| Learn | `/learn` | module via related link |
| Return | `/` | last module or saved run |

## 12. Phase 02 navigation scope

Phase 02 ships:
- App shell, sidebar, topbar, responsive drawer.
- Routes for Cockpit, Garage (empty/list shell), Learn index, Settings, and not-found.
- Navigation configuration that hides unreleased modules.
- Cockpit module launcher showing configuration facts and honest “planned” labels for unreleased modules.
- No placeholder simulation pages, no fake charts, no disabled fake buttons.

Each later phase registers its route and reveals its navigation item only when the module is functional end-to-end.

## 13. Navigation Definition of Done

- Every route has title, breadcrumb (where applicable), loading, empty, error, and not-found handling.
- Active vehicle context is consistent across URL, store, and topbar.
- Browser back/forward and deep links reproduce the view.
- Keyboard-only navigation covers skip link, sidebar, vehicle selector, and page actions.
- No navigation item points to an unimplemented surface.
- Mobile drawer traps focus and restores it correctly.
- Route-level code splitting verified in the production build.
