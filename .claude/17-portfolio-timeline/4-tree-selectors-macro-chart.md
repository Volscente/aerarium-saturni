# #84: Tree Selectors and Macro Chart

**GitHub Issue:** [84 — Tree Selectors and Macro Chart](https://github.com/Volscente/aerarium-saturni/issues/84)
**GitHub Milestone:** [17-portfolio-timeline](https://github.com/Volscente/aerarium-saturni/milestone/13)
**Notion page:** [17 Portfolio Timeline](https://app.notion.com/p/17-Portfolio-Timeline-3f75cc6c0f078057b978ede9a2a0a52f)

---

## Technical Scope

**In scope:**

- `frontend/app/(tabularium)/tabularium/portfolio/components/TimelineTreeSelector.tsx` — new collapsible tree with an independent checkbox per node; expand/collapse is separate from check. Generic over depth, so TASK-5 reuses it for the three-level micro tree
- `frontend/app/(tabularium)/tabularium/components/chartGeometry.ts` — new shared module extracted from `TimelineChart`: date/day helpers, linear scales, nearest-point search, layout constants and a `useElementWidth` hook. Used by both charts
- `frontend/app/(tabularium)/tabularium/components/TimelineChart.tsx` — modified only to import the extracted helpers instead of defining them; behaviour unchanged
- `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioTimelineChart.tsx` — new hand-rolled SVG multi-line chart (hover crosshair, tooltip, daily ISO-date X-axis, legend) built on `chartGeometry.ts`. Separate component from the existing `TimelineChart`
- `frontend/app/(tabularium)/tabularium/portfolio/components/MacroTimeline.tsx` — the top chart: builds the Portfolio total > Owner > Broker tree from the payload, owns nothing, renders selector + chart
- `frontend/app/(tabularium)/tabularium/portfolio/utils/timelineSeries.ts` — pure helpers: tree/line building, node keys, portfolio-total aggregation, flow-adjusted normalization
- `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — hold the macro selection and the Y-axis mode (see "Selection state lives in `PortfolioPageClient`"), replace the TASK-3 placeholder with `<MacroTimeline />`, add the Absolute / Normalized toggle above it
- `frontend/README.md` — Key components (including the shared `chartGeometry.ts`, what it contains and which charts use it) and Changelog entries

**Out of scope:**

- The micro chart and its Owner > Broker > ETF tree (TASK-5; `TimelineTreeSelector` and `PortfolioTimelineChart` are built to be reused, but nothing ETF-level is wired here)
- Making the Y-axis toggle's placement final (TASK-5 decides it), point downsampling and the Lighthouse run (TASK-5)
- Any behaviour or visual change to `TimelineChart`, and any change to `RegistryPriceSection` or `portfolio/page.tsx`. `TimelineChart` is touched only to consume the extracted helpers
- A shared chart JSX component: `TimelineChart` owns data fetching, ETF ids and three modes, so only pure helpers and the width hook are shared
- Any backend change; payload and fetch plumbing are delivered by TASK-2 and TASK-3
- A date-range picker or zoom: the plotted range is each series' full length
- Persisting selection across page reloads
- A fourth Tabularium sub-route

---

## Architecture

```txt
PortfolioPageClient ('use client')
  │  timeline: { status: 'ready', data: PortfolioTimelineResponse }     ── from TASK-3
  │  macroChecked: Set<string>        yMode: 'absolute' | 'normalized'  ── NEW, lives here
  │
  ├── Y-axis toggle  [Absolute € | Normalized %]
  │
  └── <MacroTimeline data checked onToggle yMode />
            │
            ├── buildMacroTree(data.owners) → TimelineTreeNode[]        (Portfolio total > Owner > Broker)
            │         total = sumSeries(owner series)  (client-side, per date)
            │         │
            │         ▼
            │   <TimelineTreeSelector nodes checked onToggle />
            │         (expand/collapse = local state; check = lifted)
            │
            └── buildLines(nodes, checked, yMode) → ChartLine[]
                      │   absolute:   points as returned (value in EUR)
                      │   normalized: normalizeSeries(points) → % since first day
                      ▼
                <PortfolioTimelineChart lines yMode />
                      │  chartGeometry.makeScales → SVG paths, ticks, crosshair, tooltip, legend
                      ▼
                  empty prompt | lines
```

### Selection state lives in `PortfolioPageClient`

TASK-3 recorded this as a hand-over: the body of the Timeline tab unmounts on every tab switch and on the invalidation reset, so state held inside the chart components would be lost. `macroChecked` (a `Set` of node keys) and `yMode` therefore live in `PortfolioPageClient` and are passed down as props. Keys that no longer exist in a fresh payload are not removed from state; they are ignored at render time by filtering against the keys of the current tree. This avoids an effect that syncs state to props, and a node that disappears and later returns is simply checked again. The expanded/collapsed state of tree nodes is cosmetic and stays local to `TimelineTreeSelector`; it resets with the tab.

### Why a new chart component, but shared geometry

`TimelineChart` is bound to ETF ids, `fetchPriceHistory` and its own rebased/percent/absolute modes, so the new chart is a separate component. The RFC proposed duplicating the geometry to leave `TimelineChart` untouched; that is superseded: duplicating `makeScales`, `nearestPointIndex`, the day helpers and the ResizeObserver logic would leave two copies to keep in sync. They are moved once into `chartGeometry.ts` with no behaviour change, and both charts import them. The move is a pure cut-and-paste of already-working code plus an optional `includeZero` flag on `makeScales` (default off, so `TimelineChart` renders identically).

### Portfolio total is computed client-side

The payload has owner, broker and ETF series but no cross-owner total. `sumSeries` adds the owners' points per date (`value` and `net_flow` both summed). This is exact because every series is a contiguous daily series ending on the same last price date and is 0 before its start, so a missing date is treated as 0 and the summed `net_flow` stays correct for normalization. Cost is owners × days (a few thousand additions), computed once in a `useMemo`. A backend `total` series was rejected: it would reopen the delivered TASK-2 contract and models for something derivable in the browser.

### Normalization is client-side, per line

Both modes read the same fetched series, so toggling never refetches (RFC objective). `normalizeSeries` runs inside a `useMemo` keyed on the checked lines and `yMode`.

---

## Tech Stack

No new packages required. SVG is hand-rolled, as in `TimelineChart`; `lucide-react` is already installed (used for the tree chevrons).
---

## Implementation Details

### Modules / Files

| File                                                                                     | Action | Description                                                                          |
| ---------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------ |
| `frontend/app/(tabularium)/tabularium/components/chartGeometry.ts`                       | Create | Extracted from `TimelineChart`: constants, `dayNumber`, `dayToDate`, `makeScales`, `nearestPointIndex`, `useElementWidth` |
| `frontend/app/(tabularium)/tabularium/portfolio/utils/timelineSeries.ts`                 | Create | Node keys, macro tree, `sumSeries`, line building, flow-adjusted normalization       |
| `frontend/app/(tabularium)/tabularium/portfolio/components/TimelineTreeSelector.tsx`     | Create | Collapsible tree, independent checkboxes                                             |
| `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioTimelineChart.tsx`   | Create | Multi-line SVG chart with crosshair, tooltip and legend                              |
| `frontend/app/(tabularium)/tabularium/portfolio/components/MacroTimeline.tsx`            | Create | Top chart: tree + chart wiring                                                       |
| `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx`      | Modify | Selection and mode state, toggle, mount `MacroTimeline` in place of the placeholder  |
| `frontend/app/(tabularium)/tabularium/components/TimelineChart.tsx`                      | Modify | Delete the local copies of the extracted helpers and import them; no behaviour change |
| `frontend/README.md`                                                                     | Modify | Key components and Changelog                                                         |

Existing `portfolio/utils/` is the home of the other Portfolio helpers; the new helper module follows that folder. The timeline interfaces (`TimelinePoint`, `TimelineOwnerSeries`, …) are already exported from `PortfolioPageClient.tsx` by TASK-3 and are imported with `import type`, which avoids a runtime circular import between the client component and its children.

---

### Key Functions

```ts
export type YMode = 'absolute' | 'normalized'

export interface TimelineTreeNode {
  key: string
  label: string
  depth: number
  points: TimelinePoint[]
  children: TimelineTreeNode[]
}

export interface ChartLine {
  key: string
  label: string
  colorIndex: number
  points: { date: string; value: number }[]
}
```

```ts
export const TOTAL_KEY: string
export function nodeKey(...parts: string[]): string
// Joins level-tagged parts, e.g. nodeKey('owner', o) / nodeKey('owner', o, 'broker', b) (/ 'etf', isin in TASK-5).
```

- Notes: Uses the ASCII unit separator (`\u001f`), not `|` or `/`, because owner and broker names are free text. The level tags prevent an owner named like the total node from colliding with `TOTAL_KEY`. Keys are the identity used for selection, colour and tooltip rows, so they must be stable across refetches.

```ts
export function sumSeries(series: TimelinePoint[][]): TimelinePoint[]
// Adds value and net_flow per date across series; a date missing from a series counts as 0. Returns ascending dates.
```

- Notes: Valid because every series is contiguous daily and 0 before its start (TASK-1). Returns `[]` for an empty input.

```ts
export function buildMacroTree(owners: TimelineOwnerSeries[]): TimelineTreeNode[]
// One root "Portfolio total" node (depth 0, points = sumSeries of owners) > owners (depth 1) > brokers (depth 2); ETF series ignored.
```

- Notes: Preserves backend order (the engine already returns owners and brokers sorted). A node with an empty `points` array is still listed but cannot plot a line. The root is omitted when there are no owners. Checking the root plots only the total, not its children; with the default selection (root only) the chart shows a single line for the whole portfolio.

```ts
export function normalizeSeries(points: TimelinePoint[]): { date: string; value: number }[]
// Flow-adjusted growth in % since the series' first day: index chained from daily returns excluding net_flow.
```

- Notes:
  - Daily return on day `t` is `(V_t − F_t) / V_{t−1}` where `V` is `value` and `F` is `net_flow`. The index starts at 100 on the first point and is multiplied by that return each day; the plotted value is `index − 100`.
  - If `V_{t−1} <= 0` (the position was fully sold, or this is the first point) the return is skipped and the index carries forward unchanged. A reopened position therefore continues from the last index rather than restarting at 0 or dividing by zero.
  - A sell is a negative `F_t`, so a full sell-out gives `(0 − (−V_{t−1})) / V_{t−1} ≈ 1`, i.e. no growth on that day. The daily return is still floored at 0 as a guard against sells priced above the carried-forward close, so the index can never go negative.
  - Fees are part of `net_flow` (RFC), so a buy with a fee registers as a small negative return on that day. This is the accepted consequence of counting fees as flow.
  - Points are returned for every input day, so lines keep the full daily axis.

```ts
export function buildLines(
  nodes: TimelineTreeNode[],
  checked: ReadonlySet<string>,
  mode: YMode,
): ChartLine[]
// Flattens the tree, keeps checked nodes that have points, and applies normalization when mode is 'normalized'.
```

- Notes: `colorIndex` is the node's position in the depth-first flattening of the whole tree (checked or not), so a line keeps its colour when other nodes are toggled, matching the behaviour of `TimelineChart`. Checked keys absent from the tree are ignored.

```tsx
export function TimelineTreeSelector(props: {
  nodes: TimelineTreeNode[]
  checked: ReadonlySet<string>
  onToggle: (key: string) => void
  colorOf: (key: string) => string
  ariaLabel: string
}): JSX.Element
// Renders nested rows: chevron (expand/collapse) + checkbox (select) + label, with a colour swatch when checked.
```

- Notes: Expanded keys are local `useState<Set<string>>`, the root and owner nodes expanded by default. The chevron is a separate `<button aria-expanded>` and the checkbox a native `<input type="checkbox">` inside a `<label>`, so clicking one never triggers the other. Container uses `role="tree"`-free semantics (nested `<ul>`) to avoid half-implementing the ARIA tree keyboard contract; native controls keep keyboard access.

```tsx
export function PortfolioTimelineChart(props: {
  lines: (ChartLine & { color: string })[]
  mode: YMode
  ariaLabel: string
}): JSX.Element
// Fluid SVG line chart: ResizeObserver width, makeScales, hover crosshair, tooltip, legend, empty prompt.
```

- Notes:
  - Geometry constants, `makeScales`, `nearestPointIndex` and `useElementWidth` come from `chartGeometry.ts`; the X scale is linear over day numbers so weekends keep their width, though in this payload every calendar day has a point.
  - The Y domain is padded by 5 %. In normalized mode the chart passes `includeZero: true` to `makeScales` so the baseline is visible. Y ticks format as `€1,234` (absolute, `Intl.NumberFormat('en-IE')`) or `+12.3%` (normalized).
  - Lines start on different dates; each path is drawn only over its own points. The tooltip shows `—` for a line with no point on the hovered date.
  - Rendering shows one `<path>` per line. No downsampling here (TASK-5).
  - Empty state when `lines.length === 0`: "Select an owner or broker to see its value over time."

```tsx
export function MacroTimeline(props: {
  owners: TimelineOwnerSeries[]
  checked: ReadonlySet<string>
  onToggle: (key: string) => void
  mode: YMode
}): JSX.Element
// Top chart: memoized tree, lines and colours; selector on the left, chart on the right (stacked on narrow screens).
```

```ts
// chartGeometry.ts (moved from TimelineChart, signatures unchanged except the optional flag)
export const CHART_HEIGHT_PX: number, MARGIN: {...}, TICK_COUNT: number
export function dayNumber(date: string): number
export function dayToDate(day: number): string
export function makeScales(lines: { points: { date: string; value: number }[] }[], width: number, height: number, options?: { includeZero?: boolean }): Scales
export function nearestPointIndex(dates: string[], pointerX: number, x: (date: string) => number): number
export function useElementWidth(ref: RefObject<HTMLElement>, active: boolean): number
// Pure helpers plus the ResizeObserver width hook that TimelineChart currently inlines.
```

- Notes: `makeScales` is typed on `{ points }[]` instead of `TimelineChart`'s private `ChartLine`, so both charts satisfy it structurally. `SERIES_COLORS` stays in `TimelineChart`; the new chart declares its own palette, since a shared one would couple the ETF registry's colours to the Portfolio's. `useElementWidth` takes `active` to preserve `TimelineChart`'s behaviour of re-attaching the observer when the plot box appears.

---

### Data Models / Schemas

No backend or payload change. Existing payload interfaces from TASK-3 (`PortfolioTimelineResponse`, `TimelineOwnerSeries`, `TimelineBrokerSeries`, `TimelinePoint`) are consumed as is. New state in `PortfolioPageClient`:

```ts
const [macroChecked, setMacroChecked] = useState<ReadonlySet<string>>(new Set())
const [yMode, setYMode] = useState<YMode>('absolute')
```

Default selection is empty, which would show a blank chart on first open. Check only `TOTAL_KEY` the first time a payload with owners is ready, so the user sees the entire portfolio (all owners, all brokers) as a single line, then never touch the selection again automatically:

```ts
// Seeded once, on first 'ready' with owners.length > 0, if the user has not changed the selection.
```

- Notes: A `useRef` flag `hasSeededMacro` guards this, so a user who unchecks everything does not have it re-seeded on the next invalidation reload.

Layout of the Timeline tab after this task:

| Region                                            | Content                                                          |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| Notices (TASK-3, unchanged)                       | Loading, error with Retry, empty, skipped transactions           |
| Toggle row                                        | `Absolute €` / `Normalized %` buttons (`aria-pressed`)           |
| Macro block (this task)                           | Tree selector (left) + chart (right)                             |
| Micro block (TASK-5)                              | Not rendered                                                     |

---

### Testing Strategy

The frontend has no unit-test runner (only a Playwright screenshot spec, `tests/mobile-screenshot.spec.ts`), and this task adds none. Normalization and `sumSeries` are the non-trivial computations and are verified with throwaway scripts; the rest by lint, type check and a manual run. Because `TimelineChart` is modified, `/tabularium/etf-registry` gets an explicit regression check.

**Static checks:**

```bash
cd frontend && npm run lint && npx tsc --noEmit
```

**Logic check of `normalizeSeries`** (throwaway, not committed):

```bash
cd frontend && npx tsx -e "import { normalizeSeries } from './app/(tabularium)/tabularium/portfolio/utils/timelineSeries'; console.log(normalizeSeries([
  { date: '2026-01-01', value: 1000, net_flow: 1000 },
  { date: '2026-01-02', value: 1100, net_flow: 0 },
  { date: '2026-01-03', value: 2100, net_flow: 1000 },
  { date: '2026-01-04', value: 2205, net_flow: 0 },
]))"
```

Verify: values are `0`, `10`, `10`, `15.5` (+10 % on day 2, a 1,000 contribution on day 3 adds no growth, +5 % on day 4: 1.10 × 1.05 = 1.155).

**Logic check of `sumSeries`** (throwaway): two series, one starting a day later, sum to `value`/`net_flow` totals per date, the late series counting as 0 on the first day; and the normalized total equals a manually weighted result for the same inputs.

**Regression check of the extraction** (`/tabularium/etf-registry`):

- Before touching `TimelineChart.tsx`, capture reference screenshots of the price chart in rebased, percent and absolute modes with two ETFs selected (hover state included).
- After the extraction, repeat and compare: axes, ticks, line paths, crosshair snapping and tooltip position must be identical.
- `grep -n "function makeScales\|function nearestPointIndex\|function dayNumber" "frontend/app/(tabularium)/tabularium/components/TimelineChart.tsx"` returns nothing.
- Lighthouse on `/tabularium/etf-registry` stays ≥ 90 (CI gate).

**Integration test** (manual, backend from TASK-2 running with seeded data):

```bash
just run_backend   # or the project's equivalent
cd frontend && npm run dev
```

Verify in the browser at `/tabularium/portfolio`, Timeline tab:

- On first open only "Portfolio total" is checked and the chart shows one line equal to the sum of all owners; the tree shows the root and owners expanded with brokers beneath.
- Checking an owner adds that owner's line, checking `Owner > Broker` adds that broker's value; checking a parent does not check its children.
- With a single owner, the total line equals that owner's line.
- Clicking a chevron toggles expansion without changing checked state, and clicking a checkbox does not collapse the node.
- Toggle **Normalized %**: no new request in the Network tab; every line starts at 0 % on its first day; a large purchase day does not show as a jump.
- Hover: crosshair snaps to a day, tooltip shows the ISO date and one row per line, `—` for lines that have not started yet.
- X-axis labels are ISO dates (`2026-01-01`), and weekends are present in the data.
- Leave to another tab and return: selection and mode are kept, no refetch.
- Add a transaction via the drawer: payload reloads, selection is kept, a vanished key is simply ignored.
- Resize to ~375 px: selector stacks above the chart, no horizontal page scroll.
- Dark mode: lines, axis labels and tooltip stay legible.

**Edge cases:**

- Nothing checked → empty prompt, no SVG.
- A single-point series (position opened on the last day) → drawn as a dot, normalized value 0 %.
- Series with a full sell-out (value `0` afterwards) → absolute line drops to 0; normalized index stays flat from the sell-out day and continues from there if the position reopens.
- Owner with no brokers or a node with empty `points` → listed in the tree, checkable, plots nothing and does not break the Y-scale (`Math.min()` of an empty array is never called).
- Two lines with different start dates → each starts on its own first day; the X domain spans the earliest to latest checked point.
- Flat series (all values equal) → Y domain widened artificially, as in `TimelineChart`.
- Broker platform names containing `|`, `/` or spaces → unique keys, selection unaffected.

---

### Open Questions / Risks

- [x] **Default selection:** The RFC and proposal do not say what is plotted on first open. This spec preselects every owner's total once. If you prefer an empty chart with a prompt, drop the seeding. **Needs your call.** **Target:** before implementation. **Answer:** By default it should show the entire portfolio (All ownwers, All Brokers, All ETFs). **Resolution:** a client-side "Portfolio total" root node (sum of owners per date) is added to the macro tree and is the only node checked by default, giving one line for the whole portfolio. Feasible without a backend change (see "Portfolio total is computed client-side"). The "All ETFs" part belongs to the micro chart and is a TASK-5 default.
- [x] **Where the Y-axis toggle sits:** The planning doc assigns the shared toggle to TASK-5 but TASK-4 needs a way to show Normalized mode. The toggle is added above the macro block here and TASK-5 will keep it in place above both charts. **Target:** before implementation. **Answer:** Agree on the minimal toggle; TASK-5 decides its final placement. **Resolution:** TASK-4 ships a minimal toggle above the macro block; the TASK-5 planning entry now lists the placement decision explicitly.
- [x] **Normalization at sell-out / re-open:** The chain carries the index across a zero-value gap. This keeps lines continuous but means a re-opened position is not rebased. The RFC says "chains daily returns adjusted for that day's `net_flow`" without covering this case. **Target:** confirm during review, otherwise ship as specified. **Answer:** Ship as specified.
- [x] **Duplicated chart geometry:** `PortfolioTimelineChart` copies `makeScales`, `nearestPointIndex` and tooltip positioning from `TimelineChart`, per the RFC. Extracting shared primitives is deferred. **Target:** after TASK-5. **Answer:** We can extracte the shared primitives even in this TASK-4. Important is that it is well documented in the README.md. **Resolution:** extracted into `components/chartGeometry.ts` (helpers and width hook only, no shared JSX), `TimelineChart` is changed to import them with no behaviour change, with a regression check on `/tabularium/etf-registry` and a README section. This supersedes the RFC's "leave `TimelineChart` untouched / duplicate" decision.
- [x] **Interactivity with many points:** ~660 daily points × several lines per chart should be fine; the 2 MB payload threshold from TASK-2 is checked in TASK-5. If hovering lags before then, throttle `onPointerMove` with `requestAnimationFrame`. **Target:** TASK-5 Lighthouse check. **Answer:** UAT will tell us also if the usability is impacted. Nothing to do here.
- [x] **Value on purchase day:** A buy is valued at that day's close, so absolute lines can step slightly on buy days (accepted in the RFC); normalized lines treat that gap as return. **Target:** accepted, document in `frontend/README.md`. **Answer:** Everything has been already decided.
