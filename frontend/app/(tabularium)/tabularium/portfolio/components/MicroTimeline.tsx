'use client'

import { useMemo } from 'react'
import { TimelinePanel } from './TimelinePanel'
import type { TimelineOwnerSeries } from './PortfolioPageClient'
import { buildMicroTree } from '../utils/timelineSeries'
import type { YMode } from '../utils/timelineSeries'

export function MicroTimeline({
  owners,
  checked,
  onToggle,
  mode,
}: {
  owners: TimelineOwnerSeries[]
  checked: ReadonlySet<string>
  onToggle: (key: string) => void
  mode: YMode
}): JSX.Element {
  /**
   * Bottom chart of the Timeline tab: ETF positions in an Owner > Broker > ETF tree.
   *
   * Only ETF leaves are checkable; each plots the value of that owner's position
   * at that broker (absolute mode: contributions raise the line; normalized
   * mode: they are stripped via `net_flow`). Selection state is owned by the
   * parent (the tab body unmounts on tab switches).
   *
   * Args:
   *   owners: The `owners` array of the timeline payload.
   *   checked: Keys of the checked ETF leaves.
   *   onToggle: Called with a node key when its checkbox changes.
   *   mode: Y-axis mode, "absolute" or "normalized".
   *
   * Returns:
   *   The selector and the chart.
   */
  const tree = useMemo(() => buildMicroTree(owners), [owners])

  return (
    <TimelinePanel
      tree={tree}
      checked={checked}
      onToggle={onToggle}
      mode={mode}
      selectorLabel="Micro timeline selection"
      chartLabel="ETF position value over time"
      emptyMessage="Select an ETF position to see its value over time."
    />
  )
}
