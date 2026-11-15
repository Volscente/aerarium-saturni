'use client'

import { useMemo } from 'react'
import { PortfolioTimelineChart, lineColor } from './PortfolioTimelineChart'
import { TimelineTreeSelector } from './TimelineTreeSelector'
import type { TimelineOwnerSeries } from './PortfolioPageClient'
import { buildLines, buildMacroTree } from '../utils/timelineSeries'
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
   * The tree, the lines and the colours are memoized from the payload, the
   * checked keys and the Y-axis mode, so toggling the mode never refetches.
   * The selector sits on the left and the chart on the right, stacked on
   * narrow screens. Selection state is owned by the parent (the tab body
   * unmounts on tab switches), and checked keys absent from the current tree
   * are ignored by `buildLines`.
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
  const lines = useMemo(() => buildLines(tree, checked, mode), [tree, checked, mode])
  const colorIndexByKey = useMemo(() => {
    const map = new Map<string, number>()
    const visit = (nodes: typeof tree) => {
      for (const n of nodes) {
        map.set(n.key, map.size)
        visit(n.children)
      }
    }
    visit(tree)
    return map
  }, [tree])

  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row">
      <div className="md:w-56 md:shrink-0">
        <TimelineTreeSelector
          nodes={tree}
          checked={checked}
          onToggle={onToggle}
          colorOf={(key) => lineColor(colorIndexByKey.get(key) ?? 0)}
          ariaLabel="Macro timeline selection"
        />
      </div>
      <div className="min-w-0 flex-1">
        <PortfolioTimelineChart lines={lines} mode={mode} ariaLabel="Portfolio value over time" />
      </div>
    </div>
  )
}
