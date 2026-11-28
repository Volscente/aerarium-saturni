# Frontend

## Purpose

The Frontend is the Next.js 15 + Nextra 4 application for the Aerarium Saturni platform. It serves three pillars — Home, Tabularium, and Codex — from a single deployment: the Codex and Home are rendered through Nextra's MDX pipeline (`app/[[...slug]]`), while the Tabularium runs as a dedicated App Router route group (`app/(tabularium)/`) with no Nextra chrome.

## Key components

- **`next.config.mjs`** — Nextra wrapper with the remark-math → rehype-katex plugin chain and standalone output mode
- **`content/_meta.js`** — Root navigation config: two-pillar Nextra layout (Home, Codex); Tabularium is served by the App Router route group, not the Nextra page map
- **`content/index.mdx`** — Home page welcome composition (sidebar-free, ToC-free); centered layout with platform heading, tagline, and Lucide icon anchors styled with roman-* Tailwind tokens
- **`content/codex/`** — MDX content tree for the Codex pillar: `_meta.js` subtree nav + six section directories (fundamentals, instruments, portfolio, personal, infrastructure, library)
- **`app/layout.tsx`** — Root Next.js App Router layout; minimal shell (`<html>`, `<body>`, `ThemeProvider`, global CSS)
- **`app/[[...slug]]/layout.tsx`** — Nextra `<Layout>` wrapper scoped to Home and Codex catch-all routes; passes `navbar={<CustomNavbar><Search /></CustomNavbar>}` so the Pagefind search bar appears inside the custom nav (see [Search integration](#search-integration))
- **`app/(tabularium)/tabularium/layout.tsx`** — Tabularium layout shell: `CustomNavbar` + `AddTransactionButton` action bar + `TabulariumSubNav` + `CustomFooter`, no Nextra chrome, full-width content area
- **`app/(tabularium)/tabularium/components/TabulariumSubNav.tsx`** — `'use client'` persistent sub-navigation bar; three nav links (`/tabularium/portfolio`, `/tabularium/transactions`, `/tabularium/etf-registry`) with `usePathname()` prefix-match active state; `roman-*` token styling; no Nextra imports
- **`app/(tabularium)/tabularium/page.tsx`** — Tabularium landing page
- **`app/(tabularium)/tabularium/portfolio/page.tsx`** — Portfolio page Server Component; parallel-fetches `GET /portfolio/overview` (`portfolio-overview` cache tag) and `GET /portfolio/holdings/exposure` (`holdings-exposure` cache tag) via `Promise.all`; renders `<PortfolioPageClient>` with both datasets as props
- **`app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx`** — `'use client'` page container; owns `activeTab` state (`'overview' | 'holdings' | 'geography' | 'sectors' | 'timeline'`, default `'overview'`) and the lazily loaded `timeline` state driving a local tab bar; tab content is conditionally rendered (not CSS-hidden), so inactive tabs' components are never mounted. **Overview** tab: `<PortfolioOverviewTable>` then `<ConcentrationAlertBadge>`. **Holdings** tab: the `skipped_etfs` advisory line when non-empty, `<RiskAlertPanel>`, `<HoldingsBarChart>`, `<HoldingsTreemap>`, then `<HoldingsExposureTable>`. **Geography** tab: a `skipped_etfs` advisory line, `<GeographyBarChart>`, then `<GeographyExposureTable>`. **Sectors** tab: same shape via `<SectorBarChart>`/`<SectorExposureTable>`. **Timeline** tab (after a divider, with a `LineChart` icon): fetches once via `fetchPortfolioTimeline` on first open, shows loading/error+Retry/empty notices and a `skipped_transactions` advisory, and resets its cached data when the server refreshes the props after a write. Exports the `Timeline*` and `PortfolioTimelineResponse` interfaces (mirroring `schemas/portfolio.py`), `PortfolioRowResponse`, `PortfolioOverviewResponse`, `HoldingContribution`, `HoldingExposureResponse`, `RiskAlert`, `HoldingsExposureResponse`, `BucketEtfContribution`, `CountryExposureResponse`, `HoldingsGeographyResponse`, `SectorExposureResponse`, and `HoldingsSectorsResponse` TypeScript interfaces (all but the first two mirror `backend/src/backend/schemas/portfolio.py`)
- **`app/(tabularium)/tabularium/portfolio/timeline-actions.ts`** — `'use server'` `fetchPortfolioTimeline()`: GETs `/portfolio/timeline` tagged `portfolio-timeline` and returns the parsed response or `{ error }`. Every write path (`actions.ts`, `etf-actions.ts`, the holdings upload route) revalidates this tag
- **`app/(tabularium)/tabularium/portfolio/components/GeographyBarChart.tsx`** / **`SectorBarChart.tsx`** — `'use client'` horizontal bar charts, mirroring `HoldingsBarChart` exactly (top 15 by `total_weight_percentage`, plain HTML/CSS, no charting library) but keyed by `country_code`/`sector` instead of stock identity; `GeographyBarChart` labels each bar via `countryLabel()` (flag + full name, e.g. "🇨🇭 Switzerland") instead of the raw ISO code; a `null` bucket renders as `"Unknown"`; no concentration-alert coloring — every bar is `roman-gold`, since there is no `RiskAlert` equivalent at the country/sector level
- **`app/(tabularium)/tabularium/portfolio/components/GeographyExposureTable.tsx`** / **`SectorExposureTable.tsx`** — `'use client'` searchable/sortable/paginated tables, mirroring `HoldingsExposureTable`'s state shape, search→sort→paginate pipeline, **and** expand-panel table (ETF / Portfolio Share / Fund Weight / Contribution / As of) exactly; each row expands to a `contributions: BucketEtfContribution[]` breakdown — one row per contributing ETF, not per stock; an ETF holding multiple stocks within the same bucket is already collapsed into a single row server-side. `GeographyExposureTable` renders each row via `countryLabel()` and searches against both the raw `country_code` and its `countryDisplayName()` (so "ch" and "switz" both match Switzerland); sorting still operates on the raw `country_code` field
- **`app/(tabularium)/tabularium/portfolio/utils/countryDisplay.ts`** — `countryFlagEmoji(code)` converts an ISO alpha-2 code to its flag emoji via the Unicode Regional Indicator Symbol block (no lookup table); `countryDisplayName(code)` resolves the full country name via the browser's built-in `Intl.DisplayNames` (CLDR territory names), falling back to the raw code if unresolvable, or `"Unknown"` for `null`; `countryLabel(code)` combines both as `"<flag> <name>"`
- **`app/(tabularium)/tabularium/portfolio/components/PortfolioOverviewTable.tsx`** — `'use client'` interactive overview table; owns `selected` (`Set<string>`), `sortColumn`, and `sortDirection` state; derives `selectedRows`, `selectedTotal`, `sortedRows`, and `totals` footer via `useMemo`; renders 7 columns: checkbox, Owner, Broker (logo + `Building2` fallback), Invested, Value, Performance (abs + pct, colour-coded), Share; `<tfoot>` Total row uses weighted return for `performance_pct`
- **`app/(tabularium)/tabularium/portfolio/components/RiskAlertPanel.tsx`** — `'use client'` collapsible alert badge/banner; renders nothing when `alerts` is empty; defaults expanded when `alerts.length > 0`; collapsed state shows a one-line count summary (`summarizeAlerts()`), expanded state lists every `alert.message`; reuses the `▸`/`▾` header pattern and `roman-terracotta`/`TriangleAlert` styling already used by `ConcentrationAlertBadge`
- **`app/(tabularium)/tabularium/portfolio/utils/concentrationAlerts.ts`** — `concentratedStockKeys(alerts): Set<string>` — the single shared helper `ConcentrationAlertBadge`, `HoldingsBarChart`, and `HoldingsTreemap` all use to decide warning coloring; filters `alerts` to `rule === 'concentration_risk'` and returns the set of `stock_isin ?? stock_ticker ?? stock_name` keys
- **`app/(tabularium)/tabularium/portfolio/components/ConcentrationAlertBadge.tsx`** — `'use client'` always-visible badge; picks the `holdings` row with the maximum `total_weight_percentage` (reduced defensively, not assuming backend sort order); renders nothing when `holdings` is empty; applies `roman-terracotta` warning styling (plus a `TriangleAlert` icon) when the top holding's key is present in `concentratedStockKeys(alerts)` — the backend's `RiskAlert` list is the sole source of truth for the 10% limit, not a local comparison
- **`app/(tabularium)/tabularium/portfolio/components/HoldingsBarChart.tsx`** — `'use client'` horizontal bar chart; sorts and slices `holdings` to the top 15 by `total_weight_percentage`; x-axis scales to the nearest multiple of 5 above `THRESHOLD_MARKER_PCT` (never below 10, purely an axis-marker position, no longer a coloring comparison); renders a shared vertical marker at the 10% mark; bars whose key is in `concentratedStockKeys(alerts)` render in `roman-terracotta`, others in `roman-gold`
- **`app/(tabularium)/tabularium/portfolio/components/HoldingsTreemap.tsx`** — `'use client'` full-portfolio treemap; `buildTreemapLayout()` wraps `holdings` in a synthetic `d3-hierarchy` root (a `{ children }` object discriminated from `HoldingExposureResponse` via `'children' in d`), sums leaves by `total_weight_percentage`, and lays out non-overlapping rectangles via `treemap()`; measures its own container width with a `ResizeObserver` and renders a fluid `<svg viewBox>` (no fixed/mobile-specific breakpoint); `treemapCellFill(isConcentrationAlert: boolean)` fills `roman-terracotta` for cells in `concentratedStockKeys(alerts)`, else `roman-gold`; `canFitLabel()` suppresses the `<text>` label on rectangles too small to hold it, but every rectangle always carries a native `<title>` hover tooltip with name/ticker/percentage
- **`app/(tabularium)/tabularium/portfolio/components/HoldingsExposureTable.tsx`** — `'use client'` searchable/sortable stock-level table; `searchHoldings()` filters `holdings` by a case-insensitive substring match against `stock_name`/`stock_ticker`/`stock_isin` (single query box, not per-column filters like `EtfRegistryTable`, since those three fields are one identity dimension); `sortHoldings()` mirrors `PortfolioOverviewTable`'s nulls-last comparator over Ticker/ISIN/Name/Total Weight % columns (`EtfRegistryTable` has no header-click sorting to mirror); owns `expandedKeys: Set<string>` for independent multi-row expansion (mirrors `EtfRegistryTable`'s `Fragment`/chevron row structure, but with no lazy fetch — `contributions` is already in props, so multiple rows can stay open at once)
- **`app/(tabularium)/tabularium/portfolio/utils/brokerLogo.ts`** — `brokerLogoPath(platform: string): string | null` — normalises broker platform name to lowercase with no spaces/hyphens and returns the static asset path under `/brokers/`, or `null` for unknown platforms
- **`app/(tabularium)/tabularium/portfolio/utils/perfClass.ts`** — `perfClass(value: number | null): string` — returns `'text-green-600'` (positive), `'text-red-600'` (negative), or `'text-neutral-500'` (zero/null)
- **`app/(tabularium)/tabularium/etf-schema.ts`** — Shared Zod schemas (`EtfFormSchema`, `EtfFormValues`, `EtfPriceRefreshSchema`); no directive; `EtfFormSchema` includes the optional `price_symbol` (max 30 chars, the market-data symbol used for automatic price updates) and `EtfPriceRefreshSchema` requires at least one UUID in `etf_ids`; the bond JSONB distribution fields (`bond_maturities`/`bond_credit_scores`) are validated as JSON strings — `geographical_distribution`/`sector_distribution` are **not** fields on this schema at all, since they're derived from holdings uploads, not user-entered; importable by `etf-actions.ts` (server) and `EtfForm.tsx` (client)
- **`app/(tabularium)/tabularium/etf-actions.ts`** — `createEtf`, `updateEtf`, `deleteEtf`, `refreshEtfPrices`, `fetchPriceHistory` Server Actions; parse JSONB string fields to `Record<string, number>` before backend call; each write action calls `revalidateTag('etfs')`, `revalidateTag('portfolio-overview')`, `revalidateTag('holdings-exposure')`, `revalidateTag('holdings-geography')`, and `revalidateTag('holdings-sectors')` on success; return `{ success: true } | { error: string }` (write actions) `EtfPriceEntry[] | { error: string }` (`fetchPriceHistory`), or `{ results: EtfPriceRefreshResult[] } | { error: string }` (`refreshEtfPrices`); exports `EtfPriceEntry` and `EtfPriceRefreshResult` interfaces. `refreshEtfPrices` validates the selection with `EtfPriceRefreshSchema` (an empty selection is rejected, because the backend reads an empty `etf_ids` as "all ETFs"), POSTs to `${BACKEND_URL}/etfs/prices/refresh`, and revalidates the five ETF-derived tags on any HTTP 200, even when some ETFs failed. Prices are no longer entered manually: the `addPriceSnapshot`, `updatePriceSnapshot` and `deletePriceSnapshot` actions were removed
- **`app/(tabularium)/tabularium/etf-registry/page.tsx`** — ETF Registry route (`/tabularium/etf-registry`); Server Component (`force-dynamic`) fetching `GET /etfs` with the `etfs` cache tag; renders the "ETF Registry" header with `AddEtfButton`, then `RegistryPriceSection` (update control + Timeline Chart) and `EtfRegistryTable` (or "No ETFs registered yet." when empty)
- **`app/(tabularium)/tabularium/components/EtfRegistryTable.tsx`** — `'use client'` filterable table; owns ticker/asset-class/issuer filter state and `editingEtf` state; per-row Edit, Delete (with `window.confirm`) and `HoldingsUpload` actions. There is no per-row price history table and no manual price entry any more
- **`app/(tabularium)/tabularium/components/UpdatePricesButton.tsx`** — `'use client'` registry-level control: "Update prices · All ETFs" button plus a "Select ETFs" disclosure of checkboxes. The selection is stored as the set of *excluded* ids and derived as `etfs` minus that set, so "all" is the default, new ETFs are included automatically and deleted ones drop out; the button is disabled while pending or with nothing selected. Calls `refreshEtfPrices` in a transition, notifies the optional `onUpdated` callback, and renders an inline per-ETF summary ("Updated · N rows" / "Failed · <error>"), plus one hint line when any ETF failed (a missing or wrong price symbol is the usual cause)
- **`app/(tabularium)/tabularium/components/RegistryPriceSection.tsx`** — `'use client'` wrapper rendering `UpdatePricesButton` above `TimelineChart`; owns a `priceVersion` counter, incremented through `UpdatePricesButton`'s optional `onUpdated` callback after every completed update, so the chart can drop its client-side cache (the `etfs` prop does not change when prices are refreshed)
- **`app/(tabularium)/tabularium/components/TimelineChart.tsx`** — `'use client'` hand-rolled SVG line chart (no charting library). ETF toggle chips (default: first registry ETF), multi-series overlay with legend, pointer-driven crosshair + tooltip (date and value per ETF), and a mode toggle: *Rebased to 100* (default; the tooltip also shows the change since the start in %; lines are indexed to 100 on the latest first-date across the selected series, or on their own first day when the ranges do not overlap) *% change* (the same series as change since the start, e.g. +664%), or *Absolute* (raw EUR closes). Series are loaded through `fetchPriceHistory` and cached per ETF in component state; the cache is cleared when `priceVersion` changes. Only EUR rows with a positive price are plotted (the refresh path is EUR-only; legacy non-EUR manual rows are skipped, not converted). An ETF with no usable history is listed in a notice instead of plotted; a failed fetch is shown next to that ETF's chip
- **`app/(tabularium)/tabularium/components/chartGeometry.ts`** — shared, framework-free geometry for the hand-rolled SVG charts, extracted from `TimelineChart` with no behaviour change: layout constants (`CHART_HEIGHT_PX`, `MARGIN`, `TICK_COUNT`), `dayNumber` / `dayToDate`, `makeScales` (linear X over day numbers, Y padded by 5 %; optional `includeZero` to keep a 0 baseline visible), `nearestPointIndex` (hover crosshair snapping) and the `useElementWidth` ResizeObserver hook. Used by `TimelineChart` and `PortfolioTimelineChart`. Only pure helpers and the hook are shared, not a chart component: `TimelineChart` owns data fetching, ETF ids and three modes. Colour palettes stay per chart so the ETF registry and Portfolio colours are not coupled
- **`app/(tabularium)/tabularium/portfolio/components/PortfolioTimelineChart.tsx`** — `'use client'` multi-line SVG chart of holdings value (EUR, or flow-adjusted growth in %): ISO-date X axis, hover crosshair and tooltip (one row per line, `—` before a line starts), legend, empty prompt (overridable through `emptyMessage`). One path per line, no downsampling; 10-colour palette
- **`app/(tabularium)/tabularium/portfolio/components/TimelineTreeSelector.tsx`** — `'use client'` collapsible tree with an independent checkbox per node (checking a parent does not check its children; expand/collapse is separate from check). Depth-agnostic; a node with `selectable: false` is a grouping row with no checkbox (used by the micro tree's owners and brokers)
- **`app/(tabularium)/tabularium/portfolio/components/TimelinePanel.tsx`** — `'use client'` shared body of both timeline charts: tree selector on the left, `PortfolioTimelineChart` on the right (stacked on narrow screens); memoizes the lines and the colour index per node (position among selectable nodes, matching `buildLines`)
- **`app/(tabularium)/tabularium/portfolio/components/MacroTimeline.tsx`** — top chart of the Timeline tab: *Portfolio total > Owner > Broker* tree (`buildMacroTree`) rendered through `TimelinePanel`. Selection and Y-axis mode are owned by `PortfolioPageClient` (the tab body unmounts on tab switches); the default selection is the Portfolio total only
- **`app/(tabularium)/tabularium/portfolio/components/MicroTimeline.tsx`** — bottom chart of the Timeline tab: *Owner > Broker > ETF* tree (`buildMicroTree`) rendered through `TimelinePanel`. Only ETF leaves are checkable; each plots the value of that owner's position in the ETF at that broker. The default selection is every ETF leaf (`seedMicroSelection`). One Absolute € / Normalized % toggle above both charts drives both
- **`app/(tabularium)/tabularium/portfolio/utils/timelineSeries.ts`** — pure helpers: `nodeKey` / `TOTAL_KEY`, `sumSeries`, `buildMacroTree`, `buildMicroTree` (ETFs keyed by ISIN, so the same ETF at two brokers is two lines), `seedMicroSelection`, `normalizeSeries`, `buildLines`. The *Portfolio total* is summed client-side from the owner series (the payload has no cross-owner total); *Normalized %* chains daily returns `(value − net_flow) / previous value`, so purchases and sales are not counted as growth, and carries the index across a zero-value gap. A buy is valued at the day's close, so absolute lines can step slightly on buy days
- **`app/(tabularium)/tabularium/components/AddEtfButton.tsx`** — `'use client'` trigger button; owns `isDrawerOpen` state; mounted in `etf-registry/page.tsx`'s header
- **`app/(tabularium)/tabularium/components/EtfDrawer.tsx`** — `'use client'` fixed right-side slide-in panel (`fixed inset-y-0 right-0 z-50 w-[28rem]`); mirrors `TransactionDrawer`; title toggles "Add ETF" / "Edit ETF" based on `etf` prop
- **`app/(tabularium)/tabularium/components/EtfForm.tsx`** — `'use client'` create/edit form; single `formState` object state; field visibility matrix: bonds JSONB fields shown when `asset_class === 'Bonds'`, equity metric fields when `asset_class === 'Equities'`; has no fields at all for `geographical_distribution`/`sector_distribution` (backend-derived, read-only — see `EtfResponse`); `EtfResponse` interface exported from here and re-used by table/drawer (still carries both distribution fields, since `GET /etfs` still returns them)
- **`app/(tabularium)/tabularium/components/HoldingsUpload.tsx`** — `'use client'` file input (`accept=".csv,.xlsx"`, labeled "Upload Holdings"); POSTs to `/api/etfs/{id}/holdings/upload` (Next.js route handler proxy); shows "Inserted N rows" or structured error
- **`app/api/etfs/[id]/holdings/upload/route.ts`** — Next.js App Router POST route handler; proxies multipart CSV uploads from the browser to `${BACKEND_URL}/etfs/{id}/holdings/upload` (needed because `BACKEND_URL` is server-side only); on a successful (2xx) upload, calls `revalidateTag('holdings-exposure')`, `revalidateTag('holdings-geography')`, `revalidateTag('holdings-sectors')`, and `revalidateTag('portfolio-overview')` — `revalidateTag` is a general Next.js server API usable in Route Handlers, not only Server Actions
- **`app/(tabularium)/tabularium/transactions/page.tsx`** — Transaction Ledger: Next.js Server Component; calls `GET /transactions` with `{ next: { tags: ['transactions'] } }` cache tag; passes the result to `<TransactionTable>` as props; remains a Server Component so `revalidateTag` continues to work
- **`app/(tabularium)/tabularium/transaction-schema.ts`** — Shared Zod schema (`TransactionFormSchema`, `TransactionFormValues`) and `TransactionResponse` TypeScript interface; no `'use client'`/`'use server'` directive so it is importable by both `actions.ts` (server) and all client components
- **`app/(tabularium)/tabularium/actions.ts`** — `createTransaction`, `updateTransaction`, `deleteTransaction` Server Actions: each re-validates with Zod (create/update) or calls the backend directly (delete), then calls `revalidateTag('transactions')`, `revalidateTag('portfolio-overview')`, `revalidateTag('holdings-exposure')`, `revalidateTag('holdings-geography')`, and `revalidateTag('holdings-sectors')`; returns `{ success: true } | { error: string }`
- **`app/(tabularium)/tabularium/components/AddTransactionButton.tsx`** — `'use client'` trigger button; owns `isDrawerOpen` state; always mounted in the Tabularium layout so the button is visible on all three sub-routes; opens `TransactionDrawer` in create mode (no `transaction` prop)
- **`app/(tabularium)/tabularium/components/TransactionTable.tsx`** — `'use client'` transaction ledger table; owns `editingTransaction: TransactionResponse | null` state; renders 11 data columns + Actions column with Edit and Delete buttons per row; Edit sets `editingTransaction` and opens the embedded edit-mode drawer; Delete calls `deleteTransaction` after `window.confirm`; errors shown inline above the table
- **`app/(tabularium)/tabularium/components/TransactionDrawer.tsx`** — `'use client'` fixed right-side slide-in panel (`fixed inset-y-0 right-0 z-50 w-96`); Tailwind `translate-x-full` / `translate-x-0` transition; semi-transparent backdrop overlay; accepts optional `transaction?: TransactionResponse` prop; title toggles "Add Transaction" / "Edit Transaction"; passes `transaction` to `TransactionForm`
- **`app/(tabularium)/tabularium/components/TransactionForm.tsx`** — `'use client'` dynamic form; field visibility driven by `transactionType`; accepts optional `transaction?: TransactionResponse` prop; pre-populates all field state from the prop in edit mode; calls `updateTransaction` instead of `createTransaction` on submit when prop is present; submit button label toggles to "Update Transaction" in edit mode
- **`theme/components/Navbar.tsx`** — Framework-agnostic `CustomNavbar`; data-driven `NavLink[]` array; `usePathname()` active state with prefix matching; accepts optional `children?: ReactNode` rendered at the trailing end of the right-side flex container; reused in both layouts
- **`theme/components/Footer.tsx`** — `CustomFooter`; Scale icon + year auto-fill; reused in both layouts
- **`styles/globals.css`** — Global stylesheet: Tailwind directives, Roman CSS custom properties, `@layer base` overrides
- **`Dockerfile`** — Multi-stage Docker build: builder stage produces `.next/standalone`; runner stage is minimal
- **`docker-compose.yml`** — Service orchestration: `frontend` container + `nginx` with health-checked dependency
- **`nginx/subdomain.conf`** — Nginx server block for subdomain routing (primary topology)
- **`nginx/path-based.conf`** — Nginx server block for `/wiki` path-based routing (secondary topology)
- **`.lighthouserc.js`** — Lighthouse CI: starts Next.js server and asserts performance score ≥ 0.9 for `/`, `/tabularium`, `/tabularium/transactions`, `/tabularium/portfolio`, `/tabularium/etf-registry`, and `/codex/fundamentals`
- **`.env.local`** — Local dev environment variables (git-ignored); sets `BACKEND_URL=http://localhost:8000`

## Public interfaces

- `GET /` — Home page (sidebar-free welcome interface; Nextra `[[...slug]]` route)
- `GET /tabularium` — Tabularium landing page (App Router route group; no Nextra chrome)
- `GET /tabularium/portfolio` — Portfolio dashboard, tabbed: **Overview** (Portfolio Overview table from `GET /portfolio/overview`, Concentration Alert Badge), **Holdings** (Risk Alert Panel, Holdings Bar Chart, Holdings Treemap, Holdings Exposure Table — all from `GET /portfolio/holdings/exposure`), **Geography** (bar chart + expandable table from `GET /portfolio/holdings/geography`), **Sectors** (bar chart + expandable table from `GET /portfolio/holdings/sectors`), **Timeline** (lazy-loaded from `GET /portfolio/timeline` on first open)
- `POST /api/etfs/{id}/holdings/upload` — Internal Next.js route handler; proxies CSV multipart upload from the browser to the FastAPI backend
- `GET /tabularium/etf-registry` — ETF Registry: filterable ETF table (edit, delete, holdings upload), the "Update prices" control that fetches prices from the backend for all or selected ETFs (`POST /etfs/prices/refresh`), the price Timeline Chart (one or several ETFs; rebased, % change or absolute), and the Add ETF drawer; ETFs carry an optional `price_symbol` (e.g. `VWCE.DE`) used for retrieval
- `GET /tabularium/transactions` — Transaction Ledger; server-rendered chronological table of all recorded transactions fetched from `GET /transactions` on the FastAPI backend
- `GET /codex` — Codex section landing (financial theory wiki; Nextra route)
- `GET /codex/fundamentals/**` — Fundamentals articles (mechanics, money & inflation, mathematics)
- `GET /codex/instruments/**` — Instruments articles (equities, fixed income, commodities, crypto, pooled funds)
- `GET /codex/portfolio/**` — Portfolio articles (models, diversification, selection rules)
- `GET /codex/personal/**` — Personal finance articles (net worth, pensions, FIRE)
- `GET /codex/infrastructure/**` — Infrastructure articles (brokers, costs & fees, taxation)
- `GET /codex/library/**` — Library articles (education, media, reading list)
- `GET /_next/static/**` — Static assets (JS, CSS, images) served directly by Next.js standalone output

## External dependencies

- **d3-hierarchy** — Provides only the `treemap()` layout algorithm (no DOM rendering/animation) used by `HoldingsTreemap` to compute rectangle geometry; kept narrow to protect the ≥ 90 Lighthouse budget. `@types/d3-hierarchy` (dev) supplies its TypeScript types, since the package ships none of its own.
- **Nextra** — Documentation framework on Next.js; handles MDX compilation, sidebar/navbar generation, and Pagefind search integration; scoped to `[[...slug]]` routes only
- **remark-math / rehype-katex** — Unified pipeline plugins that parse and render LaTeX delimiters at build time; no client-side KaTeX JS bundle is shipped
- **KaTeX** — LaTeX renderer; only its CSS (`katex.min.css`) is loaded at runtime
- **next-themes** — Theme provider (`ThemeProvider`) in root layout; `useTheme()` consumed by `CustomNavbar` for dark/light toggle
- **Nginx** — Reverse proxy; terminates HTTP and routes traffic to the frontend container in both subdomain and path-based topologies
- **Docker** — Container runtime; multi-stage build keeps the production image to the compiled output only

## Constraints / invariants

- Lighthouse performance score must remain ≥ 90 at all times; enforced by `lhci autorun` in CI.
- Builds must complete within 3 minutes; enforced by `timeout-minutes: 3` on the CI build step.
- All LaTeX is pre-rendered at build time — no KaTeX JS bundle is shipped to the browser.
- No standard Nextra styling may be visible in the final site.
- Search uses Pagefind (Nextra 4 default); the index is built from compiled `.html` files by `next build` and served from `/_pagefind/pagefind.js`. Search is intentionally disabled in `next dev` — run `next build && next start` to test it locally.
- The `<Search />` component (from `nextra/components`) must be passed as `children` to `CustomNavbar` in the `[[...slug]]` layout's `navbar` prop. **Do not remove it or break this chain** — see [Search integration](#search-integration).
- `content/tabularium.mdx` must not be re-created; its absence is what allows the App Router route group to own `/tabularium` without Nextra shadowing it.
- The Tabularium has exactly **three sub-routes**: `/tabularium/portfolio`, `/tabularium/transactions` and `/tabularium/etf-registry`. Do not add a fourth sub-route (e.g. `/tabularium/holdings`, `/tabularium/performance`) without first consolidating or splitting an existing one. `portfolio` was intentionally kept as a single rich dashboard covering holdings, geography, sectors, and performance visualisations — the split is only worth making when both sides are data-backed.
- Any Server Action (or Route Handler) that writes or deletes transaction, ETF, price, or holdings data must call `revalidateTag('portfolio-overview')`, `revalidateTag('holdings-exposure')`, `revalidateTag('holdings-geography')`, and `revalidateTag('holdings-sectors')`, plus its own domain tag (`transactions` or `etfs`). This applies to every write action in `actions.ts` and `etf-actions.ts`, and to `app/api/etfs/[id]/holdings/upload/route.ts`. Missing this on any one of them silently breaks "real-time" concentration-dashboard updates for that mutation path — confirmed as a real, previously-existing gap when the Holdings Risk Alerts initiative was designed (see `.claude/14-holdings-risk-alerts/rfc.md`).

## Search integration

### How it works

Nextra 4 ships `<Search />` from `nextra/components`. This component drives Pagefind: on first keystroke it lazy-loads `/_pagefind/pagefind.js` (built during `next build`) and queries the static HTML index.

Nextra's own `<Layout>` expects to render search through its internal `ClientNavbar`, which reads `themeConfig.search` via `useThemeConfig()`. **Because this project passes a custom `navbar` prop, `ClientNavbar` is never mounted** — so `themeConfig.search` never reaches the header regardless of what the `search` prop is set to.

The fix: `<Search />` is injected directly into `CustomNavbar` via its `children` prop, so it appears in the right-side flex container of every Codex and Home page header.

```tsx
// frontend/app/[[...slug]]/layout.tsx
import { Search } from 'nextra/components'
import { CustomNavbar } from '../../theme/components/Navbar'

<Layout
  navbar={<CustomNavbar><Search /></CustomNavbar>}
  ...
>
```

### Invariants to preserve

| Rule | Why |
|------|-----|
| Always pass `<Search />` as `children` to `CustomNavbar` in `app/[[...slug]]/layout.tsx` | Nextra's `search` prop only reaches the header via `ClientNavbar`; once a custom `navbar` is used, that channel is bypassed |
| Never set `search={false}` or `search={null}` on `<Layout>` without a compensating render elsewhere | The sidebar also reads `themeConfig.search` to show search on mobile; suppressing it removes mobile search |
| `CustomNavbar` must remain free of Nextra-specific imports | It is reused in the Tabularium layout, which has no Nextra context |

### Symptom: search bar disappears

If search disappears from Codex pages, check in order:

1. **`app/[[...slug]]/layout.tsx` — `navbar` prop** — confirm it is `<CustomNavbar><Search /></CustomNavbar>`, not bare `<CustomNavbar />`.
2. **`theme/components/Navbar.tsx` — `children` rendering** — confirm `{children}` is rendered inside the right-side `<div className="flex items-center gap-6">` flex container.
3. **`nextra/components` export** — confirm `Search` is still exported: `grep "Search" node_modules/nextra/dist/client/components/index.js`. If it moves, update the import path; do **not** try to import it from `nextra-theme-docs` (it is not exported there).
4. **Pagefind index missing** — if the search widget renders but returns no results, the Pagefind index was not built. Run `next build`; the index is absent in `next dev` by design.

## Out of scope

- **Dashboard content** — Charts, data tables, and forms are future work; the Tabularium currently provides only the layout shell and route structure
- **Database integration and queries** — Data persistence is a dedicated future initiative
- **User authentication** — The platform is unauthenticated at this stage
- **Real-time market data** — Only static and calculated examples are supported

## Usage

```bash
# Development
cd frontend
npm install
npm run dev
# → http://localhost:3000

# Production (Docker Compose)
cd frontend
docker compose up --build -d
# → http://localhost (subdomain.conf active)

# Via justfile (from repo root)
just frontend-rebuild   # clean build + pagefind index
just frontend-dev       # rebuild then start server

# Switch to path-based routing
# 1. Uncomment basePath: '/wiki' in next.config.mjs
# 2. Mount nginx/path-based.conf in docker-compose.yml
# 3. Rebuild: docker compose up --build -d
# → http://localhost/wiki
```

---

### Changelog

#### 2026-11-26 (v0.6.4)

- Added the micro chart of the Portfolio Timeline tab: `portfolio/components/MicroTimeline.tsx` (Owner > Broker > ETF tree, ETF leaves checkable, all checked by default) and `buildMicroTree` / `seedMicroSelection` in `portfolio/utils/timelineSeries.ts`.
- Added `portfolio/components/TimelinePanel.tsx`, the selector + chart body now shared by `MacroTimeline` (behaviour unchanged) and `MicroTimeline`.
- `TimelineTreeSelector` / `buildLines` — optional `selectable: false` on a node: grouping row with no checkbox, never plotted, no colour index.
- `PortfolioTimelineChart` — `emptyMessage` prop; palette extended from 6 to 10 colours (the first 6 unchanged).
- `PortfolioPageClient` — `microChecked` state with one-time seeding, "Portfolio value" / "ETF positions" headings, and the single Y-axis toggle captioned "Applies to both charts" (final placement).

This is TASK-5 of the **Portfolio Timeline** initiative (see `.claude/17-portfolio-timeline/rfc.md`).

#### 2026-11-15 (v0.6.3)

- Added `components/chartGeometry.ts` — scales, day helpers, nearest-point search and `useElementWidth`, extracted from `TimelineChart` (which now imports them; behaviour unchanged).
- Added the macro chart of the Portfolio Timeline tab: `portfolio/components/{MacroTimeline,PortfolioTimelineChart,TimelineTreeSelector}.tsx` and `portfolio/utils/timelineSeries.ts`, plus a minimal Absolute € / Normalized % toggle. `PortfolioPageClient` now holds the selection and the mode.

This is TASK-4 of the **Portfolio Timeline** initiative (see `.claude/17-portfolio-timeline/rfc.md`).

#### 2026-11-12 (v0.6.2)

- Added a **Timeline** tab to `PortfolioPageClient.tsx` (divider + chart icon, lazy load, loading/error/empty/skipped notices, state reset on server refresh) and the mirrored `Timeline*` interfaces.
- Added `portfolio/timeline-actions.ts` with the `fetchPortfolioTimeline` Server Action (`portfolio-timeline` cache tag).
- `actions.ts`, `etf-actions.ts` and `app/api/etfs/[id]/holdings/upload/route.ts` — all write paths now also revalidate `portfolio-timeline`.

This is TASK-3 of the **Portfolio Timeline** initiative (see `.claude/17-portfolio-timeline/rfc.md`).

#### 2026-10-29 (v0.5.6)

- Added `app/(tabularium)/tabularium/components/TimelineChart.tsx` — SVG price Timeline Chart for one or several ETFs (rebased-to-100 default, % change and absolute modes, legend, hover tooltip, empty/error states); series come from the existing `fetchPriceHistory` Server Action.
- Added `app/(tabularium)/tabularium/components/RegistryPriceSection.tsx` — wraps `UpdatePricesButton` and `TimelineChart` and shares a `priceVersion` counter so a completed update reloads the chart.
- `app/(tabularium)/tabularium/components/UpdatePricesButton.tsx` — new optional `onUpdated` prop.
- `app/(tabularium)/tabularium/etf-registry/page.tsx` — mounts `RegistryPriceSection` instead of the bare `UpdatePricesButton`.
- `.lighthouserc.js` — added `/tabularium/etf-registry` to the audited URLs.

This is TASK-4 of the **ETF Price History** initiative (see `.claude/16-etf-price-history/rfc.md`).

#### 2026-10-29 (v0.5.5)

- `app/(tabularium)/tabularium/etf-actions.ts` — New `refreshEtfPrices` Server Action (+ `EtfPriceRefreshResult`) calling `POST /etfs/prices/refresh`; an empty selection is rejected before the call, and the five ETF-derived cache tags are revalidated on HTTP 200 (also when some ETFs failed). Removed `addPriceSnapshot`, `updatePriceSnapshot` and `deletePriceSnapshot`; `fetchPriceHistory` and `EtfPriceEntry` are kept.
- `app/(tabularium)/tabularium/etf-schema.ts` — `price_symbol` on `EtfFormSchema`; new `EtfPriceRefreshSchema`.
- Added `app/(tabularium)/tabularium/components/UpdatePricesButton.tsx` and mounted it in `etf-registry/page.tsx` between the header and the table.
- `app/(tabularium)/tabularium/components/EtfRegistryTable.tsx` — removed the expandable per-row price history table and the state/imports that only served it; rows are plain again.
- Deleted `PriceUpdateButton.tsx` and `PriceHistoryRow.tsx` (manual price entry/edit).
- `app/(tabularium)/tabularium/components/EtfForm.tsx` — optional **Price Symbol** field (`EtfResponse.price_symbol`); empty values are dropped before validation, so a stored symbol cannot be cleared from the form (enter the ticker instead).
- Documentation: corrected stale statements about the ETF Registry — it is its own route `/tabularium/etf-registry` with its own sub-nav tab (three sub-routes, not two); fixed the `TabulariumSubNav` and `AddEtfButton` docstrings.

This is TASK-3 of the **ETF Price History** initiative (see `.claude/16-etf-price-history/rfc.md`).

#### 2026-09-16 (v0.5.8)

- Added `app/(tabularium)/tabularium/portfolio/utils/countryDisplay.ts` — `countryFlagEmoji(code)`, `countryDisplayName(code)` (via `Intl.DisplayNames`, no maintained lookup table), and `countryLabel(code)` (flag + full name).
- `app/(tabularium)/tabularium/portfolio/components/GeographyBarChart.tsx` — Bar labels now show `countryLabel(country_code)` (e.g. "🇨🇭 Switzerland") instead of the raw ISO code; label column widened (`minmax(6rem,10rem)` → `minmax(8rem,14rem)`) to fit full names, with a `title` tooltip for anything still truncated.
- `app/(tabularium)/tabularium/portfolio/components/GeographyExposureTable.tsx` — Row display uses `countryLabel()`; search now matches against both the raw `country_code` and its full display name; search placeholder updated to "Search by country…"; row cell dropped `font-mono` (no longer showing a bare code).
- Driven by user feedback: raw ISO codes like "CH" weren't recognizable at a glance — full names with flags are immediate.

#### 2026-09-16 (v0.5.7)

- `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — Replaced `BucketStockContribution` with `BucketEtfContribution` (`etf_ticker`, `etf_name`, `etf_portfolio_weight_percentage`, `bucket_weight_in_etf_percentage`, `contribution_weight_percentage`, `snapshot_date`); `CountryExposureResponse`/`SectorExposureResponse`'s `holdings` field renamed to `contributions: BucketEtfContribution[]`, mirroring the renamed backend schema.
- `app/(tabularium)/tabularium/portfolio/components/GeographyExposureTable.tsx`, `SectorExposureTable.tsx` — The expand panel now renders the same per-ETF contributions table as `HoldingsExposureTable` (ETF / Portfolio Share / Fund Weight / Contribution / As of columns) instead of a flat list of individual stocks (ticker/ISIN/name/weight %). An ETF holding several stocks within the same country/sector shows as one combined row (already merged server-side), not one row per stock. Empty-state copy updated to "No contributing ETFs recorded."
- Driven by user feedback: the per-stock drill-down didn't match what was wanted — "when I open 'US', I ... want to see the single ETFs contributing to that region ... exactly the table showed in 'holdings'." This makes Geography/Sectors consistent with Holdings' own per-ETF breakdown.
- Verified end-to-end: expanding "US" under Geography now shows exactly 2 rows (VWCE, EUNL) instead of the ~15+ individual US stocks previously listed; same behavior confirmed for Sectors.

#### 2026-09-16 (v0.5.6)

- `app/(tabularium)/tabularium/components/HoldingsUpload.tsx` — File input's `accept` attribute widened from `.csv` to `.csv,.xlsx`, and the button label changed from "Holdings CSV" to "Upload Holdings" — the backend has accepted issuer XLSX uploads since the holdings-visualisation initiative, but the file picker's `accept` filter had never been updated to match, so most browsers wouldn't even show an `.xlsx` file in the dialog.

- `app/(tabularium)/tabularium/etf-schema.ts` — Removed `geographical_distribution`/`sector_distribution` from `EtfFormSchema`; both are now derived server-side from an ETF's own holdings uploads (see `backend/README.md`'s changelog), not user-entered.
- `app/(tabularium)/tabularium/components/EtfForm.tsx` — Removed the two "Geographical Distribution (JSON)"/"Sector Distribution (JSON)" textareas from the Add/Edit ETF modal, and both fields from `FormState`/`initialState`. `EtfResponse`'s `geographical_distribution`/`sector_distribution` fields are unchanged — the backend still returns them, they're just no longer editable here.
- `app/(tabularium)/tabularium/etf-actions.ts` — `createEtf` no longer destructures or sends `geographical_distribution`/`sector_distribution` in the request body (only `bond_maturities`/`bond_credit_scores` remain JSONB string fields to parse). `updateEtf`'s `jsonbKeys` Set no longer lists them either.
- Verified end-to-end in the browser: the Edit ETF modal for an ETF with real holdings-derived distribution data (from re-uploading `EUNL.xlsx`) shows no distribution fields at all, and saving other field changes leaves the holdings-derived `geographical_distribution`/`sector_distribution` untouched.

#### 2026-09-16 (v0.5.5)

- Added `app/(tabularium)/tabularium/portfolio/components/GeographyBarChart.tsx`, `GeographyExposureTable.tsx`, `SectorBarChart.tsx`, `SectorExposureTable.tsx` — fill the Geography/Sectors tabs with the same two-visualization pattern already shipped in the Holdings tab (top-15 bar chart + searchable/sortable/expandable table), bucketed by country/sector instead of by stock. Bar chart titles: "Top 15 Countries by Exposure" / "Top 15 Sectors by Exposure"; table titles: "Look-Through Exposure by Country" / "Look-Through Exposure by Sector". Expanding a table row lists the underlying contributing stocks (ticker/ISIN/name/weight %), not a per-ETF breakdown. A `null` `country_code`/`sector` renders as `"Unknown"`. No concentration-alert coloring on the bar charts (plain `roman-gold`), since there is no country/sector equivalent of `RiskAlert`.
- `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — Added `geographyData: HoldingsGeographyResponse`/`sectorsData: HoldingsSectorsResponse` props; replaced the two placeholder panels with the new bar chart + table pairs, each preceded by a `skipped_etfs` advisory line matching the Holdings tab's existing pattern. Added `BucketStockContribution`, `CountryExposureResponse`, `HoldingsGeographyResponse`, `SectorExposureResponse`, `HoldingsSectorsResponse` TypeScript interfaces, mirroring the new backend schemas field-for-field.
- `app/(tabularium)/tabularium/portfolio/page.tsx` — Added `fetchHoldingsGeography`/`fetchHoldingsSectors` (same try/catch/cache-tag pattern as the existing fetchers), hitting the new `GET /portfolio/holdings/geography`/`GET /portfolio/holdings/sectors` backend endpoints with cache tags `holdings-geography`/`holdings-sectors`; both added to the page's `Promise.all`.
- `app/(tabularium)/tabularium/actions.ts`, `app/(tabularium)/tabularium/etf-actions.ts`, `app/api/etfs/[id]/holdings/upload/route.ts` — every write path that already called `revalidateTag('holdings-exposure')` now also calls `revalidateTag('holdings-geography')` and `revalidateTag('holdings-sectors')`, so the new tabs don't go stale after a transaction, price change, or holdings upload (the exact gap the Holdings Risk Alerts initiative previously had to fix once for `holdings-exposure`).
- Backend: new `stock_sector` column on `EtfHolding` (migration `005`), normalised from each issuer's raw sector label into a canonical ~11-bucket GICS-like taxonomy at holdings-upload time, plus two new endpoints (`GET /portfolio/holdings/geography`, `GET /portfolio/holdings/sectors`) that bucket the existing per-stock look-through exposure by country/sector — see `backend/README.md`'s changelog for the full backend-side detail.
- Verified end-to-end in the browser (light and dark mode) against real re-uploaded `EUNL.xlsx`/`VWCE.xlsx`/`LYP6.xlsx` holdings: Geography shows 49 countries, Sectors shows all 11 canonical buckets with zero unmapped entries, row expansion lists the correct contributing stocks sorted DESC by weight.

This completes the **Portfolio UI Restructuring: Sub-Tab Architecture** initiative (initiative 15).

#### 2026-09-16 (v0.5.4)

- `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — Renamed the Portfolio dashboard's placeholder "Allocation" tab to **Geography**, and added a new placeholder **Sectors** tab alongside it; `PortfolioTab` is now `'overview' | 'holdings' | 'geography' | 'sectors'`. Both remain future-scope placeholders — no sector/geographic components exist yet.

#### 2026-09-16 (v0.5.3)

- `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — Restructured the single scrollable Portfolio dashboard into a tabbed interface: new `activeTab` client-side state (`useState<'overview' | 'holdings' | 'allocation'>`, no new sub-route — respects the "exactly two Tabularium sub-routes" constraint) drives a local tab bar; tab content is conditionally rendered so an inactive tab's components (notably the D3 treemap, bar chart, and expandable exposure table) are not mounted, reducing initial DOM footprint and protecting the ≥ 90 Lighthouse budget as this page grows. **Overview** tab: `<PortfolioOverviewTable>`, `<ConcentrationAlertBadge>`. **Holdings** tab: the `skipped_etfs` advisory line, `<RiskAlertPanel>` (relocated off the former top-of-page position), `<HoldingsBarChart>`, `<HoldingsTreemap>`, `<HoldingsExposureTable>`. **Allocation** tab: new placeholder panel for future sector/geographic breakdowns. `overviewData`/`exposureData` props, all exported TypeScript interfaces, and `page.tsx`'s data fetching/cache tags are unchanged.
- Implements the **Portfolio UI Restructuring: Sub-Tab Architecture** initiative (initiative 15).
- `app/(tabularium)/tabularium/portfolio/components/PortfolioOverviewTable.tsx` — Fixed the `<tfoot>` Total row's text color: it used bare `text-roman-parchment` (a near-white cream, meant as a dark-mode text color) with no light-mode-safe base, making the Total row's Invested/Value figures unreadable against the light-mode card background. Now `text-roman-obsidian dark:text-roman-parchment`, matching the pairing already used everywhere else in the codebase (e.g. `theme/components/Sidebar.tsx`).

#### 2026-09-01 (v0.5.2)

- Added `app/(tabularium)/tabularium/portfolio/components/RiskAlertPanel.tsx` — new collapsible alert badge/banner mounted above `ConcentrationAlertBadge`; renders nothing when `alerts` is empty, defaults expanded otherwise, reusing the `▸`/`▾` header pattern and `roman-terracotta` styling already established on this page.
- Added `app/(tabularium)/tabularium/portfolio/utils/concentrationAlerts.ts` — new `concentratedStockKeys(alerts)` shared helper.
- `app/(tabularium)/tabularium/portfolio/components/ConcentrationAlertBadge.tsx`, `HoldingsBarChart.tsx`, `HoldingsTreemap.tsx` — each now accepts a new `alerts` prop and derives its warning coloring from `concentratedStockKeys(alerts)` instead of an independently hardcoded `total_weight_percentage > 10` comparison; `HoldingsBarChart`'s renamed `THRESHOLD_MARKER_PCT` constant now only positions the axis reference line, no longer drives any coloring decision. The `> 10` comparison itself now lives in exactly one place: the backend's `RiskAlert` derivation (TASK-2).
- `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — new `RiskAlert` TypeScript interface and `alerts` field on `HoldingsExposureResponse`; mounts `<RiskAlertPanel>` and passes `alerts` to the three components above.
- `app/(tabularium)/tabularium/portfolio/page.tsx` — both `fetchHoldingsExposure` fallback branches (non-2xx response, fetch failure) now also return `alerts: []`, since `HoldingsExposureResponse` requires the field.

This is TASK-3 of the **Holdings Risk Alerts** initiative (see `.claude/14-holdings-risk-alerts/rfc.md`), completing it.

#### 2026-09-01 (v0.5.0)

- `app/(tabularium)/tabularium/actions.ts` — `createTransaction`, `updateTransaction`, `deleteTransaction` now also call `revalidateTag('holdings-exposure')`.
- `app/(tabularium)/tabularium/etf-actions.ts` — `createEtf`, `updateEtf`, `deleteEtf`, `addPriceSnapshot`, `updatePriceSnapshot`, `deletePriceSnapshot` now also call `revalidateTag('holdings-exposure')`.
- `app/api/etfs/[id]/holdings/upload/route.ts` — now calls `revalidateTag('holdings-exposure')` and `revalidateTag('portfolio-overview')` after a successful upload; previously called neither.
- Fixes a previously-existing gap (present since the `holdings-exposure` cache tag was introduced): none of the three mutation paths that can change look-through exposure ever invalidated it, so the Concentration Dashboard could silently show stale numbers after a transaction, price change, or holdings upload until Next.js's default cache expired on its own. Discovered and fixed as TASK-1 of the Holdings Risk Alerts initiative (see `.claude/14-holdings-risk-alerts/rfc.md`) — a prerequisite for that initiative's "real-time re-evaluation" objective, but a correctness fix independent of the alert rules themselves.

#### 2026-08-29 (v0.4.7)

- Added `app/(tabularium)/tabularium/portfolio/components/HoldingsExposureTable.tsx` — searchable/sortable stock-level table completing the concentration dashboard: a single search box matches `stock_name`/`stock_ticker`/`stock_isin`; clicking Ticker/ISIN/Name/Total Weight % column headers sorts (nulls last), mirroring `PortfolioOverviewTable`'s pattern rather than `EtfRegistryTable`'s (which has no header-click sorting); clicking a row expands its `contributions` breakdown (source ETF, contribution weight, snapshot date) using `EtfRegistryTable`'s `Fragment`/chevron structure, but independently per row (`expandedKeys: Set<string>`) since contributions are already in props and there is no per-row fetch to bound, unlike `EtfRegistryTable`'s single-expand price history.
- `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — mounts `<HoldingsExposureTable holdings={exposureData.holdings} />` below `HoldingsTreemap` and above `PortfolioOverviewTable`, completing Milestone 2 (Concentration Dashboard UI).

#### 2026-08-29 (v0.4.6)

- Added `app/(tabularium)/tabularium/portfolio/components/HoldingsTreemap.tsx` — full-portfolio treemap, area-scaled by `total_weight_percentage`, using `d3-hierarchy`'s `treemap()` layout algorithm only (no rendering/animation runtime); measures its own container width via `ResizeObserver` and renders a fluid `<svg viewBox>`, so it reflows at any viewport with no fixed/mobile-specific breakpoint; cells strictly above 10% render `roman-terracotta`, others `roman-gold` (same rule as `HoldingsBarChart`); a `<title>` on every rectangle provides a native hover tooltip (name, ticker/ISIN, exact percentage) since click-to-drill-in duplicates the Detailed Table's future scope; small rectangles suppress only their `<text>` label (`canFitLabel()`), never their true proportional area.
- `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — mounts `<HoldingsTreemap holdings={exposureData.holdings} />` below `HoldingsBarChart` and above `PortfolioOverviewTable`.
- `frontend/package.json` — added `d3-hierarchy` (runtime) and `@types/d3-hierarchy` (dev), since the package ships no bundled types.

#### 2026-08-28 (v0.4.5)

- `app/(tabularium)/tabularium/portfolio/page.tsx` — Added parallel `fetchHoldingsExposure()` fetching `GET /portfolio/holdings/exposure` with the `holdings-exposure` cache tag; both fetches now run via `Promise.all` alongside the existing `fetchPortfolioOverview()`; result passed to `PortfolioPageClient` as a new `exposureData` prop.
- `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — Added `exposureData: HoldingsExposureResponse` prop; exported `HoldingContribution`, `HoldingExposureResponse`, `HoldingsExposureResponse` TypeScript interfaces mirroring the backend Pydantic schemas; renders a `skipped_etfs` advisory line, then `ConcentrationAlertBadge` and `HoldingsBarChart`, above the existing `PortfolioOverviewTable`.
- Added `app/(tabularium)/tabularium/portfolio/components/ConcentrationAlertBadge.tsx` — always-visible badge for the largest single-stock look-through exposure; warning styling (`roman-terracotta` + `TriangleAlert` icon) when strictly above 10%.
- Added `app/(tabularium)/tabularium/portfolio/components/HoldingsBarChart.tsx` — horizontal bar chart of the top 15 holdings by look-through exposure, plain HTML/CSS (no charting library), with a shared 10% threshold marker.

#### 2026-07-08 (v0.3.7)

- Added `app/(tabularium)/tabularium/components/TransactionTable.tsx` — new `'use client'` component; renders 11-column ledger table with per-row Edit/Delete action buttons; owns `editingTransaction` state that drives an embedded `TransactionDrawer` in edit mode; delete errors surfaced inline
- Added `updateTransaction` and `deleteTransaction` Server Actions to `actions.ts`; both call `revalidateTag('transactions')` and `revalidateTag('portfolio-overview')`
- Extended `TransactionDrawer` with optional `transaction?: TransactionResponse` prop; title toggles "Add Transaction" / "Edit Transaction"
- Extended `TransactionForm` with optional `transaction?: TransactionResponse` prop; pre-populates form state in edit mode; calls `updateTransaction` instead of `createTransaction` on submit
- Exported `TransactionResponse` interface from `transaction-schema.ts` (moved from `transactions/page.tsx`) so it can be shared across all transaction components
- Refactored `transactions/page.tsx` to delegate table rendering to `<TransactionTable>`; remains a Server Component

#### 2026-07-05 (v0.3.5)

- Replaced `app/(tabularium)/tabularium/portfolio/components/PortfolioOverviewTable.tsx` placeholder with full interactive implementation: checkbox per-row selection, master toggle with indeterminate state, bidirectional column sorting (nulls last), dynamic Total footer with weighted `performance_pct`, Share column recalculating on every selection change, performance colour indicators, broker logos with `Building2` fallback
- Added `app/(tabularium)/tabularium/portfolio/utils/brokerLogo.ts` — `brokerLogoPath` lookup helper
- Added `app/(tabularium)/tabularium/portfolio/utils/perfClass.ts` — `perfClass` Tailwind colour utility

#### 2026-07-05 (v0.3.4)

- Refactored `app/(tabularium)/tabularium/portfolio/page.tsx` into a tab shell: parallel-fetches `GET /portfolio/overview` and `GET /etfs`; renders `<PortfolioPageClient>`
- Added `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — `'use client'` tab container with `activeTab` state; "Portfolio" tab (default) and "ETF Registry" tab (relocated `AddEtfButton` + `EtfRegistryTable`)
- Added `app/(tabularium)/tabularium/portfolio/components/PortfolioOverviewTable.tsx` — typed placeholder accepting `rows: PortfolioRowResponse[]`; full implementation in TASK-3
- Modified `app/(tabularium)/tabularium/actions.ts` — `createTransaction` now also calls `revalidateTag('portfolio-overview')`
- Modified `app/(tabularium)/tabularium/etf-actions.ts` — `createEtf`, `updateEtf`, `deleteEtf`, `addPriceSnapshot` each now also call `revalidateTag('portfolio-overview')`

#### 2026-06-19 (v0.3.2)

- Promoted `app/(tabularium)/tabularium/portfolio/page.tsx` from `return null` placeholder to a live Next.js Server Component fetching `GET /etfs` with the `etfs` cache tag
- Added `app/(tabularium)/tabularium/etf-schema.ts` — Zod `EtfFormSchema` with JSON-parseability refine on JSONB distribution fields
- Added `app/(tabularium)/tabularium/etf-actions.ts` — `createEtf`, `updateEtf`, `deleteEtf`, `addPriceSnapshot` Server Actions; all call `revalidateTag('etfs')`
- Added `app/(tabularium)/tabularium/components/EtfRegistryTable.tsx` — filterable client table with per-row edit/delete/price/holdings actions
- Added `app/(tabularium)/tabularium/components/AddEtfButton.tsx` — create-mode ETF drawer trigger; mounted in `portfolio/page.tsx` (not the layout)
- Added `app/(tabularium)/tabularium/components/EtfDrawer.tsx` — right-side slide-in panel; mirrors `TransactionDrawer`; supports create and edit modes
- Added `app/(tabularium)/tabularium/components/EtfForm.tsx` — create/edit form with asset-class-conditional field visibility and single `formState` object state; exports `EtfResponse` interface
- Added `app/(tabularium)/tabularium/components/PriceUpdateButton.tsx` — per-row inline price snapshot form calling `addPriceSnapshot`
- Added `app/(tabularium)/tabularium/components/HoldingsUpload.tsx` — CSV file input POSTing to `/api/etfs/{id}/holdings/upload` route handler proxy
- Added `app/api/etfs/[id]/holdings/upload/route.ts` — Next.js App Router POST route handler proxying multipart CSV uploads to the backend
- Modified `frontend/.lighthouserc.js` — added `/tabularium/portfolio` to the Lighthouse CI URL audit list

#### 2026-06-11 (v0.2.3)

- Added `app/(tabularium)/tabularium/components/TabulariumSubNav.tsx` — `'use client'` sub-navigation bar with two active-state links (`/tabularium/portfolio`, `/tabularium/transactions`); `usePathname()` prefix-match; `roman-*` Tailwind tokens; no Nextra imports
- Modified `app/(tabularium)/tabularium/layout.tsx` — `TabulariumSubNav` inserted between the `AddTransactionButton` bar and `<main>`

#### 2026-06-11 (v0.2.2)

- Added `app/(tabularium)/tabularium/transaction-schema.ts` — shared Zod `TransactionFormSchema` (owner, broker_platform, transaction_type, asset_class, currency, transaction_date, optional ticker/ISIN/quantity/price/ratio, fees default 0); `zod ^4.4.3` added as dependency
- Added `app/(tabularium)/tabularium/actions.ts` — `createTransaction` Server Action; Zod re-validation; `POST /transactions`; `revalidateTag('transactions')`; returns `{ success: true } | { error: string }`
- Added `app/(tabularium)/tabularium/components/AddTransactionButton.tsx` — `'use client'` trigger button (Lucide `Plus`, roman-* tokens); owns `isDrawerOpen` state; always mounted in the Tabularium layout
- Added `app/(tabularium)/tabularium/components/TransactionDrawer.tsx` — `'use client'` fixed right-side slide-in panel with Tailwind translate transition and backdrop overlay
- Added `app/(tabularium)/tabularium/components/TransactionForm.tsx` — `'use client'` dynamic form with field visibility matrix (Buy/Sell: quantity+price+fees; Dividend: price as "Amount per share"; Split: ratio); Zod client-side validation; inline field errors
- Modified `app/(tabularium)/tabularium/layout.tsx` — mounted `AddTransactionButton` in a right-aligned bar between `CustomNavbar` and `<main>`

#### 2026-06-11 (v0.2.1)

- Converted `app/(tabularium)/tabularium/transactions/page.tsx` from a `return null` placeholder into a Next.js Server Component: calls `GET /transactions` with `{ next: { tags: ['transactions'] } }` cache tag; renders an 11-column chronological ledger table or an empty-state message; null `ticker`/`isin`/`price` cells render as `—`
- Added `.env.local` (git-ignored) with `BACKEND_URL=http://localhost:8000` for local development
- Added `BACKEND_URL: http://backend:8000` to the `frontend` service environment in root `docker-compose.yml`
- Added `/tabularium/transactions` to the Lighthouse CI URL list in `.lighthouserc.js`; performance score ≥ 0.9 now gated on the new route
- Added `.env.local` to root `.gitignore`

#### 2026-06-05

- Restored Pagefind search bar in Codex routes: `CustomNavbar` now accepts optional `children?: ReactNode`; `app/[[...slug]]/layout.tsx` passes `<Search />` as children via `navbar={<CustomNavbar><Search /></CustomNavbar>}`
- Corrected outdated FlexSearch references to Pagefind throughout docs (Nextra 4 changed search engines)
- Added Search integration section documenting the invariant and a step-by-step recovery guide

#### 2026-06-01

- Renamed workspace directory from `the-codex/` to `frontend/`
- Migrated Tabularium from Nextra MDX page to dedicated App Router route group (`app/(tabularium)/tabularium/`)
- Stripped `app/layout.tsx` to minimal shell; moved Nextra `<Layout>` to `app/[[...slug]]/layout.tsx`
- Created Tabularium layout shell (`app/(tabularium)/tabularium/layout.tsx`) with `CustomNavbar` + `CustomFooter`, no Nextra chrome
- Created Tabularium landing page and empty placeholders at `/tabularium/portfolio` and `/tabularium/transactions`
- Refactored `CustomNavbar` to framework-agnostic `'use client'` component: data-driven `NavLink[]` array, `usePathname()` prefix-matching active state, Providentia placeholder commented out
- Deleted `content/tabularium.mdx`; removed `tabularium` entry from `content/_meta.js`

#### 2026-05-26

- Implemented Home page welcome composition in `content/index.mdx`: centered layout with `BookOpen` Lucide icon, platform heading, tagline, and pillar icon anchors using Tailwind `roman-*` tokens
- Added `Home page visual regression` Playwright `test.describe` block to `tests/mobile-screenshot.spec.ts`; captures `home-mobile.png` fullPage snapshot at 375 px

#### 2026-05-25

- Migrated content tree from flat `content/` to three-pillar layout: Home (`/`), Tabularium (`/tabularium`), Codex (`/codex/**`)
- Moved all six wiki section directories (fundamentals, instruments, portfolio, personal, infrastructure, library) under `content/codex/`
- Created `content/codex/_meta.js` for Codex subtree navigation
- Replaced root `content/_meta.js` with three-pillar nav; Home and Tabularium entries carry `theme: { sidebar: false, toc: false }`
- Updated `content/index.mdx` to Home stub; `content/tabularium.mdx` created as Tabularium stub
- Updated `.lighthouserc.js` to URL-based LHCI targeting `/`, `/tabularium`, and `/codex/fundamentals`
- Updated Playwright test URL from `/finance/black-scholes` to `/codex/fundamentals/mathematics`

#### 2026-05-14

- Light/dark mode toggle added to the Navbar (Sun/Moon icon); preference persisted in `localStorage` under `the-codex-theme`; default is dark
- Fixed search locale mismatch: component now uses `en-US` to match Nextra's `DEFAULT_LOCALE`, resolving the silent 404 on the search index file
- Search now requires a minimum of 2 characters before querying; full substring matching confirmed via `tokenize: 'full'`

#### 2026-05-12

- Initial scaffold: Nextra project with remark-math/rehype-katex plugin chain
- Black-Scholes sample article demonstrating inline and block LaTeX rendering
- Multi-stage Dockerfile and Docker Compose with Nginx (subdomain and path-based configs)
- CI workflow with 3-minute build guard and Lighthouse CI (performance ≥ 90)
