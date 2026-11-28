'use client'

import { useMemo } from 'react'
import { TimelinePanel } from './TimelinePanel'
import type { TimelineOwnerSeries } from './PortfolioPageClient'
import { buildMacroTree } from '../utils/timelineSeries'
import type { YMode } from '../utils/timelineSeries'

export function MacroTimeline({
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
   * Top chart of the Timeline tab: Portfolio total > Owner > Broker.
   *
   * Builds the macro tree from the payload and renders it through
   * `TimelinePanel`, which owns the lines, colours and layout. Selection state
   * is owned by the parent (the tab body unmounts on tab switches).
   *
   * Args:
   *   owners: The `owners` array of the timeline payload.
   *   checked: Keys of the checked tree nodes.
   *   onToggle: Called with a node key when its checkbox changes.
   *   mode: Y-axis mode, "absolute" or "normalized".
   *
   * Returns:
   *   The selector and the chart.
   */
  const tree = useMemo(() => buildMacroTree(owners), [owners])

  return (
    <TimelinePanel
      tree={tree}
      checked={checked}
      onToggle={onToggle}
      mode={mode}
      selectorLabel="Macro timeline selection"
      chartLabel="Portfolio value over time"
      emptyMessage="Select an owner or broker to see its value over time."
    />
  )
}
