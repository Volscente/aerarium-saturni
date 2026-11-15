# #84: Tree Selectors and Macro Chart

**GitHub Issue:** [84 — Tree Selectors and Macro Chart](https://github.com/Volscente/aerarium-saturni/issues/84)
**GitHub Milestone:** [17-portfolio-timeline](https://github.com/Volscente/aerarium-saturni/milestone/13)
**Notion page:** [17 Portfolio Timeline](https://app.notion.com/p/17-Portfolio-Timeline-3f75cc6c0f078057b978ede9a2a0a52f)

---

## Technical Scope

**In scope:**

- `frontend/app/(tabularium)/tabularium/portfolio/components/TimelineTreeSelector.tsx` — new collapsible tree with an independent checkbox per node; expand/collapse is separate from check. Generic over depth, so TASK-5 reuses it for the three-level micro tree
- `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioTimelineChart.tsx` — new hand-rolled SVG multi-line chart (fluid width, hover crosshair, tooltip, daily ISO-date X-axis, legend). Separate from the existing `TimelineChart`
- `frontend/app/(tabularium)/tabularium/portfolio/components/MacroTimeline.tsx` — the top chart: builds the Owner > Broker tree from the payload, owns nothing, renders selector + chart
- `frontend/app/(tabularium)/tabularium/portfolio/utils/timelineSeries.ts` — pure helpers: tree/line building, node keys, flow-adjusted normalization
- `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — hold the macro selection and the Y-axis mode (see "Selection state lives in `PortfolioPageClient`"), replace the TASK-3 placeholder with `<MacroTimeline />`, add the Absolute / Normalized toggle above it
- `frontend/README.md` — Key components and Changelog entries for the new components

**Out of scope:**

- The micro chart and its Owner > Broker > ETF tree (TASK-5; `TimelineTreeSelector` and `PortfolioTimelineChart` are built to be reused, but nothing ETF-level is wired here)
- Making the Y-axis toggle's placement final, point downsampling and the Lighthouse run (TASK-5)
- Any change to `TimelineChart`, `RegistryPriceSection` or `portfolio/page.tsx`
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
            ├── buildMacroTree(data.owners) → TimelineTreeNode[]        (Owner > Broker)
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
                      │  makeScales → SVG paths, ticks, crosshair, tooltip, legend
                      ▼
                  empty prompt | lines
```

### Selection state lives in `PortfolioPageClient`

TASK-3 recorded this as a hand-over: the body of the Timeline tab unmounts on every tab switch and on the invalidation reset, so state held inside the chart components would be lost. `macroChecked` (a `Set` of node keys) and `yMode` therefore live in `PortfolioPageClient` and are passed down as props. Keys that no longer exist in a fresh payload are not removed from state; they are ignored at render time by filtering against the keys of the current tree. This avoids an effect that syncs state to props, and a node that disappears and later returns is simply checked again. The expanded/collapsed state of tree nodes is cosmetic and stays local to `TimelineTreeSelector`; it resets with the tab.

### Why a new chart component instead of reusing `TimelineChart`

`TimelineChart` is bound to ETF ids, `fetchPriceHistory` and its own rebased/percent/absolute modes. The RFC decides to leave it untouched and duplicate the minimal geometry. The scales, nearest-point search and tooltip positioning are copied in simplified form (no data fetching, one mode flag). The duplication is deliberate and flagged for a later extraction.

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
| `frontend/app/(tabularium)/tabularium/portfolio/utils/timelineSeries.ts`                 | Create | Node keys, macro tree and line building, flow-adjusted normalization                 |
| `frontend/app/(tabularium)/tabularium/portfolio/components/TimelineTreeSelector.tsx`     | Create | Collapsible tree, independent checkboxes                                             |
| `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioTimelineChart.tsx`   | Create | Multi-line SVG chart with crosshair, tooltip and legend                              |
| `frontend/app/(tabularium)/tabularium/portfolio/components/MacroTimeline.tsx`            | Create | Top chart: tree + chart wiring                                                       |
| `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx`      | Modify | Selection and mode state, toggle, mount `MacroTimeline` in place of the placeholder  |
| `frontend/app/(tabularium)/tabularium/components/TimelineChart.tsx`                      | Reuse  | Not modified; geometry helpers are read for reference only, then duplicated          |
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
export function nodeKey(...parts: string[]): string
// Joins owner / broker (/ isin in TASK-5) with a separator that cannot occur in names.
```

- Notes: Uses the ASCII unit separator (`\u001f`), not `|` or `/`, because broker platform names are free text. Keys are the identity used for selection, colour and tooltip rows, so they must be stable across refetches.

```ts
export function buildMacroTree(owners: TimelineOwnerSeries[]): TimelineTreeNode[]
// Owner nodes (depth 0) with their brokers as children (depth 1); ETF series are ignored.
```

- Notes: Preserves backend order (the engine already returns owners and brokers sorted). A node with an empty `points` array is still listed but cannot plot a line.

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

- Notes: Expanded keys are local `useState<Set<string>>`, owners expanded by default. The chevron is a separate `<button aria-expanded>` and the checkbox a native `<input type="checkbox">` inside a `<label>`, so clicking one never triggers the other. Container uses `role="tree"`-free semantics (nested `<ul>`) to avoid half-implementing the ARIA tree keyboard contract; native controls keep keyboard access.

```tsx
export function PortfolioTimelineChart(props: {
  lines: (ChartLine & { color: string })[]
  mode: YMode
  ariaLabel: string
}): JSX.Element
// Fluid SVG line chart: ResizeObserver width, makeScales, hover crosshair, tooltip, legend, empty prompt.
```

- Notes:
  - Geometry constants (`CHART_HEIGHT_PX`, `MARGIN`, `TICK_COUNT`) are copied from `TimelineChart`; the X scale is linear over day numbers so weekends keep their width, though in this payload every calendar day has a point.
  - The Y domain is padded by 5 %. In normalized mode the domain always includes 0 so the baseline is visible. Y ticks format as `€1,234` (absolute, `Intl.NumberFormat('en-IE')`) or `+12.3%` (normalized).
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

---

### Data Models / Schemas

No backend or payload change. Existing payload interfaces from TASK-3 (`PortfolioTimelineResponse`, `TimelineOwnerSeries`, `TimelineBrokerSeries`, `TimelinePoint`) are consumed as is. New state in `PortfolioPageClient`:

```ts
const [macroChecked, setMacroChecked] = useState<ReadonlySet<string>>(new Set())
const [yMode, setYMode] = useState<YMode>('absolute')
```

Default selection is empty, which would show a blank chart on first open. Preselect all owner (depth-0) nodes the first time a payload is ready, so the user sees each owner's total at once, then never touch the selection again automatically:

```ts
// Seeded once, on first 'ready', if macroChecked is empty and has never been set by the user.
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

The frontend has no unit-test runner (only a Playwright screenshot spec), and this task adds none. The normalization logic is the only non-trivial computation and is verified with a throwaway script; the rest by lint, type check and a manual run.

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

**Integration test** (manual, backend from TASK-2 running with seeded data):

```bash
just run_backend   # or the project's equivalent
cd frontend && npm run dev
```

Verify in the browser at `/tabularium/portfolio`, Timeline tab:

- Owners are checked by default and each plots one line; the tree shows owners expanded with brokers beneath.
- Checking `Owner > Broker` adds a line equal to that broker's value; checking a parent does not check its children.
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

- [ ] **Default selection:** The RFC and proposal do not say what is plotted on first open. This spec preselects every owner's total once. If you prefer an empty chart with a prompt, drop the seeding. **Needs your call.** **Target:** before implementation.
- [ ] **Where the Y-axis toggle sits:** The planning doc assigns the shared toggle to TASK-5 but TASK-4 needs a way to show Normalized mode. The toggle is added above the macro block here and TASK-5 will keep it in place above both charts. **Needs your call** if you want it visually tied to each chart instead. **Target:** before implementation.
- [ ] **Normalization at sell-out / re-open:** The chain carries the index across a zero-value gap. This keeps lines continuous but means a re-opened position is not rebased. The RFC says "chains daily returns adjusted for that day's `net_flow`" without covering this case. **Target:** confirm during review, otherwise ship as specified.
- [ ] **Duplicated chart geometry:** `PortfolioTimelineChart` copies `makeScales`, `nearestPointIndex` and tooltip positioning from `TimelineChart`, per the RFC. Extracting shared primitives is deferred. **Target:** after TASK-5.
- [ ] **Interactivity with many points:** ~660 daily points × several lines per chart should be fine; the 2 MB payload threshold from TASK-2 is checked in TASK-5. If hovering lags before then, throttle `onPointerMove` with `requestAnimationFrame`. **Target:** TASK-5 Lighthouse check.
- [ ] **Value on purchase day:** A buy is valued at that day's close, so absolute lines can step slightly on buy days (accepted in the RFC); normalized lines treat that gap as return. **Target:** accepted, document in `frontend/README.md`.
