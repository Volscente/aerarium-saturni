---
title: "Global Scope Filter"               # Short RFC title
project: "Aerarium Saturni"             # Project or repo name
author: "Simone Porreca"
deadline: ""            # YYYY-MM-DD; leave blank to default to 14 days from today
notion-page: ""         # URL of the Notion initiative page; omit row in RFC if blank
github-repo: "Volscente/aerarium-saturni"         # owner/repo (e.g. simone/recipe-app); omit row in RFC if blank
milestone: "18-global-scope-filter"           # GitHub Milestone name; omit row in RFC if blank
tech-stack:
  - "Next.js 15"
  - "TypeScript"
  - "Tailwind CSS"
  - "Python"
  - "FastAPI"
  - "PostgreSQL"
scope-in:
  - "Owner and Broker selection through left-side checkboxes on the Overview portfolio summary card"
  - "Propagation of the selection to the Holdings, Sectors and Geography snapshot tabs"
  - "Optional owner/broker scoping on the backend Holdings, Geography and Sectors endpoints, so scoped look-through exposure is computed server-side"
  - "Filter state that persists while navigating between the snapshot tabs, including after a visit to the Timeline tab"
  - "A Reset / Select All control that restores the full, unfiltered portfolio across all snapshot tabs in one click"
scope-out:
  - "Filtering the Timeline tab: it keeps its own Owner > Broker (> ETF) selection trees and Absolute/Normalized toggle so multi-line historical comparisons are preserved"
context-paths:
  - "backend/README.md"
  - "frontend/README.md"
---

## Problem

Today the Portfolio page shows current-state snapshots (Overview, Holdings, Sectors, Geography), but analysing a specific slice, such as a single broker account or one owner's holdings, requires filtering each view manually. There is no shared notion of "scope" across the snapshot tabs, so a user cannot slice the portfolio once and then inspect asset allocation, sector exposure and geographic distribution for that slice. At the same time, the Timeline tab relies on its own multi-line comparison controls and must not be narrowed by such a scope, or the historical comparison charts would break or mislead.

## Approach direction

Treat the selection made on the Overview summary card as a single, shared scope that the Holdings, Sectors and Geography tabs read from, while the Timeline tab remains explicitly decoupled and keeps its own state. The scope is the union of the checked `(owner, broker)` rows, consistent with how the Overview card's row checkboxes already work; checking an owner selects all of that owner's rows. Because the look-through exposure is currently computed on the backend across all owners and brokers, the scoped data is computed server-side through optional owner/broker parameters on the Holdings, Geography and Sectors endpoints, not by filtering in the browser.

## Success criteria

- Left-side checkboxes for Owner and Broker selection are available on the Overview portfolio summary card.
- Changing the selection accurately filters, without a full page reload, the data shown in the Holdings, Sectors and Geography tabs.
- The selection persists while the user navigates between the four snapshot tabs, and after visiting the Timeline tab.
- With a filter active, the Timeline charts are unaffected and work only through their own selection trees and Absolute/Normalized toggle.
- A "Reset" or "Select All" action returns every snapshot tab to the full, unfiltered portfolio in one click, without touching Timeline selections.

## Constraints

- The Timeline tab must not inherit or be altered by the Global Scope Filter.
- The Tabularium keeps exactly three sub-routes; the filter must live within `/tabularium/portfolio`.
- Lighthouse performance score must stay at or above 90 on `/tabularium/portfolio`.

## Desired tech

No new technologies were requested; the existing stack is the baseline.

## Integration context

The Overview summary card (`PortfolioOverviewTable`) already has per-row checkbox selection, and `PortfolioPageClient` already owns the tab state and the Timeline selection state. The filter should extend these existing pieces and be consumed by the Holdings, Geography and Sectors tabs, which today receive unfiltered look-through data from the portfolio endpoints.

## Known risks / concerns

- Holdings, Geography and Sectors data is aggregated across all owners and brokers (net holdings are grouped by ISIN alone), so scoping needs backend changes. Re-fetching on every selection change may feel slower than "instant" and could affect the Lighthouse budget.
- Percentages (portfolio share, contribution) must be recomputed relative to the scoped total, not the whole portfolio; this needs to be explicit in the RFC.
- Cache invalidation: scoped fetches add cache variants that must stay consistent with the existing `revalidateTag` write-path rules.
- Users on the Timeline tab may assume the filter still applies; the UI should make the exemption clear.
