'use client'

import { useMemo, useRef, useState } from 'react'
import {
  CHART_HEIGHT_PX,
  MARGIN,
  TICK_COUNT,
  makeScales,
  nearestPointIndex,
  useElementWidth,
} from '../../components/chartGeometry'
import type { ChartLine, YMode } from '../utils/timelineSeries'

// Indexed by ChartLine.colorIndex; kept separate from the ETF registry's palette on purpose.
const LINE_COLORS = [
  'var(--color-roman-gold)',
  'var(--color-roman-terracotta)',
  '#3B6EA5',
  '#4E8F5B',
  '#7A5C9E',
  '#2A9D8F',
  '#C77D2E',
  '#D1495B',
  '#6B7A8F',
  '#8AB06B',
]

export function lineColor(colorIndex: number): string {
  return LINE_COLORS[colorIndex % LINE_COLORS.length]
}

const euro = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

export function PortfolioTimelineChart({
  lines,
  mode,
  ariaLabel,
  emptyMessage = 'Select an owner or broker to see its value over time.',
}: {
  lines: ChartLine[]
  mode: YMode
  ariaLabel: string
  emptyMessage?: string
}): JSX.Element {
  /**
   * Fluid SVG multi-line chart of holdings value over time.
   *
   * Rendering is a plain SVG (container width measured by `useElementWidth`)
   * with a pointer-driven crosshair and tooltip, no charting library. The X
   * axis is linear over days with ISO-date ticks; the Y axis is EUR in absolute
   * mode or growth in % in normalized mode, where the domain always contains 0
   * so the baseline is visible. Lines start on different dates and each path is
   * drawn only over its own points; the tooltip shows "—" for a line with no
   * point on the hovered date. One `<path>` is drawn per line, with no
   * downsampling. A single-point line is drawn as a dot. With no lines a prompt
   * is shown instead of the plot.
   *
   * Args:
   *   lines: Lines to plot, each with its colour index (see `lineColor`).
   *   mode: Y-axis mode, used for formatting and the zero baseline.
   *   ariaLabel: Accessible name of the SVG.
   *   emptyMessage: Prompt shown when there are no lines.
   *
   * Returns:
   *   The plot (or the empty prompt) and the legend.
   */
  const containerRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(containerRef, true)
  const [hoverDate, setHoverDate] = useState<string | null>(null)

  const plotWidth = Math.max(width - MARGIN.left - MARGIN.right, 0)
  const plotHeight = CHART_HEIGHT_PX - MARGIN.top - MARGIN.bottom
  const scales = useMemo(
    () =>
      lines.length > 0 && plotWidth > 0
        ? makeScales(lines, plotWidth, plotHeight, { includeZero: mode === 'normalized' })
        : null,
    [lines, plotWidth, plotHeight, mode]
  )
  const allDates = useMemo(
    () => Array.from(new Set(lines.flatMap((l) => l.points.map((p) => p.date)))).sort(),
    [lines]
  )
  const valueByDate = useMemo(
    () => new Map(lines.map((l) => [l.key, new Map(l.points.map((p) => [p.date, p.value]))])),
    [lines]
  )

  const formatValue = (value: number) =>
    mode === 'normalized' ? `${value >= 0 ? '+' : ''}${value.toFixed(1)}%` : euro.format(value)

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!scales || allDates.length === 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    const pointerX = event.clientX - rect.left - MARGIN.left
    setHoverDate(allDates[nearestPointIndex(allDates, pointerX, scales.x)])
  }

  const hoverX = scales && hoverDate ? scales.x(hoverDate) + MARGIN.left : null
  const hoverVisible = hoverDate !== null && allDates.includes(hoverDate)

  return (
    <div>
      <div ref={containerRef} className="relative w-full">
        {lines.length === 0 ? (
          <p className="rounded border border-roman-stone/30 p-6 text-center text-sm text-roman-stone">
            {emptyMessage}
          </p>
        ) : scales ? (
          <>
            <p className="mb-1 text-xs text-roman-stone">
              {mode === 'normalized' ? 'Growth since start (flow-adjusted)' : 'EUR'}
            </p>
            <svg
              width={width}
              height={CHART_HEIGHT_PX}
              role="img"
              aria-label={ariaLabel}
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setHoverDate(null)}
            >
              <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
                {scales.yTicks.map((tick) => (
                  <g key={tick}>
                    <line
                      x1={0}
                      x2={plotWidth}
                      y1={scales.y(tick)}
                      y2={scales.y(tick)}
                      className="stroke-roman-stone/20"
                    />
                    <text
                      x={-8}
                      y={scales.y(tick)}
                      textAnchor="end"
                      dominantBaseline="middle"
                      className="fill-roman-stone text-[10px]"
                    >
                      {formatValue(tick)}
                    </text>
                  </g>
                ))}
                {scales.xTicks.map((tick, i) => (
                  <text
                    key={tick}
                    x={scales.x(tick)}
                    y={plotHeight + 16}
                    textAnchor={i === 0 ? 'start' : i === TICK_COUNT - 1 ? 'end' : 'middle'}
                    className="fill-roman-stone text-[10px]"
                  >
                    {tick}
                  </text>
                ))}
                {lines.map((line) =>
                  line.points.length === 1 ? (
                    <circle
                      key={line.key}
                      cx={scales.x(line.points[0].date)}
                      cy={scales.y(line.points[0].value)}
                      r={3}
                      fill={lineColor(line.colorIndex)}
                    />
                  ) : (
                    <path
                      key={line.key}
                      d={line.points
                        .map(
                          (p, i) =>
                            `${i === 0 ? 'M' : 'L'}${scales.x(p.date).toFixed(1)},${scales.y(p.value).toFixed(1)}`
                        )
                        .join('')}
                      fill="none"
                      stroke={lineColor(line.colorIndex)}
                      strokeWidth={1.5}
                    />
                  )
                )}
                {hoverVisible && hoverDate && (
                  <>
                    <line
                      x1={scales.x(hoverDate)}
                      x2={scales.x(hoverDate)}
                      y1={0}
                      y2={plotHeight}
                      className="stroke-roman-stone/60"
                    />
                    {lines.map((line) => {
                      const value = valueByDate.get(line.key)?.get(hoverDate)
                      return value === undefined ? null : (
                        <circle
                          key={line.key}
                          cx={scales.x(hoverDate)}
                          cy={scales.y(value)}
                          r={3}
                          fill={lineColor(line.colorIndex)}
                        />
                      )
                    })}
                  </>
                )}
              </g>
            </svg>
            {hoverVisible && hoverDate && hoverX !== null && (
              <div
                className="pointer-events-none absolute top-6 z-10 rounded border border-roman-stone/30 bg-white px-2 py-1 text-xs text-roman-stone shadow dark:bg-black"
                style={
                  hoverX > width / 2 ? { right: width - hoverX + 8 } : { left: hoverX + 8 }
                }
              >
                <div className="font-medium">{hoverDate}</div>
                {lines.map((line) => {
                  const value = valueByDate.get(line.key)?.get(hoverDate)
                  return (
                    <div key={line.key} className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: lineColor(line.colorIndex) }}
                      />
                      <span>{line.label}</span>
                      <span className="font-mono">
                        {value === undefined ? '—' : formatValue(value)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        ) : null}
      </div>

      {lines.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-roman-stone">
          {lines.map((line) => (
            <span key={line.key} className="flex items-center gap-2">
              <span
                className="h-0.5 w-4"
                style={{ backgroundColor: lineColor(line.colorIndex) }}
              />
              <span className="font-medium">{line.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
