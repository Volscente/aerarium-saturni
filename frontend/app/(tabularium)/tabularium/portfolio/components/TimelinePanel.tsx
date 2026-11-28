'use client'

import { useMemo } from 'react'
import { PortfolioTimelineChart, lineColor } from './PortfolioTimelineChart'
import { TimelineTreeSelector } from './TimelineTreeSelector'
import { buildLines } from '../utils/timelineSeries'
import type { TimelineTreeNode, YMode } from '../utils/timelineSeries'

export function TimelinePanel({
  tree,
  checked,
  onToggle,
  mode,
  selectorLabel,
  chartLabel,
  emptyMessage,
}: {
  tree: TimelineTreeNode[]
  checked: ReadonlySet<string>
  onToggle: (key: string) => void
  mode: YMode
  selectorLabel: string
  chartLabel: string
  emptyMessage: string
}): JSX.Element {
  /**
   * Selector and chart of one timeline block, shared by the macro and micro charts.
   *
   * The lines and the colours are memoized from the tree, the checked keys and
   * the Y-axis mode, so toggling the mode never refetches. The colour index
   * matches `buildLines`: the position among selectable nodes in depth-first
   * order, so a swatch always has the colour of its line. The selector sits on
   * the left and the chart on the right, stacked on narrow screens. Selection
   * state is owned by the parent (the tab body unmounts on tab switches), and
   * checked keys absent from the tree are ignored by `buildLines`.
   *
   * Args:
   *   tree: Selection tree built by `buildMacroTree` or `buildMicroTree`.
   *   checked: Keys of the checked tree nodes.
   *   onToggle: Called with a node key when its checkbox changes.
   *   mode: Y-axis mode, "absolute" or "normalized".
   *   selectorLabel: Accessible name of the tree selector.
   *   chartLabel: Accessible name of the chart.
   *   emptyMessage: Prompt shown when nothing is checked.
   *
   * Returns:
   *   The selector and the chart.
   */
  const lines = useMemo(() => buildLines(tree, checked, mode), [tree, checked, mode])
  const colorIndexByKey = useMemo(() => {
    const map = new Map<string, number>()
    const visit = (nodes: TimelineTreeNode[]) => {
      for (const n of nodes) {
        if (n.selectable !== false) map.set(n.key, map.size)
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
          ariaLabel={selectorLabel}
        />
      </div>
      <div className="min-w-0 flex-1">
        <PortfolioTimelineChart
          lines={lines}
          mode={mode}
          ariaLabel={chartLabel}
          emptyMessage={emptyMessage}
        />
      </div>
    </div>
  )
}
