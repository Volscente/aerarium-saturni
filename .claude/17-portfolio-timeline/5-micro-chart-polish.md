# #84: Micro Chart and Polish

**GitHub Issue:** [84 — Micro Chart and Polish](https://github.com/Volscente/aerarium-saturni/issues/84)
**GitHub Milestone:** [17-portfolio-timeline](https://github.com/Volscente/aerarium-saturni/milestone/13)
**Notion page:** [17 Portfolio Timeline](https://app.notion.com/p/17-Portfolio-Timeline-3f75cc6c0f078057b978ede9a2a0a52f)

---

## Technical Scope

**In scope:**

- `frontend/app/(tabularium)/tabularium/portfolio/utils/timelineSeries.ts` — add `buildMicroTree` (Owner > Broker > ETF); `buildLines`, `normalizeSeries`, `nodeKey` are reused unchanged
- `frontend/app/(tabularium)/tabularium/portfolio/components/TimelinePanel.tsx` — new: the "tree selector + chart" body currently inlined in `MacroTimeline` (memoized lines, colour index map, responsive layout), extracted so both charts share it
- `frontend/app/(tabularium)/tabularium/portfolio/components/MacroTimeline.tsx` — modified only to delegate its body to `TimelinePanel`; behaviour unchanged
- `frontend/app/(tabularium)/tabularium/portfolio/components/MicroTimeline.tsx` — new: builds the Owner > Broker > ETF tree and renders `TimelinePanel`
- `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioTimelineChart.tsx` — new optional `emptyMessage` prop (the hard-coded prompt mentions "owner or broker", wrong for ETFs); `LINE_COLORS` extended from 6 to 10 entries (the first 6 unchanged, so macro colours do not move)
- `frontend/app/(tabularium)/tabularium/portfolio/components/TimelineTreeSelector.tsx` — render a node without a checkbox when `selectable === false` (used for the micro tree's owner and broker grouping rows)
- `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — `microChecked` state + one-time default seeding, `toggleMicro`, mount `<MicroTimeline />` under the macro block, section headings, final placement of the shared Y-axis toggle
- Performance verification on `/tabularium/portfolio` (bundle size, payload size, hover cost, Lighthouse) and, **only if the measurements require it**, the mitigations listed under "Performance gates"
- `frontend/README.md` — Key components and Changelog; `CHANGELOG.md` and version bumps following the pattern of the TASK-4 commit (`94079c59`)

**Out of scope:**

- Any backend change: the payload already carries `owners > brokers > etfs` series (TASK-2)
- A cross-owner "per ETF" aggregation (the same ETF held at two brokers stays two separate lines, per the RFC)
- A date-range picker, zoom, persisted selection across reloads, or a charting library
- Changes to `TimelineChart`, `chartGeometry.ts`, `RegistryPriceSection` or `portfolio/page.tsx`
- A frontend unit-test runner (none exists; same stance as TASK-4)
- A fourth Tabularium sub-route

---

## Architecture

```txt
PortfolioPageClient ('use client')
  │  timeline: { status: 'ready', data }                                  ── TASK-3
  │  macroChecked  microChecked: Set<string>   yMode                      ── micro* NEW
  │
  ├── Y-axis toggle  [Absolute € | Normalized %]     ← one toggle, above both charts
  │
  ├── "Portfolio value" ─ <MacroTimeline owners checked={macroChecked} …>   (unchanged API)
  │         └── <TimelinePanel tree=buildMacroTree(owners) …>
  │
  └── "ETF positions"  ─ <MicroTimeline owners checked={microChecked} onToggle={toggleMicro} mode={yMode} />
            │
            ├── buildMicroTree(owners) → Owner > Broker > ETF
            │
            └── <TimelinePanel tree …>
                      ├── <TimelineTreeSelector nodes checked onToggle colorOf />
                      └── buildLines(tree, checked, mode) → <PortfolioTimelineChart lines mode emptyMessage />
```

### One toggle above both charts (final placement)

TASK-4 shipped a minimal toggle above the macro block and left the final placement open. The mode is already a single `yMode` held in `PortfolioPageClient` and passed to both panels, so the decision is to keep **one** toggle, above both charts, and label it "Applies to both charts". A per-chart toggle was rejected: the RFC says "a shared Y-axis toggle", two toggles would need two state values or would silently drive each other, and normalized mode is only meaningful when comparing the same way in both views. Only a label and the surrounding block headings change.

### Why `TimelinePanel` instead of copying `MacroTimeline`

`MacroTimeline` is ~45 lines of logic that depend on nothing macro-specific except `buildMacroTree` and the two strings. Copying it would leave two copies of the colour-index and memoization logic. Extracting one component with a `tree` prop is the smaller diff than parameterizing `MacroTimeline` itself, and keeps both wrappers trivial.

### Bundle size is not protected by conditional mounting

The RFC states the chart code "is never mounted unless opened". That is true for execution, not for download: `PortfolioPageClient` imports `MacroTimeline` statically, so the Timeline code ships in the page's JS bundle even when the tab is never opened, and the micro chart adds to it. Lighthouse scores the bundle. `.lighthouserc.js` loads `/tabularium/portfolio` on the **Overview** tab only, so CI already measures this cost, but never the Timeline tab at runtime. The verification below therefore measures both; `next/dynamic` for the two timeline wrappers is the pre-agreed mitigation if the score drops.

---

## Tech Stack

No new packages required. SVG stays hand-rolled; `lucide-react` is already used by the tree.

---

## Implementation Details

### Modules / Files

| File | Action | Description |
| ---- | ------ | ----------- |
| `frontend/app/(tabularium)/tabularium/portfolio/utils/timelineSeries.ts` | Modify | Add `buildMicroTree` |
| `frontend/app/(tabularium)/tabularium/portfolio/components/TimelinePanel.tsx` | Create | Shared selector + chart body |
| `frontend/app/(tabularium)/tabularium/portfolio/components/MicroTimeline.tsx` | Create | Bottom chart wrapper |
| `frontend/app/(tabularium)/tabularium/portfolio/components/MacroTimeline.tsx` | Modify | Delegate to `TimelinePanel` |
| `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioTimelineChart.tsx` | Modify | Optional `emptyMessage` prop; 10-colour palette |
| `frontend/app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` | Modify | Micro state, seeding, mount, headings, toggle label |
| `frontend/app/(tabularium)/tabularium/portfolio/components/TimelineTreeSelector.tsx` | Modify | Skip the checkbox (and swatch) for nodes with `selectable === false`; otherwise unchanged |
| `frontend/README.md`, `CHANGELOG.md`, version files | Modify | Docs and release entry |

---

### Key Functions

```ts
export function buildMicroTree(owners: TimelineOwnerSeries[]): TimelineTreeNode[]
// Owner (depth 0) > Broker (depth 1) > ETF (depth 2) nodes straight from the payload; no synthetic root.
```

```ts
// TimelineTreeNode gains one optional field:
selectable?: boolean   // default true; false = grouping row with no checkbox
```

- Notes:
  - Owner and broker nodes are built with `selectable: false`: they only group and expand, so the micro chart plots ETF positions only and does not duplicate the macro chart. `buildLines` also skips nodes with `selectable === false`, so a stale checked key can never plot a grouping row.
  - ETF key is `nodeKey('owner', o, 'broker', b, 'etf', isin)`: `isin` is the unique identity in the payload (tickers can repeat across listings); `label` is `etf_ticker`, `fullLabel` is `owner › broker › ticker`, so legend and tooltip rows stay unambiguous when the same ETF appears at two brokers.
  - Keys do not collide with the macro keys because each chart owns a separate `Set`. Owner and broker nodes keep their `points` (unused for plotting) so the node shape stays uniform.
  - Depths start at 0 here (no "Portfolio total" root), so `TimelineTreeSelector`'s default expansion (`depth < 2`) opens owners and brokers and shows ETF leaves.
  - Owners with no ETF series are listed with no children; an ETF node with empty `points` is listed but plots nothing.

```ts
export function seedMicroSelection(owners: TimelineOwnerSeries[]): Set<string>
// Keys of every ETF leaf in the payload; used once as the default micro selection.
```

- Notes: Implements the TASK-4 hand-over ("All ETFs" default, confirmed). Returns an empty set when no ETF series exist, in which case nothing is seeded and the empty prompt shows. The palette is extended to 10 colours so a typical portfolio gets distinct colours; beyond 10 lines colours repeat and legend/tooltip labels disambiguate.

```tsx
export function TimelinePanel(props: {
  tree: TimelineTreeNode[]
  checked: ReadonlySet<string>
  onToggle: (key: string) => void
  mode: YMode
  selectorLabel: string
  chartLabel: string
  emptyMessage: string
}): JSX.Element
// Memoized lines + colour-index map; selector left, chart right (stacked below md).
```

```tsx
export function MicroTimeline(props: {
  owners: TimelineOwnerSeries[]
  checked: ReadonlySet<string>
  onToggle: (key: string) => void
  mode: YMode
}): JSX.Element
// Memoizes buildMicroTree(owners) and renders TimelinePanel with ETF-specific labels and empty prompt.
```

`PortfolioPageClient` additions (mirrors the macro state, same guards):

```ts
const [microChecked, setMicroChecked] = useState<ReadonlySet<string>>(new Set())
const hasSeededMicro = useRef(false)
// Seeded once on first 'ready' with owners.length > 0 via seedMicroSelection; toggleMicro sets the ref like toggleMacro.
```

- Notes: Stale keys after a refetch are ignored by `buildLines`, as for the macro chart. A user who unchecks everything is not re-seeded after an invalidation reload (the ref flag).

#### Performance gates

Measure first; implement a mitigation only when its trigger fires. Record the numbers in the PR description.

| Check | How | Trigger → mitigation |
| ----- | --- | -------------------- |
| First-load JS of `/tabularium/portfolio` | `next build` route table, before and after this task (and vs. `main`) | Lighthouse `< 90` or a clear increase → load `MacroTimeline`/`MicroTimeline` with `next/dynamic` (`ssr: false`), keeping the tab shell static |
| Timeline payload size | Network tab, `fetchPortfolioTimeline` response on seeded data | `> 2 MB` raw (backend README threshold) → raise as a follow-up (weekly points for old data or a `from` parameter); not solved in this task |
| Hover cost | Performance panel, `pointermove` on a chart with every ETF checked | Handler or re-render `> ~16 ms` → throttle `setHoverDate` with `requestAnimationFrame`; if paths are the cost, add `downsamplePoints` below |
| Lighthouse | `lhci autorun` against the standalone build (CI gate) plus one manual run with the Timeline tab opened in DevTools Lighthouse | `< 90` → apply the mitigations above in order and re-measure |

```ts
export function downsamplePoints<T extends { date: string }>(points: T[], maxPoints: number): T[]
// Keeps the first and last point and evenly strides the rest down to maxPoints; rendering only.
```

- Notes: **Contingent, not planned.** Applied to the SVG path only; the tooltip, crosshair and `valueByDate` keep using the full series so hovered values stay exact. Not added unless the hover or paint measurement fails.

---

### Data Models / Schemas

No backend or payload change. `TimelineEtfSeries` (`isin`, `etf_ticker`, `etf_name`, `points`) is already exported from `PortfolioPageClient.tsx` and consumed as is.

Layout of the Timeline tab after this task:

| Region | Content |
| ------ | ------- |
| Notices (TASK-3) | Loading, error with Retry, empty, skipped transactions |
| Toggle row | `Absolute €` / `Normalized %`, one control, captioned as applying to both charts |
| "Portfolio value" block | Macro tree + chart |
| "ETF positions" block | Micro tree + chart |

---

### Testing Strategy

No frontend unit-test runner exists; throwaway scripts cover the one new pure function, the rest is lint, types and a manual run.

**Static checks:**

```bash
cd frontend && npm run lint && npx tsc --noEmit
```

**Logic check of `buildMicroTree`** (throwaway, not committed):

```bash
cd frontend && npx tsx -e "import { buildMicroTree } from './app/(tabularium)/tabularium/portfolio/utils/timelineSeries'; const p=[{date:'2026-01-01',value:1,net_flow:1}]; const t=buildMicroTree([{owner:'A',points:p,brokers:[{broker_platform:'X|Y/Z',points:p,etfs:[{isin:'I1',etf_ticker:'EUNL',etf_name:'n',points:p}]},{broker_platform:'W',points:p,etfs:[{isin:'I1',etf_ticker:'EUNL',etf_name:'n',points:p}]}]}]); console.log(JSON.stringify(t.map(n=>[n.key,n.depth,n.children.map(b=>[b.key,b.children.map(e=>[e.key,e.fullLabel])])])))"
```

Verify: depths are `0/1/2`; the same ISIN under the two brokers yields two distinct keys; keys survive a broker name containing `|` and `/`; ETF `fullLabel` is `A › X|Y/Z › EUNL` and `A › W › EUNL`.

**Normalized ETF line check:** reuse the TASK-4 `normalizeSeries` script with an ETF-shaped series that contains a monthly 100 € contribution; the output must show only market growth, not the contribution steps.

**Regression check of the extraction:** after moving the body into `TimelinePanel`, the macro chart must be identical to before (default selection, hover, colours, mobile stacking). Compare against a screenshot taken before the change.

**Integration test** (manual, backend running with seeded data):

```bash
just run_backend   # or the project's equivalent
cd frontend && npm run dev
```

Verify at `/tabularium/portfolio`, Timeline tab:

- Two stacked blocks, each with its own selector; one toggle above both; the macro default (Portfolio total) is unchanged.
- Micro tree lists Owner > Broker > ETF with ETF leaves visible; owner and broker rows have a chevron but no checkbox; on first open every ETF leaf is checked and plotted.
- Unchecking one ETF removes only its line; the macro selection is unaffected, and vice versa. The macro tree still has checkboxes on every node.
- Absolute: an ETF line rises with each monthly purchase. Normalized: contribution steps disappear, every line starts at 0 % on its own first day.
- Toggling the mode changes both charts with no network request.
- Same ETF at two brokers: two lines with distinct legend labels (`owner › broker › ticker`).
- Tab away and back: both selections and the mode are kept, no refetch. Add a transaction: payload reloads, selections kept, vanished keys ignored.
- Empty micro selection shows the ETF-specific prompt; empty macro selection keeps its own.
- ~375 px: selectors stack above their charts, no horizontal page scroll. Dark mode legible.

**Edge cases:**

- Owner with no ETF series → listed, no children, no crash; no ETFs at all → micro empty prompt, nothing seeded.
- More checked ETFs than palette colours (10) → colours repeat; legend and tooltip labels still identify each line.
- Fully sold ETF (value `0` afterwards) → absolute line drops to 0, normalized index stays flat.
- ETF opened on the last price day → single-point dot, normalized `0 %`.
- Broker names with `|`, `/` or spaces → unique keys, selection unaffected.

---

### Open Questions / Risks

- [x] **Micro default selection ("All ETFs"):** TASK-4 deferred this default here. **Answer:** All ETF leaves checked on first open. **Resolution:** `seedMicroSelection` checks every ETF leaf once; `LINE_COLORS` grows from 6 to 10 so typical portfolios get distinct colours; beyond that, legend and tooltip labels disambiguate.
- [x] **Micro tree includes owner and broker nodes:** checkable owner/broker rows would duplicate macro lines. **Answer:** Leaves only. **Resolution:** new optional `selectable` flag on `TimelineTreeNode` (default true); `buildMicroTree` sets it to `false` for owners and brokers, `TimelineTreeSelector` renders no checkbox for them and `buildLines` ignores them. This narrows the RFC wording ("every node has its own checkbox") for the micro chart only; the macro tree is unchanged.
- [x] **Lighthouse does not exercise the Timeline tab:** CI scores the Overview tab only. **Resolution:** accepted. This task adds a manual Timeline-tab run and records the result in the PR; adding CI coverage (it needs seeded backend data and tab interaction) is a separate decision, not part of this initiative.
- [x] **Static import keeps Timeline code in the page bundle:** **Resolution:** handled by the "Performance gates" table: measure first-load JS before/after, and apply `next/dynamic` (`ssr: false`) to the two timeline wrappers only if Lighthouse drops below 90 or the increase is clear.
- [x] **Release files:** **Resolution:** patch bump, following the one-patch-per-task pattern in the frontend changelog (TASK-3 v0.6.2, TASK-4 v0.6.3), so this task is v0.6.4 in `frontend/README.md`, `CHANGELOG.md` and the version files touched by `94079c59`.
- [ ] **Hover and payload scale:** ~700 daily points x up to ~10 ETF lines may hurt interactivity, and the payload may pass the 2 MB threshold from TASK-2. Cannot be answered before the code runs: it is measured in the "Performance gates" table, with rAF throttling / `downsamplePoints` as the contingent fixes; UAT remains the judge of usability. **Target:** TASK-5 verification
