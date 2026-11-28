import type { TimelineOwnerSeries, TimelinePoint } from '../components/PortfolioPageClient'

export type YMode = 'absolute' | 'normalized'

export interface TimelineTreeNode {
  key: string
  label: string
  // Unambiguous name for legends and tooltips (e.g. "owner › broker"); `label` is the short tree text.
  fullLabel: string
  depth: number
  points: TimelinePoint[]
  children: TimelineTreeNode[]
  // Defaults to true; false marks a grouping row with no checkbox (it never plots a line).
  selectable?: boolean
}

export interface ChartLine {
  key: string
  label: string
  colorIndex: number
  points: { date: string; value: number }[]
}

const KEY_SEPARATOR = '\u001f'

export function nodeKey(...parts: string[]): string {
  /**
   * Builds the stable identity of a tree node.
   *
   * Parts are level-tagged by the caller, e.g. `nodeKey('owner', o)` or
   * `nodeKey('owner', o, 'broker', b)`. The ASCII unit separator is used instead
   * of `|` or `/` because owner and broker names are free text. The level tags
   * keep an owner named like the total node from colliding with TOTAL_KEY. Keys
   * identify a node for selection, colour and tooltip rows, so they must be
   * stable across refetches.
   *
   * Args:
   *   parts: Level tags and names, outermost first.
   *
   * Returns:
   *   The parts joined with the separator.
   */
  return parts.join(KEY_SEPARATOR)
}

export const TOTAL_KEY = nodeKey('total')

export function sumSeries(series: TimelinePoint[][]): TimelinePoint[] {
  /**
   * Adds several daily series into one.
   *
   * `value` and `net_flow` are summed per date. A date missing from a series
   * counts as 0, which is exact because every series is contiguous daily and
   * 0 before its first non-zero-position day.
   *
   * Args:
   *   series: Series to add; each ascending by date.
   *
   * Returns:
   *   The summed series in ascending date order; empty for empty input.
   */
  const byDate = new Map<string, TimelinePoint>()
  for (const points of series) {
    for (const p of points) {
      const acc = byDate.get(p.date)
      if (acc) {
        acc.value += p.value
        acc.net_flow += p.net_flow
      } else {
        byDate.set(p.date, { date: p.date, value: p.value, net_flow: p.net_flow })
      }
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date))
}

export function buildMacroTree(owners: TimelineOwnerSeries[]): TimelineTreeNode[] {
  /**
   * Builds the macro selection tree: Portfolio total > Owner > Broker.
   *
   * The root's points are the per-date sum of the owners' series, computed here
   * because the payload carries no cross-owner total. ETF series are ignored.
   * Backend order is preserved (the engine already returns owners and brokers
   * sorted). A node with empty points is still listed but cannot plot a line.
   * Checking a node plots only that node, never its children.
   *
   * Args:
   *   owners: The `owners` array of the timeline payload.
   *
   * Returns:
   *   A single-element array holding the root, or an empty array when there are no owners.
   */
  if (owners.length === 0) return []
  const ownerNodes: TimelineTreeNode[] = owners.map((o) => ({
    key: nodeKey('owner', o.owner),
    label: o.owner,
    fullLabel: o.owner,
    depth: 1,
    points: o.points,
    children: o.brokers.map((b) => ({
      key: nodeKey('owner', o.owner, 'broker', b.broker_platform),
      label: b.broker_platform,
      fullLabel: `${o.owner} › ${b.broker_platform}`,
      depth: 2,
      points: b.points,
      children: [],
    })),
  }))
  return [
    {
      key: TOTAL_KEY,
      label: 'Portfolio total',
      fullLabel: 'Portfolio total',
      depth: 0,
      points: sumSeries(owners.map((o) => o.points)),
      children: ownerNodes,
    },
  ]
}

export function buildMicroTree(owners: TimelineOwnerSeries[]): TimelineTreeNode[] {
  /**
   * Builds the micro selection tree: Owner > Broker > ETF.
   *
   * Nodes come straight from the payload, with no synthetic root, so depths are
   * 0 (owner), 1 (broker) and 2 (ETF). Owners and brokers are grouping rows
   * (`selectable: false`): only ETF leaves can be checked, so the micro chart
   * plots ETF positions and does not duplicate the macro chart. An ETF is keyed
   * by ISIN, which is unique in the payload (tickers can repeat across
   * listings); the same ETF at two brokers gets two distinct keys. `fullLabel`
   * is "owner › broker › ticker" so legend and tooltip rows stay unambiguous.
   * Owners without ETF series are listed with no children, and an ETF with
   * empty points is listed but plots nothing.
   *
   * Args:
   *   owners: The `owners` array of the timeline payload.
   *
   * Returns:
   *   The owner nodes in backend order; empty when there are no owners.
   */
  return owners.map((o) => ({
    key: nodeKey('owner', o.owner),
    label: o.owner,
    fullLabel: o.owner,
    depth: 0,
    points: o.points,
    selectable: false,
    children: o.brokers.map((b) => ({
      key: nodeKey('owner', o.owner, 'broker', b.broker_platform),
      label: b.broker_platform,
      fullLabel: `${o.owner} › ${b.broker_platform}`,
      depth: 1,
      points: b.points,
      selectable: false,
      children: b.etfs.map((e) => ({
        key: nodeKey('owner', o.owner, 'broker', b.broker_platform, 'etf', e.isin),
        label: e.etf_ticker,
        fullLabel: `${o.owner} › ${b.broker_platform} › ${e.etf_ticker}`,
        depth: 2,
        points: e.points,
        children: [],
      })),
    })),
  }))
}

export function seedMicroSelection(owners: TimelineOwnerSeries[]): Set<string> {
  /**
   * Returns the default micro selection: every ETF leaf.
   *
   * Used once, on the first payload with owners, so the micro chart opens
   * showing all positions. Empty when the payload has no ETF series, in which
   * case nothing is seeded and the empty prompt shows.
   *
   * Args:
   *   owners: The `owners` array of the timeline payload.
   *
   * Returns:
   *   The keys of all ETF leaves, as produced by buildMicroTree.
   */
  const keys = new Set<string>()
  for (const o of owners)
    for (const b of o.brokers)
      for (const e of b.etfs)
        keys.add(nodeKey('owner', o.owner, 'broker', b.broker_platform, 'etf', e.isin))
  return keys
}

export function normalizeSeries(points: TimelinePoint[]): { date: string; value: number }[] {
  /**
   * Converts a value series into flow-adjusted growth in % since its first day.
   *
   * The daily return on day t is `(V_t - F_t) / V_(t-1)`, where V is `value` and
   * F is `net_flow`, so buying or selling shares is not counted as growth. The
   * index starts at 100 on the first point and is multiplied by that return each
   * day; the output is `index - 100`.
   *
   * - If V_(t-1) <= 0 (position fully sold) the return is skipped and the index
   *   carries forward unchanged, so a reopened position continues from the last
   *   index instead of restarting or dividing by zero.
   * - The daily return is floored at 0 as a guard against sells priced above the
   *   carried-forward close, so the index never goes negative. A full sell-out
   *   normally gives a return of about 1 (no growth that day).
   * - Fees are part of `net_flow`, so a buy with a fee registers as a small
   *   negative return on that day.
   *
   * Args:
   *   points: Ascending daily points with `value` and `net_flow`.
   *
   * Returns:
   *   One point per input day with the growth in % as `value`.
   */
  let index = 100
  return points.map((p, i) => {
    if (i > 0) {
      const prev = points[i - 1].value
      if (prev > 0) index *= Math.max(0, (p.value - p.net_flow) / prev)
    }
    return { date: p.date, value: index - 100 }
  })
}

function flatten(nodes: TimelineTreeNode[]): TimelineTreeNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children)])
}

export function buildLines(
  nodes: TimelineTreeNode[],
  checked: ReadonlySet<string>,
  mode: YMode,
): ChartLine[] {
  /**
   * Turns the checked tree nodes into the lines to plot.
   *
   * `colorIndex` is the node's position in the depth-first flattening of the
   * whole tree (checked or not), so a line keeps its colour when other nodes are
   * toggled. Grouping rows (`selectable === false`) take no colour index and
   * never plot, even if their key is checked. Checked keys that are not in the
   * tree are ignored, as are nodes without points. In normalized mode each line
   * goes through normalizeSeries.
   *
   * Args:
   *   nodes: The selection tree from buildMacroTree.
   *   checked: Keys of the checked nodes.
   *   mode: "absolute" (EUR values as returned) or "normalized" (growth in %).
   *
   * Returns:
   *   One ChartLine per checked node that has points, in tree order.
   */
  return flatten(nodes)
    .filter((node) => node.selectable !== false)
    .flatMap((node, colorIndex) => {
    if (!checked.has(node.key) || node.points.length === 0) return []
    const points =
      mode === 'normalized'
        ? normalizeSeries(node.points)
        : node.points.map((p) => ({ date: p.date, value: p.value }))
    return [{ key: node.key, label: node.fullLabel, colorIndex, points }]
  })
}
