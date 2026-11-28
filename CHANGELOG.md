# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.6.4] - 2026-11-26

### Added

- **Frontend**: Micro chart on the Portfolio **Timeline** tab: an *Owner > Broker > ETF* tree beside a second line chart, plotting the value of each checked ETF position (absolute, or flow-adjusted growth in % when Normalized). Only ETF leaves are checkable and all are checked by default; the same ETF at two brokers is two lines.
- **Frontend**: `TimelinePanel` component, the selector + chart body shared by the macro and micro charts.
- **Frontend**: `buildMicroTree` and `seedMicroSelection` helpers in `timelineSeries.ts`.

### Changed

- **Frontend**: The Absolute € / Normalized % toggle is now final: one toggle above both charts, captioned "Applies to both charts", with "Portfolio value" and "ETF positions" headings.
- **Frontend**: `TimelineTreeSelector` and `buildLines` support grouping rows without a checkbox (`selectable: false`); `PortfolioTimelineChart` takes an `emptyMessage` and its palette grows from 6 to 10 colours.
- **Frontend**: `MacroTimeline` delegates to `TimelinePanel`; behaviour unchanged.

### Notes

- This is TASK-5 of the **Portfolio Timeline** initiative (see `.claude/17-portfolio-timeline/rfc.md`). The performance checks (bundle size, payload size, hover cost, Lighthouse) are not yet run; see the PR.

## [0.6.3] - 2026-11-15

### Added

- **Frontend**: Macro chart on the Portfolio **Timeline** tab: a collapsible *Portfolio total > Owner > Broker* tree with an independent checkbox per node, next to a hand-rolled SVG line chart (ISO-date daily axis, hover crosshair and tooltip, legend). By default only the Portfolio total is checked, showing the whole portfolio as one line.
- **Frontend**: Minimal Absolute € / Normalized % toggle. Normalized mode chains daily returns adjusted for `net_flow`, client-side, without refetching. Its final placement is decided in TASK-5.
- **Frontend**: `sumSeries` computes the Portfolio total in the browser from the owner series; no backend change.
- **Frontend**: New `chartGeometry.ts` shared module (scales, day helpers, nearest-point search, `useElementWidth`).

### Changed

- **Frontend**: `TimelineChart` imports its geometry helpers from `chartGeometry.ts` instead of defining them. Behaviour is unchanged, apart from a guard so a flat series at exactly 0 no longer produces `NaN` scales.
- **Frontend**: `PortfolioPageClient` holds the macro selection and the Y-axis mode and replaces the TASK-3 placeholder with the macro chart.

### Notes

- This is TASK-4 of the **Portfolio Timeline** initiative (see `.claude/17-portfolio-timeline/rfc.md`). It supersedes the RFC decision to duplicate the chart geometry instead of touching `TimelineChart`. The micro chart, final toggle placement, downsampling and the Lighthouse run are TASK-5.

## [0.6.2] - 2026-11-12

### Added

- **Frontend**: New **Timeline** tab on `/tabularium/portfolio`, separated from the four snapshot tabs by a divider and a chart icon. It is mounted only when opened and loads the timeline on first open; the result is kept in `PortfolioPageClient` state, so switching tabs does not refetch. The body is a shell with loading, error (with Retry), empty and skipped-transactions notices; the charts arrive in TASK-4/5.
- **Frontend**: New `fetchPortfolioTimeline` Server Action (`portfolio/timeline-actions.ts`) calling `GET /portfolio/timeline` with the `portfolio-timeline` cache tag; it returns `{ error }` on failure instead of an empty payload.
- **Frontend**: `PortfolioTimelineResponse`, `TimelineOwnerSeries`, `TimelineBrokerSeries`, `TimelineEtfSeries` and `TimelinePoint` TypeScript interfaces mirroring the backend schemas.

### Changed

- **Frontend**: `createTransaction`, `updateTransaction`, `deleteTransaction`, `createEtf`, `updateEtf`, `deleteEtf`, `refreshEtfPrices` and the holdings upload route handler now also call `revalidateTag('portfolio-timeline')`.
- **Frontend**: `PortfolioPageClient` drops its cached timeline when the server refreshes its props after a write, and refetches if the Timeline tab is open.

### Notes

- This is TASK-3 of the **Portfolio Timeline** initiative (see `.claude/17-portfolio-timeline/rfc.md`). The holdings upload is a Route Handler and does not refresh the client route; holdings do not feed the timeline, so the tag there only follows the "every write path" rule.

## [0.6.1] - 2026-11-12

### Added

- **Backend**: New `GET /portfolio/timeline` endpoint returning daily holdings `value` and `net_flow` per owner, `(owner, broker)` and `(owner, broker, ETF)` as an Owner > Broker > ETF tree, plus `skipped_transactions`. Data is read with three plain selects (transactions, ETFs, EUR daily prices keyed by the UTC date of each timestamp) and fed to `build_timeline`.
- **Backend**: `PortfolioTimelineResponse`, `TimelineOwnerResponse`, `TimelineBrokerResponse`, `TimelineEtfResponse` and `TimelinePointResponse` Pydantic schemas.
- **Tests**: Route tests for the timeline endpoint covering the empty case, multi-owner/broker shape, skipped count and single-buy values.

### Changed

- **Docs**: Backend README documents the endpoint, its response shape and the payload-size note.

### Notes

- This is TASK-2 of the **Portfolio Timeline** initiative (see `.claude/17-portfolio-timeline/rfc.md`). The route tests mock the session, so the SQL itself is verified manually with `curl` after re-seeding the corrected seed data.

## [0.6.0] - 2026-11-10

### Added

- **Backend**: New `timeline.py` module with `build_timeline`, a database-free replay engine that turns transactions and daily ETF prices into daily holdings `value` and `net_flow` series per owner, `(owner, broker)` and `(owner, broker, ETF)`, plus a count of skipped transactions. Values are carried forward over weekends, holidays and gaps; non-EUR, price-less, quantity-less, ISIN-less, unknown-ISIN and oversell transactions are skipped and counted; dividends and splits are ignored.
- **Tests**: `tests/test_timeline.py` with 14 unit tests covering the replay, aggregation levels, series start, skipped count and edge cases.

### Changed

- **Backend**: Seed data `data/transactions/transactions.json` now uses the stored close on each trade date as the buy/sell price, so paid amounts match market value on the buy day.
- **Docs**: Backend README documents the timeline engine and its invariants.

### Removed

- **Backend**: The made-up `LYP6` stock-split row in the seed transactions (no held ETF has split).

### Notes

- This is TASK-1 of the **Portfolio Timeline** initiative (see `.claude/17-portfolio-timeline/rfc.md`). The engine is not yet exposed through an endpoint (TASK-2). Re-seed the database to pick up the new seed prices.

## [0.5.6] - 2026-10-29

### Added

- **Frontend**: New `TimelineChart` component (`frontend/app/(tabularium)/tabularium/components/TimelineChart.tsx`) on the ETF Registry page — a hand-rolled SVG line chart of ETF price history with ETF selection (first ETF by default), multi-ETF overlay, legend, hover tooltip, a rebased-to-100 default view with an absolute-price toggle, and empty/error states. Only EUR rows are plotted.
- **Frontend**: New `RegistryPriceSection` component that groups the "Update prices" control and the chart and reloads the chart's cached series after each completed update.
- **Infrastructure**: `/tabularium/etf-registry` added to the Lighthouse CI URL list.

### Changed

- **Frontend**: `UpdatePricesButton` accepts an optional `onUpdated` callback; the ETF Registry page mounts `RegistryPriceSection` instead of the bare button.
- **Docs**: Frontend README, root README and `CLAUDE.md` describe the Timeline Chart and the extended Lighthouse list.

### Fixed

- **Frontend**: The Timeline Chart gains a "% change" mode (change since the start, e.g. +664%), and the rebased tooltip shows the change since the start next to the index.
- **Backend**: `YahooPriceProvider` requested the full history with `range=max`, for which Yahoo ignores `interval=1d` and returns monthly bars (EUNL: 206 monthly rows since 2009). The full history is now requested with `period1=0`, which returns daily bars. ETFs already stored with monthly rows must have their price rows deleted once before the next refresh, because refreshes only fetch after the latest stored date.
- **Frontend**: The Timeline Chart showed the "no overlapping date range" notice whenever the series' first dates differed after rebasing; it now appears only when the ranges genuinely do not overlap.

### Notes

- This is TASK-4 of the **ETF Price History** initiative (see `.claude/16-etf-price-history/rfc.md`). Lighthouse performance measured locally on the production build: 0.91 on `/tabularium/etf-registry`, 0.96 on `/tabularium/portfolio`.

## [0.5.5] - 2026-10-29

### Added

- **Frontend**: New `UpdatePricesButton` component (`frontend/app/(tabularium)/tabularium/components/UpdatePricesButton.tsx`) on the ETF Registry page — an "Update prices" button with an ETF selection (all by default), a pending state, and an inline per-ETF result summary (updated rows or the failure reason, with a hint to check the price symbol).
- **Frontend**: New `refreshEtfPrices` Server Action and `EtfPriceRefreshSchema` — call `POST /etfs/prices/refresh`, reject an empty selection (the backend would read it as "all ETFs"), and revalidate the five ETF-derived cache tags.
- **Frontend**: Optional **Price Symbol** field on the ETF form (`price_symbol`, e.g. `VWCE.DE`).

### Changed

- **Frontend**: The ETF Registry no longer offers manual price entry or the expandable per-row price history table.
- **Docs**: Corrected the frontend README, root README, `CLAUDE.md` and two docstrings to reflect that the ETF Registry is its own route (`/tabularium/etf-registry`) — the Tabularium has three sub-routes, not two.

### Removed

- **Frontend**: `PriceUpdateButton` and `PriceHistoryRow` components, and the `addPriceSnapshot`, `updatePriceSnapshot` and `deletePriceSnapshot` Server Actions.

### Notes

- This is TASK-3 of the **ETF Price History** initiative (see `.claude/16-etf-price-history/rfc.md`). The backend manual price endpoints are unchanged. The Timeline Chart follows in TASK-4.

## [0.5.4] - 2026-10-27

### Added

- **Backend**: New `POST /etfs/prices/refresh` endpoint (`backend/src/backend/routers/etfs.py`) — fetches daily prices from an external provider and upserts them into `etf_price_history` for all ETFs or a selected subset, with a per-ETF result (`updated` / `failed`, rows written, error). The first run per ETF fetches the full available history; later runs fetch only from the latest stored day. Re-running never duplicates rows, and retrieved prices overwrite a manual snapshot for the same UTC day.
- **Backend**: New `backend/src/backend/providers/` package — `PriceProvider` protocol, `PricePoint`, `PriceProviderError`, and `YahooPriceProvider`, a free keyless adapter over Yahoo Finance's public chart endpoint.
- **Backend**: `EtfPriceRefreshRequest` and `EtfPriceRefreshResult` Pydantic schemas.
- **Data**: `price_symbol` (`EUNL.DE`, `VWCE.DE`, `LYP6.DE`) added to the seed ETF JSON files so `just create_etfs` produces refreshable ETFs.
- **Tests**: Adapter tests (parsing, error mapping, request parameters) and refresh endpoint tests (all/subset/404, partial failure, non-EUR currency, incremental start date, symbol fallback, per-ETF commit and rollback).

### Notes

- This is TASK-2 of the **ETF Price History** initiative (see `.claude/16-etf-price-history/rfc.md`). Prices are assumed to be EUR; the provider is unofficial (Yahoo) and isolated behind `PriceProvider`.

## [0.5.3] - 2026-10-26

### Added

- **Backend**: New Alembic migration `006` (`backend/alembic/versions/006_add_etf_price_symbol_and_daily_unique.py`) — nullable `etfs.price_symbol` column (provider symbol for automated price retrieval; `NULL` falls back to `ticker`) and a unique index `uq_etf_price_history_etf_id_day` enforcing one price per ETF per UTC day, after collapsing any existing same-day rows (latest `timestamp` kept).
- **Backend**: `price_symbol` field on `EtfCreate`, `EtfUpdate` and `EtfResponse`.
- **Tests**: `price_symbol` schema validation tests, a create/list round-trip test, and 409 tests for both manual price endpoints.

### Changed

- **Backend**: `POST /etfs/{id}/price` and `PUT /etfs/{id}/price/{price_id}` now return HTTP 409 (after a session rollback) instead of a 500 when the write collides with an existing price for the same ETF and UTC day.

### Notes

- This is TASK-1 of the **ETF Price History** initiative (see `.claude/16-etf-price-history/rfc.md`) — schema groundwork for the provider adapter and refresh endpoint (TASK-2).

## [0.5.2] - 2026-09-01

### Added

- **Frontend**: New `RiskAlertPanel` component (`frontend/app/(tabularium)/tabularium/portfolio/components/RiskAlertPanel.tsx`) — collapsible alert badge/banner on `/tabularium/portfolio`; renders nothing when there are no active alerts, defaults expanded otherwise, listing every `RiskAlert.message` from the backend.
- **Frontend**: New `concentratedStockKeys` shared helper (`frontend/app/(tabularium)/tabularium/portfolio/utils/concentrationAlerts.ts`).

### Changed

- **Frontend**: `ConcentrationAlertBadge`, `HoldingsBarChart`, and `HoldingsTreemap` no longer independently hardcode a `total_weight_percentage > 10` comparison — each now derives its warning coloring from the backend's `RiskAlert` list via `concentratedStockKeys`, so the 10% concentration limit is compared in exactly one place across the whole codebase (the backend, per TASK-2).

### Notes

- This is TASK-3 of the **Holdings Risk Alerts** initiative (see `.claude/14-holdings-risk-alerts/rfc.md`) — completes the initiative (TASK-1 cache-invalidation fix, TASK-2 rule engine, TASK-3 dashboard rendering).

## [0.5.1] - 2026-09-01

### Added

- **Backend**: New `RiskAlert` Pydantic schema (`backend/src/backend/schemas/portfolio.py`) — `rule: Literal["concentration_risk", "data_freshness_risk"]`, a ready-to-render `message`, plus rule-specific context fields. `HoldingsExposureResponse` gains an `alerts: list[RiskAlert]` field.
- **Backend**: `GET /portfolio/holdings/exposure` now derives two risk rules inside the existing aggregation, with no new query: Concentration Risk fires for any holding whose `total_weight_percentage` exceeds 10%; Data Freshness Risk fires for any owned ETF whose latest holdings `snapshot_date` is more than 60 days old (`_build_concentration_alerts`, `_build_freshness_alerts` in `backend/src/backend/routers/portfolio.py`).
- **Tests**: 6 new tests covering both rules' threshold boundaries (strict `>`, not `>=`), the zero-alert case, and both alert types firing together.

### Notes

- This is TASK-2 of the **Holdings Risk Alerts** initiative (see `.claude/14-holdings-risk-alerts/rfc.md`) — the dashboard-facing Alert Badge/Banner (TASK-3) consumes this `alerts` field next.

## [0.5.0] - 2026-09-01

### Fixed

- **Frontend**: `revalidateTag('holdings-exposure')` was never called by any mutation path — `actions.ts` (transactions), `etf-actions.ts` (ETFs/prices), and the holdings-upload route handler all invalidated their own domain tags and `portfolio-overview`, but never the tag `frontend/app/(tabularium)/tabularium/portfolio/page.tsx` actually uses to fetch `GET /portfolio/holdings/exposure`. This meant the Concentration Dashboard (Alert Badge, Bar Chart, Treemap, Detailed Table) could silently keep showing pre-mutation numbers after a buy/sell transaction, a price update, or a holdings CSV/XLSX upload, until Next.js's default fetch cache eventually expired on its own. Added `revalidateTag('holdings-exposure')` to all 9 existing Server Action mutation functions across both files, plus `app/api/etfs/[id]/holdings/upload/route.ts` (which also gained its first-ever `revalidateTag` calls, `holdings-exposure` and `portfolio-overview`, since a Route Handler can call `revalidateTag` the same way a Server Action does).

### Notes

- This is TASK-1 of the new **Holdings Risk Alerts** initiative (see `.claude/14-holdings-risk-alerts/rfc.md`) — a prerequisite for that initiative's "real-time re-evaluation" objective, found and fixed during design rather than assumed to already work.

## [0.4.7] - 2026-08-29

### Added

- **Frontend**: New `HoldingsExposureTable` component (`frontend/app/(tabularium)/tabularium/portfolio/components/HoldingsExposureTable.tsx`) — completes the Concentration Dashboard UI (Milestone 2) with a searchable/sortable stock-level table. A single search box matches `stock_name`/`stock_ticker`/`stock_isin` (one identity dimension, unlike `EtfRegistryTable`'s three separate category filters); clicking the Ticker/ISIN/Name/Total Weight % column headers sorts with nulls-last, mirroring `PortfolioOverviewTable`'s existing sort pattern (`EtfRegistryTable` has no header-click sorting). Clicking a row expands its `HoldingContribution` breakdown (source ETF, contribution weight, snapshot date) using `EtfRegistryTable`'s `Fragment`/chevron expand structure, but independently per row (`expandedKeys: Set<string>`) since `contributions` is already present in props — there is no per-row network fetch to bound, unlike `EtfRegistryTable`'s single-expand price history lookup.

### Changed

- **Frontend**: `PortfolioPageClient` now mounts `<HoldingsExposureTable>` below `HoldingsTreemap` and above `PortfolioOverviewTable`.

## [0.4.6] - 2026-08-29

### Added

- **Frontend**: New `HoldingsTreemap` component (`frontend/app/(tabularium)/tabularium/portfolio/components/HoldingsTreemap.tsx`) — full-portfolio treemap of look-through holdings exposure, area-scaled by `total_weight_percentage`, using only `d3-hierarchy`'s `treemap()` layout algorithm (no rendering/animation runtime, protecting the ≥ 90 Lighthouse budget). Measures its own container width via `ResizeObserver` and renders a fluid `<svg viewBox>` with no fixed or mobile-specific breakpoint. Cells strictly above 10% render in `roman-terracotta`, others in `roman-gold` — the same rule already used by `ConcentrationAlertBadge`/`HoldingsBarChart`. Every rectangle carries a native `<title>` hover tooltip (stock name, ticker/ISIN, exact percentage); rectangles too small for a legible `<text>` label simply omit it while keeping their true proportional area and the tooltip.
- **Frontend**: `d3-hierarchy` added to `frontend/package.json` runtime dependencies; `@types/d3-hierarchy` added to dev dependencies (the package ships no bundled TypeScript types).

### Changed

- **Frontend**: `PortfolioPageClient` now mounts `<HoldingsTreemap>` below `HoldingsBarChart` and above `PortfolioOverviewTable`.

## [0.4.5] - 2026-08-28

### Added

- **Frontend**: New `ConcentrationAlertBadge` component (`frontend/app/(tabularium)/tabularium/portfolio/components/ConcentrationAlertBadge.tsx`) — always-visible badge showing the largest single-stock look-through exposure across all owned ETFs; warning styling (`roman-terracotta` + `TriangleAlert` icon) when the top exposure is strictly greater than 10%.
- **Frontend**: New `HoldingsBarChart` component (`frontend/app/(tabularium)/tabularium/portfolio/components/HoldingsBarChart.tsx`) — plain HTML/CSS horizontal bar chart (no charting library) of the top 15 holdings by look-through exposure, with a shared 10% threshold marker; bars above the threshold use the warning colour.
- **Frontend**: `frontend/app/(tabularium)/tabularium/portfolio/page.tsx` now also fetches `GET /portfolio/holdings/exposure` (`holdings-exposure` cache tag) in parallel with the existing `GET /portfolio/overview` fetch, and passes the result to `PortfolioPageClient` as a new `exposureData` prop.
- **Frontend**: `PortfolioPageClient` exports `HoldingContribution`, `HoldingExposureResponse`, and `HoldingsExposureResponse` TypeScript interfaces mirroring the backend's Pydantic schemas; renders a one-line advisory when `skipped_etfs` is non-empty, so an ETF excluded from the aggregation for lacking a price record is never silently invisible.

## [0.4.4] - 2026-08-22

### Added

- **Backend**: New `POST /portfolio/holdings/exposure`-backing logic in `backend/src/backend/routers/portfolio.py` — `_build_holdings_exposure_query()` and `get_holdings_exposure()` aggregate look-through single-stock exposure across all owned ETFs: each ETF's share of total portfolio value (derived the same way as `_build_portfolio_query`, but grouped by ISIN alone rather than per owner/broker) is multiplied by each holding's `weight_percentage` in its latest `EtfHolding` snapshot, then summed per distinct stock across all contributing ETFs. An ETF with no price record is excluded from the aggregation and reported in `skipped_etfs` rather than nulling the whole response.
- **Backend**: New `HoldingContribution`, `HoldingExposureResponse`, `HoldingsExposureResponse` Pydantic v2 schemas in `backend/src/backend/schemas/portfolio.py`.
- **Backend**: `stock_country` column (nullable, ISO 3166-1 alpha-2) added to `etf_holdings` via `backend/alembic/versions/004_add_etf_holdings_stock_country.py` and `EtfHolding.stock_country` in `models.py` — used to disambiguate stock identity when reconciling identifiers across issuers.
- **Backend**: `resolve_stock_isin_aliases(session, http_client)` in `backend/src/backend/converters/holdings_xlsx.py` — since iShares/Vanguard holdings only ever report a ticker and Amundi only ever reports an ISIN for the same underlying stocks, this resolves every distinct ISIN already stored in `etf_holdings` to its ticker via the free OpenFIGI mapping API (`POST /v3/mapping`, `idType=ID_ISIN` — the only direction OpenFIGI's API supports; a ticker cannot be resolved to an ISIN) and backfills `stock_isin` on any row across all ETFs still missing it whose `(stock_ticker, stock_country)` matches. Matching on country as well as ticker avoids merging unrelated companies that coincidentally share a ticker on different exchanges. Called from `upload_holdings` in `routers/etfs.py` after every successful holdings upload (any issuer), so it is insensitive to upload order; a failure (e.g. OpenFIGI unreachable) is caught and does not fail the upload.
- **Backend**: Each converter in `holdings_xlsx.py` now also emits `stock_country`: Amundi rows get it free from their own ISIN's first two characters (`_country_from_isin`); iShares rows are mapped from the German `Standort` column via a new static `GERMAN_COUNTRY_TO_ISO` dict (`_german_country_to_iso`); Vanguard rows use the `Region` column directly (already ISO 3166-1 alpha-2).
- **Backend**: `httpx>=0.27` moved from the `dev` dependency group to runtime `dependencies` in `backend/pyproject.toml`, since it is now used at request time to call OpenFIGI.
- **Tests**: `backend/tests/converters/test_holdings_xlsx.py` — new tests for `_country_from_isin`, `_german_country_to_iso`, and `resolve_stock_isin_aliases` (successful backfill, country-mismatch not backfilled, unresolvable ISIN, no-ISINs short-circuit).
- **Tests**: `backend/tests/routers/test_etfs.py` — new tests verifying `upload_holdings` calls the ISIN reconciliation step and that a reconciliation failure does not fail the upload.
- **Tests**: `backend/tests/routers/test_portfolio.py` — 5 new tests for `GET /portfolio/holdings/exposure` covering ISIN-based merging, ticker-fallback merging, the residual ISIN/ticker gap, missing-price `skipped_etfs`, and the empty case.

### Changed

- **Backend**: `backend/tests/converters/test_holdings_xlsx.py` — the three `test_convert_*_valid` tests updated to expect `stock_country` in each converter's output.
- **Backend**: `backend/tests/conftest.py` — `mock_session_with_etfs` now also stubs `result.all` so the new reconciliation step's distinct-ISIN lookup short-circuits harmlessly (no real network call) in existing upload tests.

## [0.4.3] - 2026-08-12

### Added

- **Backend**: New `backend/src/backend/converters/holdings_xlsx.py` — `convert_holdings_xlsx(source, ticker=None)` converts an issuer's XLSX holdings export into `EtfHoldingRow`-shaped dict rows. `source` accepts a `Path` or an open binary file-like object (the in-memory bytes of an upload); `ticker` defaults to `source.stem` for a `Path` and must be passed explicitly otherwise. Dispatches on the ticker via `ISSUER_BY_TICKER` (`EUNL`→iShares, `VWCE`→Vanguard, `LYP6`→Amundi) to a per-issuer parser, since each issuer publishes a structurally different layout (language, header row offset, available identifier, weight format/units). The ticker is matched as the *leading* alphanumeric token in the given string rather than requiring an exact match, since browsers suffix repeat downloads of the same issuer file (`EUNL (1).xlsx`, `EUNL_2026-07-23.xlsx`) and this is expected to be the primary, recurring upload path rather than a one-off — an exact-stem match would 422 on filename drift alone.
- **Backend**: `POST /etfs/{id}/holdings/upload` in `backend/src/backend/routers/etfs.py` now accepts issuer XLSX in addition to CSV — a `.xlsx` filename is read into memory and run through `convert_holdings_xlsx` (issuer resolved from the filename's ticker) before the existing per-row `EtfHoldingRow` validation and atomic delete-then-insert transaction; any other filename is still parsed as CSV. An unrecognised XLSX ticker returns `HTTPException 422` with `{"error": "..."}`.
- **Backend**: `_load_workbook` in the converter module tolerates a malformed `styles.xml` observed in the Amundi export (`rgb="0xffffff"` instead of a bare hex value, which crashes openpyxl entirely) by rewriting the invalid color values in an in-memory copy of the archive before retrying.
- **Backend**: Each converter drops cash, money-market, and derivative/futures rows (via the issuer's own asset-class column) and rows whose weight rounds to `<= 0` at 4 decimal places — both would otherwise violate `EtfHoldingRow`'s `weight_percentage > 0` constraint or pollute the stock-only holdings table with non-equity instruments.
- **Backend**: Same module — `write_csv(rows, path)` writes converted rows to CSV with a header inferred from the rows, since each issuer's rows carry only the identifier column it actually provides (`stock_ticker` for iShares/Vanguard, `stock_isin` for Amundi); `EtfHoldingRow.stock_ticker` has no blank-to-`None` normalisation, so writing an empty value for the unused identifier would fail its `min_length=1` constraint on upload. Standalone helper (used in tests), not on the request path.
- **Backend**: `backend/pyproject.toml` — `openpyxl>=3.1.5` added to runtime `dependencies` (moved from the `dev` group, since conversion now runs as part of the request path).
- **Tests**: New `backend/tests/converters/test_holdings_xlsx.py` — 11 unit test functions (16 collected cases) run against the real issuer fixtures committed at `backend/data/holdings/original/`: valid conversion and exact row counts for each issuer (EUNL 1231, VWCE 3697, LYP6 609), cash/derivative/futures exclusion per issuer, unknown-ticker `ValueError`, file-like-object input with an explicit ticker, missing-ticker `ValueError` for non-`Path` input, a parametrised test covering 6 renamed/suffixed filename variants (`EUNL (1)`, `EUNL(2)`, `EUNL_2026-07-23`, etc.), and a CSV write/read round-trip re-validated against `EtfHoldingRow`.
- **Tests**: `backend/tests/routers/test_etfs.py` — 3 new unit tests: `test_upload_holdings_xlsx_valid` (POSTs the real `EUNL.xlsx` fixture, asserts 200 and `inserted_rows == 1231`), `test_upload_holdings_xlsx_valid_with_browser_suffixed_filename` (same fixture uploaded as `EUNL (1).xlsx`), and `test_upload_holdings_xlsx_unrecognised_ticker` (422 for an unrecognised XLSX filename ticker).

## [0.4.2] - 2026-07-24

### Added

- **Backend**: `stock_ticker VARCHAR(20)` nullable column added to `EtfHolding` ORM class in `backend/src/backend/models.py` to store constituent tickers for issuers (iShares, Vanguard) that do not provide ISINs in their export CSVs.
- **Backend**: `EtfHoldingRow` schema in `backend/src/backend/schemas/etfs.py` — `stock_ticker: str | None` field added; `validate_identifier_present` `model_validator` added to enforce that at least one of `stock_isin` or `stock_ticker` is present per CSV row.
- **Backend**: Alembic migration `backend/alembic/versions/003_alter_etf_holdings_add_ticker.py` — makes `stock_isin` nullable and adds `stock_ticker VARCHAR(20)` nullable column.
- **Tests**: 3 new unit tests in `backend/tests/schemas/test_etf_holding_row.py`: `test_valid_row_ticker_only` (Ticker-only row accepted), `test_valid_row_both_identifiers` (both accepted), `test_missing_both_identifiers` (neither rejected with 422).

### Changed

- **Backend**: `stock_isin` column in `EtfHolding` ORM changed from `NOT NULL` to nullable to allow ticker-only constituent rows.
- **Backend**: `EtfHoldingRow.validate_isin` updated to `mode="before"` to treat blank/empty ISIN cells from issuer CSVs as absent rather than raising a format error.

## [0.4.1] - 2026-07-24

### Added

- **Tests**: `test_upload_holdings_etf_not_found` in `backend/tests/routers/test_etfs.py` — verifies that `POST /etfs/{unknown-id}/holdings/upload` returns 404 when the parent ETF does not exist; completes the three-case upload test coverage specified in the API layer spec.

## [0.4.0] - 2026-07-24

### Changed

- **Backend**: `EtfHolding` ORM class in `backend/src/backend/models.py` — replaced columns (`company_name`, `weight_pct`, `sector`, `region`, `market_value`, `shares`) with RFC-specified schema (`stock_isin VARCHAR(12)`, `stock_name VARCHAR(200)`, `weight_percentage NUMERIC(8,4)`, `snapshot_date DATE`); added composite B-Tree index on `(etf_id, snapshot_date)`.
- **Backend**: `EtfHoldingRow` Pydantic v2 model in `backend/src/backend/schemas/etfs.py` — replaced old fields with `stock_isin`, `stock_name`, `weight_percentage`, `snapshot_date`; added `validate_isin` `field_validator` (uppercases input, then rejects non-12-alphanumeric values).

### Added

- **Backend**: Alembic migration `backend/alembic/versions/002_alter_etf_holdings.py` — drops and recreates `etf_holdings` with the new schema; `downgrade` restores the `001` column layout; composite B-Tree index on `(etf_id, snapshot_date DESC)` added via `sa.text()`.
- **Tests**: New `backend/tests/schemas/test_etf_holding_row.py` — 8 unit tests covering valid row, invalid ISIN (short), invalid ISIN (non-alphanumeric), `weight_percentage = 0`, negative weight, missing `stock_name`, missing `snapshot_date`, and lowercase ISIN normalisation.

### Fixed

- **Tests**: `test_upload_holdings_valid` and `test_upload_holdings_invalid_row` in `backend/tests/routers/test_etfs.py` — updated CSV column headers from old schema (`company_name`, `weight_pct`, `sector`, `region`) to new schema (`stock_isin`, `stock_name`, `weight_percentage`, `snapshot_date`).

## [0.3.8] - 2026-07-23

### Added

- **Backend**: `GET /etfs/{id}/price-history` route handler in `src/backend/routers/etfs.py` — returns `list[EtfPriceResponse]` ordered by `timestamp DESC`; 404 if the ETF does not exist.
- **Frontend**: `fetchPriceHistory(id)` Server Action and `EtfPriceEntry` interface in `etf-actions.ts` — fetches `GET /etfs/{id}/price-history` from the backend; returns `EtfPriceEntry[] | { error: string }`.
- **Tests**: `_make_mock_price_row` helper and `mock_session_with_price_history` fixture in `backend/tests/conftest.py` — uses `side_effect` to return an ETF-found result on the first execute and price rows on the second.
- **Tests**: `client_with_price_history` fixture in `backend/tests/conftest.py`.
- **Tests**: 2 new unit tests in `backend/tests/routers/test_etfs.py`: `test_get_price_history_with_rows` (200, validates row count and field values) and `test_get_price_history_etf_not_found` (404).

### Changed

- **Frontend**: `EtfRegistryTable.tsx` — rows are now clickable; clicking toggles an inline price history sub-table below the row (▸/▾ indicator in the Ticker column); price history is fetched via `fetchPriceHistory` on first expand and cached in `priceHistoryMap` local state; action buttons stop click propagation; shows loading, empty, error, and data states.

## [0.3.7] - 2026-07-08

### Added

- **Frontend**: New `TransactionTable` client component (`app/(tabularium)/tabularium/components/TransactionTable.tsx`) — `'use client'` component receiving `transactions: TransactionResponse[]`; owns `editingTransaction` state; renders the 11-column ledger table with per-row Edit and Delete action buttons; embeds `TransactionDrawer` in edit mode; surfaces delete errors inline.
- **Frontend**: `updateTransaction(id, data)` Server Action in `actions.ts` — Zod re-validation → `PUT /transactions/{id}` → `revalidateTag('transactions')` + `revalidateTag('portfolio-overview')`; returns `{ success: true } | { error: string }`.
- **Frontend**: `deleteTransaction(id)` Server Action in `actions.ts` — `DELETE /transactions/{id}` → `revalidateTag('transactions')` + `revalidateTag('portfolio-overview')`; returns `{ success: true } | { error: string }`.
- **Frontend**: `TransactionResponse` interface exported from `transaction-schema.ts` (shared across `page.tsx`, `TransactionTable`, `TransactionDrawer`, and `TransactionForm`).

### Changed

- **Frontend**: `TransactionDrawer` — accepts optional `transaction?: TransactionResponse` prop; title toggles between "Add Transaction" and "Edit Transaction"; passes transaction to `TransactionForm`.
- **Frontend**: `TransactionForm` — accepts optional `transaction?: TransactionResponse` prop; pre-populates all field state from the prop when present; calls `updateTransaction` instead of `createTransaction` in edit mode; submit button label toggles to "Update Transaction" in edit mode.
- **Frontend**: `transactions/page.tsx` — refactored to delegate table rendering to `<TransactionTable>`; remains a Server Component; local `TransactionResponse` interface removed in favour of the shared export from `transaction-schema.ts`.

## [0.3.6] - 2026-07-08

### Added

- **Backend**: New `TransactionUpdate` Pydantic v2 model in `src/backend/schemas/transactions.py`; all fields optional with `None` defaults; no `model_validator`; mirrors `EtfUpdate` in `schemas/etfs.py`.
- **Backend**: `PUT /transactions/{id}` route handler (HTTP 200) in `src/backend/routers/transactions.py`; fetches transaction by UUID primary key, applies non-`None` fields via `setattr` loop, commits and returns updated `TransactionResponse`; 404 if not found.
- **Backend**: `DELETE /transactions/{id}` route handler (HTTP 204) in `src/backend/routers/transactions.py`; fetches transaction by UUID primary key, deletes the row and commits; 404 if not found.
- **Tests**: `mock_session_transaction_found`, `mock_session_transaction_not_found`, `client_transaction_found`, and `client_transaction_not_found` fixtures in `backend/tests/conftest.py`.
- **Tests**: 4 new unit tests in `backend/tests/routers/test_transactions.py` covering successful update (200), update 404, successful delete (204), and delete 404.

## [0.3.5] - 2026-07-05

### Added

- **Frontend**: `app/(tabularium)/tabularium/portfolio/components/PortfolioOverviewTable.tsx` — full `'use client'` interactive overview table replacing the typed placeholder; owns `selected` (`Set<string>` initialised to all rows), `sortColumn`, and `sortDirection` state; 7 columns: checkbox, Owner, Broker (logo + `Building2` fallback), Invested, Value, Performance (absolute + relative side-by-side, colour-coded), Share; `<tfoot>` Total row with weighted `performance_pct` = Σ(performance_abs) / Σ(total_invested) × 100 (null rows excluded from both Σ); Share column recalculates on every selection change; division-by-zero guard when all rows are unchecked.
- **Frontend**: New `app/(tabularium)/tabularium/portfolio/utils/brokerLogo.ts` — `brokerLogoPath(platform: string): string | null` helper; normalises platform to lowercase with no spaces or hyphens before lookup; maps `n26` → `/brokers/n26.png`, `ibkr` / `interactivebrokers` → `/brokers/ibkr.jpeg`; returns `null` for unrecognised platforms.
- **Frontend**: New `app/(tabularium)/tabularium/portfolio/utils/perfClass.ts` — `perfClass(value: number | null): string` utility; returns `'text-green-600'` for positive, `'text-red-600'` for negative, `'text-neutral-500'` for zero or null.

## [0.3.4] - 2026-07-05

### Added

- **Frontend**: New `app/(tabularium)/tabularium/portfolio/components/PortfolioPageClient.tsx` — `'use client'` tab container with `activeTab: 'portfolio' | 'etf-registry'` state; renders two-tab header styled with `roman-*` tokens; "Portfolio" tab (default) hosts `PortfolioOverviewTable`; "ETF Registry" tab hosts `AddEtfButton` + `EtfRegistryTable`; exports `PortfolioRowResponse` and `PortfolioOverviewResponse` TypeScript interfaces.
- **Frontend**: New `app/(tabularium)/tabularium/portfolio/components/PortfolioOverviewTable.tsx` — typed placeholder component accepting `rows: PortfolioRowResponse[]`; full interactive implementation delivered in TASK-3.

### Changed

- **Frontend**: `app/(tabularium)/tabularium/portfolio/page.tsx` — refactored from a single-purpose ETF Registry Server Component to a tab shell: parallel-fetches `GET /portfolio/overview` (cache tag `portfolio-overview`) and `GET /etfs` (cache tag `etfs`) via `Promise.all`, then renders `<PortfolioPageClient overviewData={...} etfs={...} />`.
- **Frontend**: `app/(tabularium)/tabularium/actions.ts` — `createTransaction` now calls `revalidateTag('portfolio-overview')` alongside the existing `revalidateTag('transactions')` to keep the Portfolio Overview cache consistent after any transaction write.
- **Frontend**: `app/(tabularium)/tabularium/etf-actions.ts` — `createEtf`, `updateEtf`, `deleteEtf`, and `addPriceSnapshot` each now call `revalidateTag('portfolio-overview')` alongside the existing `revalidateTag('etfs')`, since ETF price history feeds the Overview's `current_value` computation.

## [0.3.3] - 2026-07-01

### Added

- **Backend**: New `src/backend/schemas/portfolio.py` — `PortfolioRowResponse` and `PortfolioOverviewResponse` Pydantic v2 schemas; `current_value`, `performance_abs`, and `performance_pct` are nullable for groups where any held ISIN has no price record.
- **Backend**: New `src/backend/routers/portfolio.py` — `GET /portfolio/overview` route handler; two-phase SQLAlchemy async query: Phase 1 CTE groups `transactions` by `(owner, broker_platform, isin)` (buy/sell only) producing net holdings; Phase 2 left-joins to `etfs` with a correlated subquery on `etf_price_history` for the latest price per ISIN; Python-side `(owner, broker_platform)` grouping and null propagation ensure missing prices propagate to the whole group.
- **Tests**: New `tests/routers/test_portfolio.py` — 5 unit tests covering empty result, single row with price data, multiple rows with different owners, null `current_value` when no price data, and mixed null/non-null groups.

### Changed

- **Backend**: `src/backend/main.py` — `portfolio` router registered at prefix `/portfolio`.
- **Tests**: `tests/conftest.py` — Added `_make_portfolio_row` helper and five `mock_session_portfolio_*` / `client_portfolio_*` fixture pairs.

## [0.3.2] - 2026-06-19

### Added

- **Frontend**: `app/(tabularium)/tabularium/portfolio/page.tsx` promoted from `return null` placeholder to a live Next.js Server Component — fetches `GET /etfs` with `{ next: { tags: ['etfs'] } }` cache tag; renders `AddEtfButton` (create drawer) + `EtfRegistryTable` or an empty-state message.
- **Frontend**: New `etf-schema.ts` — Zod `EtfFormSchema` with ISIN regex and JSON-parseability refinements on required JSONB distribution fields; `EtfFormValues` type exported; no directive so it is importable by both server and client.
- **Frontend**: New `etf-actions.ts` — `'use server'` — `createEtf`, `updateEtf`, `deleteEtf`, `addPriceSnapshot` Server Actions; each calls `revalidateTag('etfs')` after a successful backend write; parse JSONB string fields to `Record<string, number>` before sending to the backend.
- **Frontend**: New `components/EtfRegistryTable.tsx` — `'use client'` filterable table with client-side ticker-prefix, asset-class, and issuer filters; per-row Edit, Delete (with `window.confirm` guard), `PriceUpdateButton`, and `HoldingsUpload` actions; `editingEtf` state drives the edit drawer.
- **Frontend**: New `components/AddEtfButton.tsx` — `'use client'` trigger button; owns `isDrawerOpen` state; mounted inside `portfolio/page.tsx` (not the layout) so it appears only on the ETF registry view.
- **Frontend**: New `components/EtfDrawer.tsx` — `'use client'` fixed right-side slide-in panel mirroring `TransactionDrawer`; title toggles "Add ETF" / "Edit ETF" based on `etf` prop.
- **Frontend**: New `components/EtfForm.tsx` — `'use client'` create/edit form; single `formState` object state; asset-class-conditional field visibility (bonds JSONB fields for `asset_class === 'Bonds'`, equity metrics for `asset_class === 'Equities'`); exports the `EtfResponse` TypeScript interface.
- **Frontend**: New `components/PriceUpdateButton.tsx` — `'use client'` per-row toggle; expands to an inline price/currency/date form and calls `addPriceSnapshot` Server Action.
- **Frontend**: New `components/HoldingsUpload.tsx` — `'use client'` CSV file input; POSTs `FormData` to `/api/etfs/{id}/holdings/upload`; renders row-count confirmation or structured error.
- **Frontend**: New `app/api/etfs/[id]/holdings/upload/route.ts` — Next.js App Router POST route handler; proxies multipart CSV uploads from the browser to `${BACKEND_URL}/etfs/{id}/holdings/upload` (necessary because `BACKEND_URL` is server-side only).

### Changed

- **Infrastructure**: `frontend/.lighthouserc.js` — added `http://localhost:3000/tabularium/portfolio` to the Lighthouse CI URL audit list; performance score ≥ 0.9 now gated on the live ETF registry route.

## [0.3.1] - 2026-06-19

### Added

- **Backend**: New `src/backend/schemas/etfs.py` — `EtfCreate` (ISIN `field_validator`; `model_validator` enforcing bond distribution maps when `asset_class = Bonds`), `EtfUpdate` (all fields optional for partial updates), `EtfResponse` (ORM-mode, 24 fields), `EtfPriceCreate`, `EtfPriceResponse`, `EtfHoldingRow` (CSV row parsing) Pydantic v2 models.
- **Backend**: New `src/backend/routers/etfs.py` — Six FastAPI route handlers at `/etfs`: `POST /etfs` (201), `GET /etfs` (ILIKE filters on ticker and issuer; exact match on asset_class), `PUT /etfs/{id}` (partial update), `DELETE /etfs/{id}` (204, cascades to holdings and price history), `POST /etfs/{id}/price` (manual price snapshot, 201), `POST /etfs/{id}/holdings/upload` (atomic CSV replace — delete-then-insert within one transaction; 422 with row number on any validation failure).
- **Backend**: `python-multipart>=0.0.9` added to `backend/pyproject.toml` runtime dependencies (required for `UploadFile` multipart parsing).
- **Tests**: `tests/conftest.py` extended with `VALID_ETF_PAYLOAD`, `_make_mock_etf_row`, `mock_session_with_etfs`, `mock_session_etf_not_found`, `client_with_etfs`, and `client_etf_not_found` fixtures.
- **Tests**: New `tests/routers/test_etfs.py` — 10 unit tests covering valid ETF creation, invalid ISIN (422), bonds without distribution maps (422), empty list, list with rows, update/delete 404, price creation, CSV upload success, and CSV upload invalid row.

### Changed

- **Backend**: `src/backend/main.py` — `etfs` router registered at prefix `/etfs`.

## [0.3.0] - 2026-06-19

### Added

- **Backend**: New `Etf`, `EtfHolding`, and `EtfPriceHistory` SQLAlchemy ORM models in `src/backend/models.py` — three-table ETF asset registry schema with UUID PKs, UNIQUE constraints on ticker/isin, four JSONB distribution columns (geographical, sector, bond maturities, bond credit scores), FK cascades from child to parent, GIN index declarations on JSONB columns, and a composite B-Tree index on `(etf_id, timestamp DESC)` for O(1) latest-price lookups.
- **Backend**: Alembic initialized at `backend/alembic/` — `alembic.ini` root config, `env.py` migration runner using synchronous psycopg3 `create_engine` with `NullPool`, and `script.py.mako` template.
- **Backend**: First Alembic migration `001_create_etf_tables.py` — creates `etfs`, `etf_holdings`, and `etf_price_history` tables with all constraints, FK cascades, GIN indexes on JSONB columns, and composite index on `(etf_id, timestamp DESC)`.
- **Backend**: `alembic>=1.13` added to runtime dependencies in `backend/pyproject.toml`.

## [0.2.3] - 2026-06-11

### Added

- **Frontend**: New `components/TabulariumSubNav.tsx` — `'use client'` persistent sub-navigation bar; two nav links (`/tabularium/portfolio`, `/tabularium/transactions`) with `usePathname()` prefix-match active state; `roman-terracotta` active underline, `roman-stone`/`roman-gold` inactive states; no Nextra imports.

### Changed

- **Frontend**: `app/(tabularium)/tabularium/layout.tsx` — `TabulariumSubNav` inserted between the `AddTransactionButton` action bar and `<main>`.

## [0.2.2] - 2026-06-11

### Added

- **Frontend**: New `transaction-schema.ts` — shared Zod `TransactionFormSchema` (no `'use client'`/`'use server'`) importable by both the Server Action and the form client component; `zod ^4.4.3` added as a dependency.
- **Frontend**: New `actions.ts` — `createTransaction` Server Action; Zod re-validation server-side; `POST /transactions`; `revalidateTag('transactions')` on success; returns `{ success: true } | { error: string }`.
- **Frontend**: New `components/AddTransactionButton.tsx` — `'use client'` trigger button (Lucide `Plus`, roman-* tokens); owns `isDrawerOpen` state; mounted in the Tabularium layout so the button is visible on all three sub-routes without prop-drilling.
- **Frontend**: New `components/TransactionDrawer.tsx` — `'use client'` fixed right-side slide-in panel (`fixed inset-y-0 right-0 z-50 w-96`); Tailwind `translate-x-full` / `translate-x-0` transition; semi-transparent backdrop overlay; `role="dialog"` for accessibility.
- **Frontend**: New `components/TransactionForm.tsx` — `'use client'` dynamic form with field visibility matrix (Buy/Sell: quantity + price + fees; Dividend: price as "Amount per share" + optional quantity; Split: ratio); Zod client-side validation with inline per-field error messages; calls `createTransaction` via `useTransition`.

### Changed

- **Frontend**: `app/(tabularium)/tabularium/layout.tsx` — mounted `AddTransactionButton` in a right-aligned bar between `CustomNavbar` and `<main>`; import added.
- **Backend**: `src/backend/models.py` — `quantity` column made nullable (`Mapped[Decimal | None]`); new `ratio: Mapped[str | None] = mapped_column(String(10))` column for Split transaction ratio (e.g. `"4:1"`).
- **Backend**: `src/backend/schemas/transactions.py` — `TransactionCreate`: `quantity` changed to optional (`Decimal | None`), `ratio: str | None` added; `model_validator(mode="after")` enforces quantity for buy/sell and ratio for split; `TransactionResponse`: `quantity` updated to `Decimal | None`, `ratio: str | None` added.
- **Tests**: `backend/tests/conftest.py` — `_make_mock_row` extended with `row.ratio = overrides.get("ratio", None)` to keep all 7 backend tests passing after the schema change.

## [0.2.1] - 2026-06-11

### Added

- **Frontend**: `app/(tabularium)/tabularium/transactions/page.tsx` converted from placeholder to Next.js Server Component — calls `GET /transactions` with `{ next: { tags: ['transactions'] } }` cache tag; renders an 11-column chronological ledger (Date, Owner, Broker, Type, Asset Class, Ticker, ISIN, Quantity, Price, Currency, Fees) or an empty-state message; `ticker`, `isin`, and `price` null cells render as `—`.
- **Frontend**: `.env.local` (git-ignored) — sets `BACKEND_URL=http://localhost:8000` for local Next.js development.

### Changed

- **Infrastructure**: `docker-compose.yml` — added `BACKEND_URL: http://backend:8000` to the `frontend` service environment block so Server Components can reach the backend container by name.
- **Infrastructure**: `frontend/.lighthouserc.js` — added `http://localhost:3000/tabularium/transactions` to the URL audit list; Lighthouse CI now gates performance score ≥ 0.9 on the new route.
- **Infrastructure**: `.gitignore` — added `.env.local` pattern to prevent accidental commit of local environment files.

## [0.2.0] - 2026-06-11

### Added

- **Backend**: New `src/backend/models.py` — SQLAlchemy 2.0 `DeclarativeBase` (`Base`) and `Transaction` ORM class with 13 columns (`id`, `owner`, `broker_platform`, `transaction_type`, `asset_class`, `ticker`, `isin`, `quantity`, `price`, `currency`, `fees`, `transaction_date`, `created_at`); `owner` and `broker_platform` columns indexed.
- **Backend**: New `src/backend/schemas/transactions.py` — `TransactionCreate` Pydantic v2 request model with `str_strip_whitespace`, field constraints (`gt`, `ge`), and ISIN `field_validator` (12 alphanumeric characters); `TransactionResponse` with ORM-mode `from_attributes=True`.
- **Backend**: New `src/backend/routers/transactions.py` — `POST /transactions` (HTTP 201, persists and returns new row) and `GET /transactions` (optional `?owner=` filter, ordered `transaction_date DESC`) FastAPI route handlers using `Depends(get_session)`.
- **Backend**: Updated `src/backend/main.py` — Added `lifespan` async context manager that materialises the `transactions` table at startup via `conn.run_sync(Base.metadata.create_all)`; transactions router registered at prefix `/transactions`.
- **Tests**: New `tests/conftest.py` — Session and engine mocks enabling database-free unit tests; `_make_async_cm` and `_make_mock_row` helpers; `client` and `client_with_rows` pytest fixtures with `dependency_overrides` and `patch("backend.main.engine")`.
- **Tests**: New `tests/routers/test_transactions.py` — 7 tests covering: valid `POST` returns 201 with UUID, invalid ISIN returns 422, omitted ISIN returns `null`, negative quantity returns 422, `GET` empty returns `[]`, `GET ?owner=` filters by owner, `GET` ordered by date descending.

## [0.1.2] - 2026-06-06

### Added

- **Backend**: New `backend/` UV workspace member materialised from the `members = ["backend"]` declaration in the root `pyproject.toml`.
- **Backend**: `backend/src/backend/main.py` — FastAPI application with `CORSMiddleware` allowing `http://localhost:3000` and the `FRONTEND_ORIGIN` environment variable; `GET /health` liveness endpoint returning `{"status": "ok"}` with no database dependency.
- **Backend**: `backend/src/backend/db.py` — Async SQLAlchemy engine (`psycopg[binary]` / psycopg3 driver, `postgresql+psycopg://` prefix); `get_session` async generator for FastAPI dependency injection; no ORM models.
- **Backend**: `backend/pyproject.toml` — UV workspace member; FastAPI, uvicorn[standard], sqlalchemy[asyncio], psycopg[binary], and pydantic dependencies declared.
- **Backend**: `backend/Dockerfile` — Minimal container image stub using `python:3.13-slim`; installs UV, syncs dependencies, exposes port 8000.
- **Infrastructure**: Root `docker-compose.yml` — Orchestrates `database` (`postgres:17-alpine`, port 5432), `backend` (port 8000), and `frontend` (port 3000); `backend` and `frontend` depend on `database` via health check; `DATABASE_URL` and `FRONTEND_ORIGIN` injected via `.env`.
- **Infrastructure**: `justfile` — `backend-dev` recipe added: starts uvicorn with hot-reload at port 8000.

## [0.1.1] - 2026-06-05

### Fixed

- **Search**: Restored FlexSearch search bar in Codex routes (`/codex/**`). The `<Layout>` component was receiving a custom `navbar` prop that replaced the entire default Nextra navbar — including its embedded `<Search />` component. Fix imports `Search` from `nextra/components` and passes it explicitly as the `search` prop to `<Layout>`, keeping `CustomNavbar` framework-agnostic.

## [0.1.0] - 2026-06-01

### Added

- **Frontend**: New `app/(tabularium)/tabularium/layout.tsx` — Tabularium layout shell with `CustomNavbar` + `CustomFooter`, full-width content area, no Nextra chrome.
- **Frontend**: New `app/(tabularium)/tabularium/page.tsx` — Tabularium landing page using `roman-*` Tailwind tokens.
- **Frontend**: New `app/(tabularium)/tabularium/portfolio/page.tsx` — empty placeholder establishing `/tabularium/portfolio` sub-route.
- **Frontend**: New `app/(tabularium)/tabularium/transactions/page.tsx` — empty placeholder establishing `/tabularium/transactions` sub-route.
- **Frontend**: New `app/[[...slug]]/layout.tsx` — Nextra `<Layout>` wrapper scoped exclusively to Home and Codex catch-all routes.

### Changed

- **Infrastructure**: Renamed workspace directory from `the-codex/` to `frontend/`; all internal paths unchanged.
- **Frontend**: `app/layout.tsx` stripped to minimal shell — `<html>`, `<body>`, `ThemeProvider` (`next-themes`, `defaultTheme=dark`), global CSS; Nextra `<Layout>` moved to `app/[[...slug]]/layout.tsx`.
- **Frontend**: `theme/components/Navbar.tsx` refactored to framework-agnostic `'use client'` component — data-driven `NavLink[]` array (Home, Tabularium, Codex); `usePathname()` prefix-matching active state; Nextra `<Navbar>` wrapper removed; Providentia placeholder commented out for future extension.
- **Frontend**: `content/_meta.js` — `tabularium` entry removed; Nextra page map now drives only Home and Codex tabs.
- **Frontend**: `content/tabularium.mdx` — deleted; removes Nextra's claim on `/tabularium`.
- **Infrastructure**: `justfile` — renamed `codex-rebuild` → `frontend-rebuild`, `codex-dev` → `frontend-dev`; updated all `the-codex/` path references to `frontend/`.

## [0.0.5] - 2026-05-26

### Added

- **The Codex / Content**: `content/index.mdx` — Home page welcome composition; centered layout with `BookOpen` Lucide icon anchor, platform heading ("Aerarium Saturni"), tagline, and Codex / Tabularium pillar icon anchors, styled exclusively with Tailwind `roman-*` tokens.
- **The Codex / Tests**: `tests/mobile-screenshot.spec.ts` — `Home page visual regression` test block capturing `home-mobile.png` fullPage screenshot at 375 px viewport.

## [0.0.4] - 2026-05-25

### Added

- **The Codex / Content**: `content/tabularium.mdx` — Tabularium section stub; sidebar-free, ToC-free placeholder establishing the `/tabularium` routing slot for the future portfolio management pillar.
- **The Codex / Content**: `content/codex/_meta.js` — Codex subtree navigation config mapping the six wiki section directories (fundamentals, instruments, portfolio, personal, infrastructure, library).

### Changed

- **The Codex / Content**: Migrated all wiki section directories from flat `content/` into `content/codex/` — all Codex articles now served under `/codex/**` URL namespace.
- **The Codex / Content**: Updated `content/_meta.js` to three-pillar navigation: `index` (Home), `tabularium`, `codex`; Home and Tabularium entries carry `theme: { sidebar: false, toc: false }` to suppress wiki chrome.
- **The Codex / Content**: Replaced `content/index.mdx` Codex wiki landing with a clean Home stub for TASK-2 styling.
- **The Codex / Infrastructure**: Updated `.lighthouserc.js` from `staticDistDir` to URL-based LHCI collection with `startServerCommand: 'npm run start'`; added explicit assertion targets for `/`, `/tabularium`, and `/codex/fundamentals`.
- **The Codex / Tests**: Updated `tests/mobile-screenshot.spec.ts` URL fixture from stale `/finance/black-scholes` to `/codex/fundamentals/mathematics`; renamed snapshot to `fundamentals-mathematics-mobile.png`.

## [0.0.3] - 2026-05-13

### Added

- **The Codex / Theme**: `theme/components/Navbar.tsx` — Roman-aesthetic navbar with `BookOpen` and `Github` Lucide icons; injected via `DocsThemeConfig.navbar.component`.
- **The Codex / Theme**: `theme/components/Sidebar.tsx` — `SidebarTitle` component with `Folder`, `FileText`, and `ChevronRight` Lucide icons; injected via `DocsThemeConfig.sidebar.titleComponent`.
- **The Codex / Theme**: `theme/components/Footer.tsx` — Roman footer with `Scale` Lucide icon and year auto-fill; injected via `DocsThemeConfig.footer.component`.
- **The Codex / Theme**: `theme/components/CodeBlock.tsx` — Styled `<pre>` wrapper with copy-to-clipboard button using `Copy`/`Check` Lucide icons; injected via `DocsThemeConfig.components.pre`.
- **The Codex / Theme**: `theme/components/Search.tsx` — Custom FlexSearch component fetching `nextra-data-${locale}.json` directly and building a Document index with 2× title-field boost for h1/h2 heading prioritization; injected via `DocsThemeConfig.search.component`. Includes keyboard navigation (ArrowUp/Down, Enter, Escape) and 150 ms debounce.
- **The Codex / Theme**: `theme/index.tsx` — Full `Layout` component wrapping `nextra-theme-docs`'s Layout; applies Roman palette Tailwind classes to the outer page shell.
- **The Codex / Styles**: `tailwind.config.js` — Tailwind JIT config with Roman color palette (`obsidian`, `parchment`, `terracotta`, `gold`, `stone`); content paths cover project source only (`theme/`, `pages/`, `rehype/`).
- **The Codex / Styles**: `postcss.config.js` — PostCSS config enabling Tailwind and Autoprefixer.
- **The Codex / Styles**: Updated `styles/globals.css` — Tailwind directives, Roman CSS custom properties, `@layer base` overrides for Nextra sidebar, navbar, headings, links, and TOC surfaces.
- **The Codex / Rehype**: `rehype/katexOverflow.ts` — Typed rehype plugin that wraps every `.katex-display` div in an `overflow-x-auto` scroll container, preventing LaTeX overflow on narrow viewports. Registered inline in `next.config.mjs` after `rehype-katex`.
- **The Codex / Tests**: `tests/mobile-screenshot.spec.ts` — Playwright tests at 375 × 812 px: no-horizontal-overflow assertion, `overflow-x-auto` wrapper verification for all `.katex-display` elements, and visual snapshot comparison.
- **The Codex / Tests**: `playwright.config.ts` — Playwright config with iPhone SE device, `maxDiffPixelRatio: 0.02` tolerance, and `webServer` for `next start`.
- **Infrastructure**: Updated `.github/workflows/ci.yml` — Added `playwright` job (installs Chromium, runs mobile screenshot tests, uploads HTML report). Added `update-snapshots` workflow-dispatch job for generating Linux baseline screenshots.

### Changed

- **The Codex**: Updated `theme/config.tsx` — Replaced minimal stub config with full `DocsThemeConfig`: Lucide icons for project/chat slots, forced dark mode (`forcedTheme: 'dark'`), `primaryHue: 18` (terracotta), all component override slots wired.
- **The Codex**: Updated `next.config.mjs` — Added `katexOverflow` rehype plugin (inlined from `rehype/katexOverflow.ts`) after `rehype-katex` in the MDX plugin pipeline.
- **The Codex**: Bumped `package.json` version to `0.0.3`; added `tailwindcss`, `autoprefixer`, `postcss`, `@tailwindcss/typography`, `lucide-react`, and `@playwright/test` to devDependencies.

## [0.0.2] - 2026-05-12

### Added

- **The Codex**: New `the-codex/` Next.js/Nextra documentation service providing a centralized financial wiki for Aerarium Saturni.
- **The Codex**: `next.config.mjs` — Nextra wrapper with remark-math → rehype-katex plugin chain; all LaTeX pre-rendered to KaTeX HTML at build time with no client-side JS bundle.
- **The Codex**: MDX content tree with `pages/index.mdx` (landing page) and `pages/finance/black-scholes.mdx` (sample financial article demonstrating inline and block LaTeX).
- **The Codex**: `theme/config.tsx` — Nextra theme configuration; `theme/index.tsx` — custom theme entry point stub for TASK-2 override.
- **The Codex**: `Dockerfile` — multi-stage Docker build (node:20-alpine builder + minimal runner copying `.next/standalone` only).
- **The Codex**: `docker-compose.yml` — service orchestration for `codex` + `nginx` with health-checked `depends_on`.
- **The Codex**: `nginx/subdomain.conf` — Nginx server block for subdomain routing (`docs.aerariumsaturni.com`); `nginx/path-based.conf` — server block for `/wiki` path-based routing.
- **The Codex**: `.lighthouserc.js` — Lighthouse CI assertion enforcing performance score ≥ 0.9.
- **Infrastructure**: `.github/workflows/ci.yml` — CI pipeline with 3-minute build guard (`timeout-minutes: 3`) and `lhci autorun` Lighthouse step.
