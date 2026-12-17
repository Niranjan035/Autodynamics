# Design System

**Name:** MOTTRIX Instrument Grade
**Status:** Specification complete; implementation begins Phase 02.
**Default theme:** dark cockpit. Light theme tokens are specified but ship only when fully implemented (Phase 11).

---

## 1. Design idea

MOTTRIX should look like a precision instrument built by people who care about engines: **dark, quiet, exact, and legible under load.** The interface borrows from automotive instrument clusters and professional telemetry software, then applies editorial discipline.

Three ideas drive every decision:

1. **Signal, not decoration.** Orange marks action, active state, and primary data. Everything else is graphite, hairline, and type.
2. **Numbers are the hero.** Tabular numerals, clear units, stable alignment. A result should be readable from a metre away without becoming a poster.
3. **One continuous surface.** Panels are zones on a dark plane, separated by 1 px rules, not floating cards with shadows and oversized radii.

### Reference mood
- A dark instrument cluster at night, not a neon gaming PC.
- A wind-tunnel test report, not a SaaS marketing site.
- A mechanical watch dial, not a glassmorphism dashboard.

### Explicitly rejected
Gradient page backgrounds, glass panels, blurred colour blobs, large rounded cards, drop shadows on content, pill-shaped everything, rainbow chart palettes, spinning 3D cars as hero decoration, emoji, glassy toggles, “AI-generated” purple.

## 2. Brand mark

**Wordmark:** `MOTTRIX` in Sora 700, uppercase, tracking `0.14em`, optical size adjusted at small sizes.
**Mark:** four vertical bars of increasing height (6/10/14/18 px at base size), 2 px wide with 2 px gaps, in signal orange. It represents a rising power curve without drawing a literal chart.
**Lockup:** mark + 8 px gap + wordmark. Minimum height 20 px. On dark surfaces, wordmark is `--color-text-primary`; mark is `--color-accent`.
**Favicon:** the four-bar mark on the background colour, no wordmark.
**Don't:** outline the wordmark, add a tagline inside the lockup, animate the mark, or place it on a gradient.

## 3. Colour

All colours are defined as CSS custom properties. Components use **semantic** tokens, never raw hex.

### 3.1 Dark theme (default)

| Token | Hex | Role | Contrast check |
|---|---|---|---|
| `--color-bg` | `#0A0C0E` | Page background, rail base | — |
| `--color-surface-1` | `#101418` | Panels, inputs | — |
| `--color-surface-2` | `#161B21` | Raised panel, hover, tooltip | — |
| `--color-surface-3` | `#1D242C` | Active control, selected row | — |
| `--color-line` | `#28313A` | Hairline borders, dividers | — |
| `--color-line-strong` | `#3B4652` | Emphasized border, chart axis | — |
| `--color-text-primary` | `#F3F5F7` | Headings, values | 17.9:1 on bg |
| `--color-text-secondary` | `#AEB9C4` | Body, labels | 9.3:1 on surface-1 |
| `--color-text-tertiary` | `#788693` | Helper, metadata | 4.96:1 on surface-1 |
| `--color-text-disabled` | `#4E5A66` | Disabled text | non-text use only |
| `--color-accent` | `#FF5A1F` | Primary action, active, series 1 | 6.28:1 on bg |
| `--color-accent-hover` | `#FF7442` | Hover | 7.4:1 on bg |
| `--color-accent-pressed` | `#E84A12` | Pressed | 5.5:1 on bg |
| `--color-accent-soft` | `rgba(255,90,31,0.12)` | Selected background, subtle emphasis | background only |
| `--color-on-accent` | `#0A0C0E` | Text/icon on orange | 6.28:1 |
| `--color-focus` | `#7FC4FF` | Keyboard focus ring | 10.5:1 on bg |
| `--color-success` | `#43C98B` | Valid, saved, positive | 9.3:1 on bg |
| `--color-warning` | `#E8B04B` | Model warnings | 10.0:1 on bg |
| `--color-danger` | `#F05A5F` | Errors, destructive | 5.9:1 on bg |
| `--color-info` | `#5AA7FF` | Neutral information | 7.1:1 on bg |

**Critical rule:** white text on `#FF5A1F` fails contrast (3.12:1). Primary buttons use `--color-on-accent`, which is near-black. Never place white body text on the orange fill.

### 3.2 Light theme (specified, deferred)

| Token | Hex | Role |
|---|---|---|
| `--color-bg` | `#F3F3EF` | Warm paper background |
| `--color-surface-1` | `#FFFFFF` | Panels, inputs |
| `--color-surface-2` | `#F8F8F5` | Raised |
| `--color-surface-3` | `#EDEEE9` | Active |
| `--color-line` | `#D7D9D4` | Hairlines |
| `--color-line-strong` | `#B9BDB7` | Emphasis |
| `--color-text-primary` | `#111417` | Text |
| `--color-text-secondary` | `#4C555E` | Body |
| `--color-text-tertiary` | `#626E79` | Helper (5.2:1 on white) |
| `--color-accent` | `#C93D12` | Action/series (5.05:1 with white) |
| `--color-focus` | `#1668B3` | Focus |
| `--color-success` | `#18794E` | Success |
| `--color-warning` | `#8A5A00` | Warning |
| `--color-danger` | `#B42318` | Danger |
| `--chart-1` | `#C93D12` | Series 1 |
| `--chart-2` | `#0F766E` | Series 2 |
| `--chart-3` | `#8A6A1F` | Series 3 |
| `--chart-4` | `#4B647A` | Series 4 |
| `--chart-5` | `#6D4AA0` | Series 5 |

Light mode is not exposed until every surface, chart, state, and contrast pair has been verified in Phase 11. No half-themed toggle.

### 3.3 Chart palette

| Token | Dark hex | Meaning / use |
|---|---|---|
| `--chart-1` | `#FF6B35` | Primary measured/modelled series |
| `--chart-2` | `#5BC8C0` | Comparison series |
| `--chart-3` | `#D8B26A` | Third series, secondary metric |
| `--chart-4` | `#8FA6BC` | Reference/neutral series |
| `--chart-5` | `#B58CE6` | Fifth series, used sparingly |
| `--chart-grid` | `#222A33` | Horizontal gridlines |
| `--chart-axis` | `#66737F` | Axis ticks and labels |
| `--chart-limit` | `#E8B04B` | Traction/limit/reference lines |
| `--chart-positive` | `#43C98B` | Positive contribution (rare) |
| `--chart-negative` | `#F05A5F` | Negative contribution (rare) |

Rules: series 1 is solid 2 px; comparison is dashed 2 px; limits are 1 px dashed; area fills use the series colour at 8–12% opacity, never gradients; no more than five series; colour is never the only identifier.

### 3.4 Semantic use

| Meaning | Colour | Shape/text back-up |
|---|---|---|
| Primary action / active | Accent orange | Label + focus ring |
| Success / saved | Green | Check icon + text |
| Warning / model strain | Amber | Triangle icon + text |
| Error / blocked | Red | Error icon + field association |
| Info | Blue | Info icon + text |
| Measured vs derived | Text badge | “Derived” label, not colour alone |

## 4. Typography

### 4.1 Families

| Token | Family | Use | Licence |
|---|---|---|---|
| `--font-display` | **Sora** 600/700 | Wordmark, page titles, large headings | SIL OFL |
| `--font-ui` | **Inter** 400/500/600 | Body, labels, controls, navigation | SIL OFL |
| `--font-mono` | **IBM Plex Mono** 400/500 | Metrics, units, axis ticks, tables, telemetry | SIL OFL |

Self-host with `@fontsource` or local WOFF2; subset to Latin. Load only the weights used. `font-display: swap`. No third-party font CDN in production.

Fallbacks: `system-ui, -apple-system, "Segoe UI", sans-serif` for display/UI; `ui-monospace, "SFMono-Regular", Consolas, monospace` for data.

### 4.2 Scale

| Token | Size / line height | Family / weight | Use |
|---|---|---|---|
| `--text-2xs` | 11 px / 1.3 | UI 500, uppercase, `0.08em` | Micro-labels, eyebrows, units metadata |
| `--text-xs` | 12 px / 1.4 | UI 400/500 | Helper text, table captions |
| `--text-sm` | 13 px / 1.5 | UI 400/500 | Dense controls, secondary body |
| `--text-md` | 14 px / 1.55 | UI 400/500 | Base body and form text |
| `--text-lg` | 16 px / 1.6 | UI 400 | Reading body, descriptions |
| `--text-xl` | 18 px / 1.45 | UI 500 | Card titles, emphasized body |
| `--text-2xl` | 22 px / 1.3 | Display 600 | Section headings |
| `--text-3xl` | 28 px / 1.2 | Display 600 | Page titles |
| `--text-4xl` | 36 px / 1.12 | Display 600 | Hero/page display |
| `--text-5xl` | 48 px / 1.05 | Display 600 | Large editorial figures |
| `--text-6xl` | 64 px / 1.0 | Display 600 | Rare hero figure |
| `--text-metric-md` | 24 px / 1.0 | Mono 500 | Inline metric |
| `--text-metric-lg` | 40 px / 1.0 | Mono 500 | Instrument strip |
| `--text-metric-xl` | 56 px / 0.98 | Mono 500 | Single hero result |

Use `clamp()` for display sizes: e.g. page title `clamp(1.75rem, 2.5vw, 2.25rem)`. Body text never below 14 px; helper never below 12 px.

### 4.3 Typesetting rules

- Metrics use `font-variant-numeric: tabular-nums slashed-zero; font-feature-settings: "tnum" 1, "zero" 1;` so digits do not shift during updates.
- Units are 2 px smaller than the value, weight 400, colour `--color-text-tertiary`, separated by a thin space: `147` `kW`, `320` `N·m`.
- Headings use `-0.02em` tracking; body `0`; micro-labels `+0.08em` uppercase.
- Max reading width 72ch. No justified text.
- Never center-align paragraphs. Center only single-line empty-state content.
- Numbers below 10 in prose are written out; measurements always use numerals.
- Use SI symbols with a space: `N·m`, `kW`, `km/h`, `m/s²`, `kg`, `L/100 km`.
- Locale formatting via `Intl.NumberFormat`; decimal and thousands separators follow the user’s locale. Engineering values in tables align right.
- Do not use font weight below 400. Never faux-bold. Never letter-space lowercase body text.

## 5. Spacing

4 px base unit.

| Token | px | Typical use |
|---|---|---|
| `--space-1` | 4 | Icon gap, hairline offsets |
| `--space-2` | 8 | Tight label/value gap |
| `--space-3` | 12 | Input inner padding, compact stack |
| `--space-4` | 16 | Base gap, mobile gutter |
| `--space-5` | 20 | Form field gap |
| `--space-6` | 24 | Panel padding (compact), grid gutter |
| `--space-8` | 32 | Page gutter, section gap |
| `--space-10` | 40 | Panel padding (comfortable) |
| `--space-12` | 48 | Section separation |
| `--space-16` | 64 | Major section separation |
| `--space-20` | 80 | Page top/bottom on desktop |
| `--space-24` | 96 | Editorial sections |
| `--space-32` | 128 | Rare landing separation |

Rules:
- Inside a panel: 24 px (compact) or 32–40 px (hero/result).
- Between form fields: 20 px. Within a field label→control→helper: 6/4 px.
- Metric strip: 24–32 px horizontal padding, 1 px dividers.
- Page header bottom: 32 px desktop, 24 px mobile.
- Avoid arbitrary values. If a one-off is required, document why.

## 6. Radii, borders, elevation

### Radii
| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 2 px | Buttons, inputs, selects, badges |
| `--radius-sm` | 3 px | Small panels, chart tooltips |
| `--radius-md` | 4 px | Panels, dialogs |
| `--radius-lg` | 6 px | Large overlays only |
| `--radius-pill` | 999 px | Status pills only — never buttons/cards |

**Rule:** nothing above 6 px. A card with 16–24 px radius is off-brand. Nested containers should not add another radius; use a hairline divider instead.

### Borders
- Default: 1 px `--color-line`.
- Emphasized/active: 1 px `--color-line-strong` or 2 px accent bottom rule.
- Focus: 2 px `--color-focus`, offset 2 px (inputs offset 1 px).
- Error: 1 px `--color-danger`; focus ring remains blue for keyboard clarity, with an error icon and message.
- No border + shadow combination on content panels.

### Elevation
| Token | Value | Use |
|---|---|---|
| `--shadow-overlay` | `0 12px 32px rgba(0,0,0,.42), 0 2px 8px rgba(0,0,0,.28)` | Tooltips/popovers |
| `--shadow-dialog` | `0 24px 64px rgba(0,0,0,.52)` | Dialogs and mobile drawer |
| content | none | Panels use surface tone + hairline only |

Shadows are never used to imply clickability. Buttons are identified by shape, border, and label.

## 7. Layout and grid

- 12-column grid, 24 px gutters, 32 px page margins on desktop.
- Container max **1440 px**; wide chart stages may use up to **1600 px** on ≥ 1600 screens.
- Sidebar 248 px / 68 px collapsed; topbar 56 px.
- Parameter rail 320 px; result stage flexible with a minimum 480 px.
- Reading column 72ch (~680–720 px).
- Breakpoints: `640`, `960`, `1280`, `1600` (min-width queries). CSS custom properties cannot be used in media queries; use literal values in a documented `breakpoints` reference.
- Vertical rhythm: 4 px baseline; avoid optical one-offs that break alignment.
- Section headers are left-aligned with an optional right-side action group.
- Use whitespace before boxes. If a divider can do the job, do not add a panel.

## 8. Motion

| Token | Value | Use |
|---|---|---|
| `--duration-1` | 120 ms | Hover, focus colour, small state |
| `--duration-2` | 180 ms | Buttons, tabs, tooltip, page fade |
| `--duration-3` | 240 ms | Panels, drawers, accordions |
| `--duration-4` | 320 ms | Chart first draw, dialog enter |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Most transitions |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Dismissals |

Principles:
- Motion explains a change in position or state; it never decorates an idle screen.
- No looping animation except a functional loading spinner/progress.
- Charts animate **only on first mount or explicit run**, 320 ms draw; parameter tweaks update instantly with no re-animation.
- Page transitions: 8 px upward translate + fade, 180 ms. No slide-from-right route transitions.
- Press feedback: background/border change, not scale.
- Hover movement is limited to ≤ 2 px and only for interactive affordances.
- Respect `prefers-reduced-motion: reduce`: durations → 1 ms, transforms removed, chart animation off. A user setting can reduce further.
- Never animate numbers by counting up; values must be truthful at every frame.
- Skeleton shimmer is a slow opacity pulse (1.6 s) and is disabled under reduced motion (static block remains).

## 9. Iconography

- Curated inline SVG set, 1.5 px stroke, round joins? **No:** square/butt caps and miter joins reinforce precision. 16 px default, 20 px in buttons, 24 px in navigation/empty states.
- Icons are drawn on a 24 px grid, 2 px padding, currentColor.
- Only functional icons. No decorative icons in headings or beside every label.
- Icon-only buttons require `aria-label` and a tooltip; the tooltip is supplementary, not the accessible name.
- Automotive-specific glyphs (engine, gearbox, brake, road grade, fuel) are custom; generic UI glyphs (chevron, close, check, search, plus, trash, download) follow the same grid.
- No icon packs as a dependency in v1; the set is reviewed for consistency.

## 10. Core components

### 10.1 Button

| Property | Spec |
|---|---|
| Height | 40 px default; 32 px compact; 48 px large |
| Padding | 0 16 px (default), 0 12 px (compact) |
| Radius | 2 px |
| Type | Inter 13 px / 500; sentence case; no uppercase |
| Gap | 8 px icon↔label |
| Focus | 2 px `--color-focus`, offset 2 px |
| Transition | background/border 120 ms |

**Variants**
- **Primary:** accent background, `--color-on-accent` text, hover `--color-accent-hover`, active `--color-accent-pressed`. One primary action per view region.
- **Secondary:** transparent/surface-1 background, 1 px line, primary text, hover surface-2.
- **Ghost:** no border, secondary text, hover surface-2, used in toolbars.
- **Danger:** transparent with danger border/text for destructive confirmation; filled danger only for the final destructive action.
- **Icon:** 32/40 px square, same states.
- **Link:** text with underline on hover; never styled as a button.

**States:** hover, active, focus-visible, disabled (40% opacity, `not-allowed`), loading (`aria-busy`, spinner replaces leading icon, label “Running…”), success is a toast/inline confirmation — not a permanent button state.

### 10.2 Input / NumberInput

- Height 40 px; radius 2 px; background `--color-surface-1`; border 1 px `--color-line`; padding 0 12 px.
- Label above: `--text-2xs` uppercase, `--color-text-secondary`, 6 px gap.
- Numeric text: mono 14 px, tabular; unit suffix right, 12 px mono tertiary, separated by a 1 px divider.
- Helper: 12 px tertiary, 4 px below. Error: 12 px danger with icon, replaces helper, `aria-describedby`.
- Focus: border accent + focus ring; error + focus keeps blue ring and red border.
- Disabled: surface-2, tertiary text, no hover.
- Read-only: no border, transparent, value aligned with inputs.
- Range slider companion: numeric input + slider share a label and value; slider is not the only input.
- Never use placeholder as label. Never auto-select all text on focus (except explicit rename flows).

### 10.3 Select

- Native `<select>` styled inside a wrapper; 40 px height; custom chevron 16 px; no custom listbox until a real need (multi-select) appears.
- Options grouped where useful (`Petrol`, `Diesel`, `Alternative`).
- Unit/description line appears below the select when the choice changes model behaviour.
- Keyboard: native behaviour preserved.

### 10.4 Slider

- Track 4 px, surface-3; filled portion accent; thumb 16 px circle, accent fill with 2 px background ring.
- Value always shown in mono to the right; editable numeric field adjacent.
- Tick marks only when meaningful (grade presets, gear positions), 1 px, 8 px tall.
- Keyboard: arrows ± step, Home/End min/max, Page ± 10 steps. `aria-valuetext` includes units.
- Focus ring on the thumb, 2 px offset.
- No tooltips that obscure the thumb while dragging.

### 10.5 Switch

- 36 × 20 px track, 16 px thumb; off surface-3/line-strong, on accent.
- Label to the left, description below; switch itself is a `button role="switch"` with `aria-checked`.
- Used only for immediate boolean settings (start-stop, reduced motion, compare overlay), not for form submission.

### 10.6 Segmented control

- Bordered group, 1 px line, 2 px radius; segments 32–36 px high.
- Active: `--color-accent-soft` background + accent text + 2 px inset bottom rule.
- Inactive: secondary text; hover surface-2.
- Used for chart modes and unit toggles (≤ 4 options). More options → tabs or select.
- Arrow keys move selection; roving tabindex.

### 10.7 Tabs

- Underline tabs, 40 px height, 14 px UI 500; active 2 px accent underline, inactive secondary.
- Do not use pill tabs. Do not use tabs for sequential steps.
- Tabs control panels with `role="tablist"`, `aria-controls`, and arrow-key navigation.

### 10.8 Panel

- Background `--color-surface-1`, 1 px `--color-line`, radius 4 px, no shadow.
- Header: 16–24 px padding, `--text-2xs` eyebrow optional, 18 px title, optional actions right.
- Body: 24 px padding default; 0 for charts/tables that manage their own padding.
- Footer: hairline top, 16 px padding, right-aligned actions or metadata.
- Density variants: compact (16 px), default (24 px), stage (32–40 px).
- Never nest a panel inside a panel with the same surface; use a divider or a darker inset.

### 10.9 Instrument strip (signature)

- A horizontal band of 3–5 metrics at the top of a module page.
- Each metric: micro-label uppercase, value in mono 40 px, unit 12 px, optional delta/context line.
- Metrics separated by 1 px vertical hairlines, not cards.
- On mobile: 2-column grid, hairlines become horizontal between rows.
- Values use tabular numerals; updates do not animate.
- Exactly one metric may use accent colour (the primary result); the rest are primary text.
- Missing values show `—` with a short reason in the context line, never a fake zero.

### 10.10 Data table

- Header: 12 px uppercase, tertiary, 1 px bottom border; sticky when scrolling.
- Rows 36 px (compact) or 44 px (comfortable); 1 px row divider; hover surface-2; selected row accent-soft + 2 px left rule.
- Numeric cells right-aligned, mono, tabular; units in header or suffix, not repeated in every cell.
- Sortable headers use a chevron and `aria-sort`; sorting is client-side for ≤ 200 rows.
- Zebra striping only for very dense tables (> 12 columns); prefer hairlines.
- Horizontal scroll with a sticky first column on mobile; never truncate a critical number.
- Empty table state is a sentence plus action, not an empty grid.

### 10.11 Tooltip and popover

- Tooltip: max 280 px, surface-2, 1 px line, 3 px radius, shadow-overlay; 12 px text; 8 px padding; opens after 150 ms hover or immediately on focus; dismisses on Escape.
- Used for definitions, units, and icon-button labels. Never for essential instructions or long content.
- Info triggers are buttons with `aria-describedby`; hover-only is not sufficient on touch.
- Popover: anchored panel for vehicle selector or filters; 4 px radius, shadow-overlay, focus management.
- The Learn “model note” uses a slide-over (dialog), not a tooltip.

### 10.12 Dialog and slide-over

- Dialog max width 480 px (confirm) or 640 px (form); slide-over 420 px desktop, full width mobile.
- Background scrim `rgba(0,0,0,0.62)` with no blur.
- 4 px radius, 1 px line, shadow-dialog; 24 px padding.
- Focus trapped; initial focus on the first meaningful control or heading; Escape closes; focus returns to trigger.
- Destructive confirmation: explicit verb button (“Delete vehicle”), not “OK”. State the consequence and whether it can be undone.
- No nested dialogs.

### 10.13 Toast and inline notice

- Toast: bottom-right desktop, bottom-center mobile; max 360 px; surface-2, 1 px line, 4 px radius; 12 px text; auto-dismiss 5 s for success, persistent for errors with dismiss.
- `role="status"` for success, `role="alert"` for errors.
- Inline notice: 1 px left rule in semantic colour, 12–16 px padding, icon + title + body; used for model warnings, stale results, and blocking errors.
- Success feedback is quiet: “Saved” inline near the action plus optional toast. No confetti, no bouncing.

### 10.14 Badge and status pill

- Badge: 20 px height, 2 px radius, 11 px uppercase, 0.06em tracking; used for `DERIVED`, `USER CURVE`, `TRACTION-LIMITED`.
- Pill (999 px) only for status: `Saved`, `Stale`, `Error`, with a 6 px dot. Never use pills as buttons.
- Semantic colours use a soft background (12%) + full-colour text/icon; never colour-only.

### 10.15 Empty, loading, error

- **Empty:** 1 px dashed line? No. Use a quiet panel with a 24 px icon, 18 px title, 14 px explanation, one primary and one secondary action. Center-aligned only for full-page empty states.
- **Loading:** skeletons that match the final layout (metric bars, chart stage, table rows); no full-page spinner after the shell. Show progress after 150 ms.
- **Error:** inline notice + retry + “copy error ID”. Route errors preserve the shell where possible.
- **Stale:** amber hairline notice above results: “Inputs changed after this run. Results are from 14:32:08.” with “Recompute” if explicit.
- **No data:** axes are not rendered; state explains why (e.g., “μ must be greater than 0”).

### 10.16 Navigation

- Sidebar: 248 px, background `--color-bg`, 1 px right border; wordmark at top; vehicle chip; grouped links 40 px high; active item has accent-soft background, 2 px left rule, primary text; hover surface-2.
- Section labels: 11 px uppercase tertiary, 16 px top margin.
- Footer: unit summary, model version, help link.
- Collapsed: 68 px, icons centered, tooltips; active state remains visible.
- Topbar: 56 px, 1 px bottom border, breadcrumb left, vehicle chip/actions right; sticky with background.
- Mobile: drawer 280 px, scrim, close button, focus trap.

### 10.17 Breadcrumb

- 12 px, tertiary; separators `/` at 40% opacity; current page primary.
- Truncate only the middle vehicle name with a title attribute; never hide the current page.
- No breadcrumb on Cockpit.

### 10.18 Accordion

- Used for parameter groups on mobile and advanced settings.
- Header 44 px, 14 px UI 500, chevron rotates 180° in 180 ms; content 16 px padding.
- One or multiple open; state is local and not persisted unless it materially helps.
- `aria-expanded`, `aria-controls`; keyboard native button behavior.

### 10.19 Assumption / model note block

- Surface-1, hairline top and bottom, no card radius; heading “Model notes” with a small info icon.
- List of assumptions as 12–13 px lines; warnings with icon + text; a link to the full Learn topic.
- Always visible near results, not hidden in a tooltip.

## 11. Data visualization style

### 11.1 Chart frame
- Panel with a header: title (14 px UI 500), question/subtitle (12 px tertiary), optional mode control.
- Plot area: 280–360 px tall desktop, 240–280 px mobile.
- Margins: 16 px top/right, 40 px left, 32 px bottom. Y-axis label horizontal at top-left, not rotated, with unit.
- Background: panel surface, no gradient. Grid: horizontal only, 1 px `--chart-grid`; zero line stronger if negative values exist.
- Axis: 11 px mono, tertiary; tick lines off; 5–7 ticks maximum; units in the axis label, not repeated.
- Tooltip: custom, mono values, series name, unit, crosshair line 1 px dashed tertiary.
- Legend: direct labels at series ends where space allows; otherwise compact legend above the plot with 8 px line samples. Do not use colour-only legends.

### 11.2 Chart types and rules
| Need | Form |
|---|---|
| Torque/power vs RPM | Two line series, peak reference lines, shared RPM axis; dual unit scales labelled |
| Wheel torque vs speed | Multi-gear line segments; traction limit dashed; shift points marked |
| Speed/acceleration vs time | Line, event markers at target speeds, gear bands optional |
| Braking distance vs speed | Line + comparison series; surface conditions labelled |
| Force breakdown | Horizontal stacked bars or grouped bars; net force line |
| Fuel economy vs speed | Line with selected condition marker; no area fill |
| Gradeability | Line/area of attainable speed vs grade; limit marker |
| Comparison | Primary solid, comparison dashed, max three series |

**Prohibited:** pie/donut, 3D, gauges as primary data display (a gauge may appear only as a compact status accent, never as the only encoding), smoothed curves that imply data between points, decorative gradients, dual axes without labels, animated chart transitions on every update.

### 11.3 Accessibility
- Every chart has a short text summary and a “Show data” table with the same numbers.
- SVG is labelled or hidden from assistive technology when a duplicate table exists.
- Colour-blind safe: series differ by dash and label, not only hue.
- Minimum contrast 3:1 for graphical elements; 4.5:1 for text.
- No information conveyed only by a marker position; annotate events.
- Charts remain readable at 200% zoom; no fixed pixel text inside SVG.

## 12. Motion and feedback patterns

| Event | Feedback |
|---|---|
| Parameter change | Subtle status “Updating…” after 150 ms → “Updated” 1.5 s; no chart re-animation |
| Save vehicle | Inline “Saved” + timestamp; toast optional |
| Create/delete | Toast with action (“View”, “Undo” where safe) |
| Copy/export | Toast “Copied” / “Download started” |
| Error | Inline notice at the point of failure; toast only for cross-page errors |
| Navigation | Focus moves to h1; no elaborate transition |
| Hover | Border/background shift, 120 ms |
| Press | Background/border shift; no scale |
| Loading | Skeleton + optional progress; spinner only for actions |

## 13. Accessibility standards

- Target **WCAG 2.2 AA**.
- Body text ≥ 4.5:1; large text ≥ 3:1; graphical objects ≥ 3:1 against adjacent colours.
- Focus indicator: 2 px `--color-focus`, 2 px offset; never removed.
- Hit targets: 44×44 px minimum on touch, 32×32 px on fine pointers.
- All interactive elements reachable by keyboard; visible order matches DOM order.
- Form errors: associated with fields, summarized, and focused on submit.
- Charts: text summary + data table; every series named.
- Colour never the sole carrier of meaning.
- Reduced motion and `prefers-contrast` supported.
- 200% zoom and 400% reflow without loss of content or function.
- Screen-reader announcements are polite and not repeated on every keystroke.

## 14. Responsive rules

- No page-level horizontal scroll at 360 px.
- Charts reflow to full width and 240 px height minimum.
- Tables scroll within their panel, with a sticky first column when needed.
- Instrument strip: 3–5 columns desktop → 2 columns mobile.
- Parameter rail: left column → accordion/bottom sheet.
- Sidebar: expanded → icon rail → drawer.
- Actions: inline → overflow menu, but primary action always visible.
- Typography: display sizes clamp; body stays 14–16 px.
- Touch: inputs and buttons ≥ 44 px; sliders have 44 px touch area even if visually 16 px.

## 15. Token contract

Implementation uses CSS custom properties in `frontend/src/styles/tokens.css`.

```css
:root {
  /* colour — dark default */
  --color-bg: #0A0C0E;
  --color-surface-1: #101418;
  --color-surface-2: #161B21;
  --color-surface-3: #1D242C;
  --color-line: #28313A;
  --color-line-strong: #3B4652;
  --color-text-primary: #F3F5F7;
  --color-text-secondary: #AEB9C4;
  --color-text-tertiary: #788693;
  --color-text-disabled: #4E5A66;
  --color-accent: #FF5A1F;
  --color-accent-hover: #FF7442;
  --color-accent-pressed: #E84A12;
  --color-accent-soft: rgba(255, 90, 31, 0.12);
  --color-on-accent: #0A0C0E;
  --color-focus: #7FC4FF;
  --color-success: #43C98B;
  --color-warning: #E8B04B;
  --color-danger: #F05A5F;
  --color-info: #5AA7FF;
  --chart-1: #FF6B35;
  --chart-2: #5BC8C0;
  --chart-3: #D8B26A;
  --chart-4: #8FA6BC;
  --chart-5: #B58CE6;
  --chart-grid: #222A33;
  --chart-axis: #66737F;
  --chart-limit: #E8B04B;
  --chart-positive: #43C98B;
  --chart-negative: #F05A5F;

  /* type */
  --font-display: "Sora", system-ui, sans-serif;
  --font-ui: "Inter", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;
  --text-2xs: 0.6875rem;
  --text-xs: 0.75rem;
  --text-sm: 0.8125rem;
  --text-md: 0.875rem;
  --text-lg: 1rem;
  --text-xl: 1.125rem;
  --text-2xl: 1.375rem;
  --text-3xl: 1.75rem;
  --text-4xl: 2.25rem;
  --text-5xl: 3rem;
  --text-6xl: 4rem;
  --text-metric-md: 1.5rem;
  --text-metric-lg: 2.5rem;
  --text-metric-xl: 3.5rem;

  /* space */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;
  --space-20: 80px;
  --space-24: 96px;
  --space-32: 128px;

  /* geometry */
  --radius-xs: 2px;
  --radius-sm: 3px;
  --radius-md: 4px;
  --radius-lg: 6px;
  --radius-pill: 999px;
  --shadow-overlay: 0 12px 32px rgba(0, 0, 0, .42), 0 2px 8px rgba(0, 0, 0, .28);
  --shadow-dialog: 0 24px 64px rgba(0, 0, 0, .52);

  /* motion */
  --duration-1: 120ms;
  --duration-2: 180ms;
  --duration-3: 240ms;
  --duration-4: 320ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);

  /* layout */
  --sidebar-width: 248px;
  --sidebar-collapsed: 68px;
  --topbar-height: 56px;
  --content-max: 1440px;
  --reading-max: 72ch;

  /* layers */
  --z-sticky: 10;
  --z-dropdown: 30;
  --z-overlay: 40;
  --z-dialog: 50;
  --z-toast: 60;
}
```

Light-theme values are defined under `[data-theme="light"]` using the same token names; they are not shipped until Phase 11 verification is complete.

Component CSS uses semantic tokens only. Adding a raw colour in a component is a review failure unless it is a documented data-driven exception.

## 16. Design do / don't

| Do | Don't |
|---|---|
| Use hairlines and surface shifts to separate zones | Stack rounded cards with drop shadows |
| Use orange for one primary action and the primary series | Colour every heading and icon orange |
| Use tabular mono for all metrics and axes | Mix proportional digits in live values |
| Show units beside every number | Rely on a unit appearing once in a paragraph |
| Use 2–4 px radii on controls and panels | Use 16–24 px cards and pill buttons |
| Keep charts flat and labelled | Use gradients, 3D, or unlabelled dual axes |
| Use whitespace generously in result stages | Cram every metric into equal cards |
| Animate state changes briefly | Animate idle decoration or count-up numbers |
| Make warnings specific and actionable | Use generic red “invalid” states |
| Design empty and error states as real surfaces | Show blank panels or fake sample data |

## 17. Signature patterns (must remain consistent)

1. **Instrument strip** — hairline-separated metrics above every module result.
2. **Parameter rail** — grouped, unit-aware controls at left; results dominate the stage.
3. **Hairline chart panel** — labelled axes, mono ticks, direct series labels, data-table toggle.
4. **Model notes band** — assumptions and warnings beside every result, one click from the full model.
5. **Signal orange restraint** — one accent action per region; accent means “this matters now”.
6. **Module index** — `01 ENGINE`, `02 GEARBOX`, … as micro-labels, reinforcing the engineering sequence.

## 18. Design system Definition of Done (Phase 02)

- Tokens implemented exactly; no component-level hex values.
- Fonts self-hosted with only required weights.
- Button, input, number input, select, slider, switch, segmented control, tabs, panel, metric strip, table, tooltip, dialog, toast, badge, empty/loading/error states implemented and documented in code comments.
- Keyboard and focus states verified for every interactive primitive.
- Contrast verified against this document; any deviation documented and approved.
- Component examples exercised in tests, not a throwaway demo page.
- Reduced motion verified globally.
- Responsive behaviour verified at 360, 768, 1024, 1440 px.
