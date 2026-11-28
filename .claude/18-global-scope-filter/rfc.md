# \[RFC\] Global Scope Filter — Aerarium Saturni

| Author          | Simone Porreca                                                  |
| :-------------- | :-------------------------------------------------------------- |
| **Project**     | Aerarium Saturni                                                |
| **RFC status**  | Draft (2026-11-28)                                              |
| **GitHub repo** | [Volscente/aerarium-saturni](https://github.com/Volscente/aerarium-saturni) |
| **Milestone**   | 18-global-scope-filter                                          |

### Table of contents

[Motivation](#motivation)

[Objectives](#objectives)

[Scope](#scope)

[Global Scope Filter](#global-scope-filter)

[Tech Stack](#tech-stack)

[FAQs](#faqs)

[Risks & Open Questions](#risks--open-questions)

[References](#references)

---

## Motivation {#motivation}

The Portfolio page shows current-state snapshots (Overview, Holdings, Sectors, Geography), but there is no shared notion of scope across them: the Overview table's row checkboxes only change that table's own Total and Share columns, while Holdings, Geography and Sectors always show look-through exposure for the whole portfolio. Analysing one broker account or one owner therefore means mentally discounting every other view. The look-through figures are computed on the backend with net holdings grouped by ISIN alone, across all owners and brokers, so they cannot be re-sliced in the browser. The solution must scope only the snapshot tabs and leave the Timeline tab, whose multi-line comparison relies on its own controls, untouched. It must stay inside `/tabularium/portfolio` (the Tabularium is limited to three sub-routes) and preserve the Lighthouse performance score ≥ 90.

## Objectives {#objectives}

- **Share one scope across snapshot tabs**: the `(owner, broker)` rows checked on the Overview card form a single scope held in one place and consumed by Overview, Holdings, Geography and Sectors.
- **Compute scoped exposure on the backend**: the three `/portfolio/holdings/*` endpoints accept an optional scope and return look-through exposure, shares and contributions relative to the scoped total only.
- **Update without a page reload**: changing the selection refreshes the Holdings, Geography and Sectors tabs in place, and the persisted selection survives tab switches, including a visit to Timeline.
- **Keep Timeline independent**: with any scope active, the Timeline tab fetches, renders and stores state exactly as today, and a test guards that no scope reaches it.
- **Offer one-click reset**: a "Reset" control restores the full portfolio on all snapshot tabs without touching Timeline selections, while the default page load stays as fast as today (Lighthouse ≥ 90).

## Scope {#scope}

**In-Scope:**

- Owner and Broker selection through left-side checkboxes on the Overview portfolio summary card
- Propagation of the selection to the Holdings, Sectors and Geography snapshot tabs
- Optional owner/broker scoping on the backend Holdings, Geography and Sectors endpoints, so scoped look-through exposure is computed server-side
- Filter state that persists while navigating between the snapshot tabs, including after a visit to the Timeline tab
- A Reset / Select All control that restores the full, unfiltered portfolio across all snapshot tabs in one click

**Out-of-Scope:**

- **Filtering the Timeline tab**: it keeps its own Owner > Broker (> ETF) selection trees and Absolute/Normalized toggle so multi-line historical comparisons are preserved

**Constraints:**

- The Timeline tab must not inherit or be altered by the Global Scope Filter.
- The Tabularium keeps exactly three sub-routes; the filter lives within `/tabularium/portfolio`.
- Lighthouse performance score stays at or above 90 on `/tabularium/portfolio`.

---

# **Global Scope Filter** {#global-scope-filter}

## Approach Overview {#approach-overview}

The scope is the union of the checked `(owner, broker)` rows on the Overview card; checking an owner selects all of that owner's rows. Today that selection lives inside `PortfolioOverviewTable` and is seeded with every row. The design lifts it into `PortfolioPageClient`, which already owns `activeTab` and the Timeline selection state, and passes it down as a controlled prop. The default scope, every row selected, is represented as "no scope", so the initial server-rendered payload is unchanged and the default page load costs nothing extra.

When the user narrows the scope, `PortfolioPageClient` calls a Server Action that requests `GET /portfolio/holdings/exposure`, `/geography` and `/sectors` with the scope as a query parameter, in parallel, and caches the three responses in component state keyed by the scope. Selecting everything again returns to the server-provided props with no fetch. On the backend, the net-holdings CTE shared by the three endpoints gains an optional `(owner, broker_platform)` restriction. Because `total_portfolio_value`, ETF weights and contributions are all derived from that CTE, every percentage becomes relative to the scoped total with no further change to the aggregation. The Timeline tab neither reads the scope nor receives it: `fetchPortfolioTimeline` keeps its current signature and its state stays in `PortfolioPageClient`.

The proposal's stated direction (a shared scope set on Overview and read by the snapshot tabs, with Timeline decoupled) is adopted. It is extended on one point: the proposal left open whether filtering is done in the browser or on the server. Client-side filtering is not viable, since the browser only receives portfolio-wide per-stock totals, so the design scopes on the backend.

### Integration {#integration}

- **`PortfolioOverviewTable`**: becomes controlled (`selected` and `onSelectionChange` props); keeps its sort state, Total footer and Share column, which already respond to the selection. Gains a "Reset" button next to the existing master checkbox.
- **`PortfolioPageClient`**: owns the scope set, the scoped-data cache and its loading/error status; renders a small scope indicator ("Scope: N of M rows") on the four snapshot tabs only, never on Timeline.
- **`ConcentrationAlertBadge`** on the Overview tab and the Holdings `RiskAlertPanel` consume the scoped exposure payload, so they describe the scope the user sees.
- **`routers/portfolio.py`**: `_build_holdings_exposure_query` and `_aggregate_stock_groups` take an optional scope; the three `get_holdings_*` handlers parse it. `GET /portfolio/overview` and `GET /portfolio/timeline` are unchanged.
- **Cache tags**: scoped fetches reuse the existing `holdings-exposure`, `holdings-geography` and `holdings-sectors` tags, so every write path that already revalidates them invalidates all scope variants. No new tag is needed.

## Scope State and Overview Control {#scope-state}

The scope is a set of row keys (the existing `rowKey(row)` of owner and broker). `PortfolioPageClient` initialises it with every key from `overviewData.rows`, and the table reports changes through `onSelectionChange`. After the server refreshes the props following a write, keys that no longer exist are pruned and rows that appear are added to the selection if the previous scope was "all", so a transaction that creates a new broker does not silently exclude it. The Overview tab already recomputes its Total and Share from the selection, so it needs no fetch. An empty selection shows an empty state on the snapshot tabs, not a full-portfolio fallback, and triggers no request.

## Scoped Exposure Endpoints {#scoped-exposure-endpoints}

The three Holdings endpoints accept an optional repeated `scope` query parameter, each value an encoded owner and broker pair. When present, the net-holdings CTE adds a restriction on `(Transaction.owner, Transaction.broker_platform)`, keeping its `GROUP BY isin`. When absent, behaviour and response shape are identical to today. An ETF held only outside the scope drops out of the aggregation; an in-scope ETF without a price is still reported in `skipped_etfs`. Alerts are evaluated against the scoped total, which requires rewording the concentration message from "combined portfolio" to refer to the selected scope; freshness alerts only list in-scope ETFs. Malformed or unknown pairs yield an empty result, not an error.

## Snapshot Data Fetching {#snapshot-data-fetching}

A new Server Action, in the style of `fetchPortfolioTimeline` and `fetchPriceHistory`, returns the three scoped payloads or `{ error }`. `PortfolioPageClient` fetches on scope change in a transition and keeps the previous data dimmed while loading, so tabs never flash empty. Server Actions cannot be aborted, so each request carries an incrementing id and only the latest response is applied. The scoped cache is cleared whenever the server refreshes the page props, mirroring how the Timeline cache is already reset after a write. Errors show an inline notice with a Retry button, like the Timeline tab.

## Timeline Isolation {#timeline-isolation}

The Timeline tab keeps its Owner > Broker (> ETF) trees, Absolute/Normalized toggle and lazy `fetchPortfolioTimeline` call. The scope is never passed to `MacroTimeline`, `MicroTimeline` or the Timeline Server Action, and the scope indicator is hidden on that tab. A frontend test asserts that changing the scope neither triggers a timeline fetch nor alters `macroChecked`, `microChecked` or `yMode`, and a backend test asserts that `GET /portfolio/timeline` does not accept a scope.

## Tech Stack {#tech-stack}

- **Next.js 15 / Server Actions**: scoped fetches follow the established `fetchPortfolioTimeline` pattern and keep `page.tsx` and the default payload unchanged.
- **TypeScript**: shared scope type and the extended `PortfolioPageClient` and `PortfolioOverviewTable` props.
- **Tailwind CSS**: `roman-*` tokens for the Reset control and the scope indicator, consistent with other Portfolio components.
- **Python / FastAPI**: hosts the optional `scope` parameter on the three Holdings endpoints.
- **SQLAlchemy (async)**: the restriction is an extra `WHERE` on the existing net-holdings CTE (tuple `IN`); no new query.
- **PostgreSQL**: existing `transactions` table; no schema change and therefore no Alembic migration.

**Desired / experimental:**

- No new technologies were requested; the existing stack is the baseline.

---

# **FAQs** {#faqs}

**Q: Why not filter the Holdings, Geography and Sectors data in the browser?**

A: The responses are pre-aggregated per stock, country and sector across the whole portfolio. They no longer carry owner or broker, so a scoped view cannot be reconstructed client-side. Shipping per-owner, per-broker data to every load would also grow the default payload and put the Lighthouse budget at risk.

**Q: Why use the union of `(owner, broker)` rows instead of independent Owner and Broker filters?**

A: The Overview card is a list of `(owner, broker)` rows and its checkboxes already work per row. A union keeps one mental model, and any slice (one owner, one broker, or one owner at one broker) can be expressed by checking rows. Independent dimensions would use an intersection and make "owner A at broker X only" impossible without extra controls.

**Q: Why is the default scope "no scope" instead of an explicit list of all rows?**

A: It keeps the initial render identical to today (data from `page.tsx`, no extra request) and means a newly created broker is included automatically until the user narrows the scope.

**Q: Why not move the scope into the URL?**

A: It would make the scope shareable and survive reloads, but it adds navigation and cache-key complexity. The requirement is persistence while moving between tabs, which component state satisfies. It can be added later without changing the backend contract.

**Q: Terminology?**

A:

- Scope → the set of `(owner, broker)` rows currently checked on the Overview card
- Snapshot tabs → Overview, Holdings, Geography and Sectors, which show current state
- Look-through exposure → ETF positions expanded into their underlying stocks, countries and sectors
- CTE → Common Table Expression (the SQL `WITH` subquery that nets holdings per ISIN)

---

## Risks & Open Questions {#risks--open-questions}

| Risk / Question | Likelihood | Mitigation / Answer |
| :-- | :-- | :-- |
| Server round-trip on every selection change feels slower than "instant" and rapid clicks cause out-of-order responses | Medium | Fetch in a transition, keep previous data dimmed, apply only the latest request id; consider a short debounce; measure on real data |
| Scoped percentages are relative to the scope, not the whole portfolio, which may surprise users comparing views | Medium | Label the scope indicator clearly; keep Overview Share semantics unchanged; document in the README |
| Scoped alerts change meaning (a stock can exceed 10% of one broker but not of the portfolio) | Medium | Decided: evaluate against the scoped total and reword the message; open question whether concentration alerts should instead always use the full portfolio |
| Behaviour of an empty selection | Low | Decided: show an empty state and make no request; revisit if it feels like a dead end |
| New scoped cache variants go stale after a write path | Medium | Reuse the existing holdings tags, which every write path already revalidates; clear the client-side scoped cache when server props refresh |
| Users on the Timeline tab assume the scope still applies | Low | Hide the scope indicator there; the tab keeps its own controls; frontend test guards the isolation |
| Lighthouse score regresses on `/tabularium/portfolio` | Low | Default load unchanged; scoped fetches run only after interaction; check with `lhci` |

## References {#references}

- [Portfolio Timeline RFC](../17-portfolio-timeline/rfc.md)
- [Global Scope Filter initiative](./initiative.md)
- [Backend README](../../backend/README.md)
- [Frontend README](../../frontend/README.md)
