## What

We are introducing a **Global Scope Filter** to the primary portfolio summary widget on the **Overview** page. Using left-side checkboxes on the summary card (which displays Owner, Broker, Invested Amount, and Current Value), users can select specific Owners or Brokers to filter their current portfolio data.

- **Snapshot Tab Propagation:** Filtering selections made on the Overview page will act as a master data slicer, automatically applying to all "Snapshot" tabs: **Overview**, **Holdings**, **Sectors**, and **Geography**.
- **Timeline Tab Exemption:** The dedicated **Timeline** tab will explicitly *not* be affected by this Global Scope Filter. The Timeline tab will operate entirely independently with its own Owner > Broker (> ETF) selection trees and Absolute/Normalized toggle to preserve multi-line historical comparisons.

## Why

Currently, analyzing specific portfolio slices (like a single broker account or a specific owner's holdings) requires manually filtering individual views. Implementing a centralized Global Scope Filter allows users to slice their portfolio dataset once on the main dashboard and seamlessly inspect their current asset allocations, sector exposures, and geographic distributions.

By strictly scoping this global filter to the snapshot tabs and exempting the Timeline tab, we align perfectly with the user's mental model. Users can filter to see exactly where their money is *right now* on the snapshot tabs, without accidentally breaking or limiting the historical comparison charts they rely on in the Timeline tab.

## Success Criteria

- **Filter Control UI:** Left-side checkboxes are successfully integrated into the main Overview portfolio summary card for Owner and Broker selections.
- **Cross-Tab Synchronization:** Changing the checkbox selections on the Overview page accurately filters, without a full page reload, the data rendered in the **Holdings**, **Sectors**, and **Geography** tabs.
- **State Persistence:** The selected filter state remains active while the user navigates back and forth between the four interconnected snapshot tabs, including after a visit to the Timeline tab (e.g. Overview → Timeline → Holdings keeps the filter).
- **Timeline Exemption Verified:** When navigating to the **Timeline** tab while a global filter is active, the timeline charts do not inherit the global filter. They remain fully functional using only their own independent selection trees and Absolute/Normalized toggle.
- **Reset Capability:** Users can easily click a "Reset" or "Select All" button to return to the full, unfiltered portfolio view across all interconnected tabs in one click. Reset does not affect Timeline selections.
