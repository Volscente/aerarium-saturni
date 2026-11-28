'use client'

import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

export const CHART_HEIGHT_PX = 320
export const MARGIN = { top: 12, right: 12, bottom: 24, left: 56 }
export const TICK_COUNT = 5
const MS_PER_DAY = 86_400_000

export interface ScalePoint {
  date: string
  value: number
}

export interface Scales {
  x: (date: string) => number
  y: (value: number) => number
  xTicks: string[]
  yTicks: number[]
}

export function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / MS_PER_DAY)
}

export function dayToDate(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10)
}

export function makeScales(
  lines: { points: ScalePoint[] }[],
  width: number,
  height: number,
  options: { includeZero?: boolean } = {},
): Scales {
  /**
   * Builds the linear scales that map dates and values into the plot box.
   *
   * X is linear over day numbers across all lines (so gaps such as weekends
   * stay proportional); Y is linear over the value range padded by 5%. A single
   * date or a flat series would collapse a domain to zero width, so those get
   * a small artificial span and the line is not drawn on an axis.
   *
   * Args:
   *   lines: Lines to plot; must contain at least one point.
   *   width: Plot box width in pixels (excluding margins).
   *   height: Plot box height in pixels (excluding margins).
   *   options: `includeZero` widens the Y domain to contain 0 so a baseline is
   *     visible (used by normalized growth charts); off by default.
   *
   * Returns:
   *   x/y mapping functions plus evenly spaced tick positions (dates, values).
   */
  const days = lines.flatMap((l) => l.points.map((p) => dayNumber(p.date)))
  const values = lines.flatMap((l) => l.points.map((p) => p.value))
  let dayMin = Math.min(...days)
  let dayMax = Math.max(...days)
  if (dayMin === dayMax) {
    dayMin -= 1
    dayMax += 1
  }
  let valueMin = Math.min(...values)
  let valueMax = Math.max(...values)
  if (options.includeZero) {
    valueMin = Math.min(valueMin, 0)
    valueMax = Math.max(valueMax, 0)
  }
  if (valueMin === valueMax) {
    valueMin *= 0.99
    valueMax *= 1.01
  }
  if (valueMin === valueMax) {
    // Both were 0 (flat series at zero): the multiplication above cannot widen it.
    valueMin = -1
    valueMax = 1
  }
  const pad = (valueMax - valueMin) * 0.05
  valueMin -= pad
  valueMax += pad

  const ticks = (min: number, max: number) =>
    Array.from({ length: TICK_COUNT }, (_, i) => min + ((max - min) * i) / (TICK_COUNT - 1))

  return {
    x: (date) => ((dayNumber(date) - dayMin) / (dayMax - dayMin)) * width,
    y: (value) => height - ((value - valueMin) / (valueMax - valueMin)) * height,
    xTicks: ticks(dayMin, dayMax).map((d) => dayToDate(Math.round(d))),
    yTicks: ticks(valueMin, valueMax),
  }
}

export function nearestPointIndex(
  dates: string[],
  pointerX: number,
  x: (date: string) => number,
): number {
  /**
   * Finds the date closest to the pointer, for the hover crosshair.
   *
   * Binary search over the ascending date axis for the first date at or right of
   * the pointer, then picks whichever neighbour is nearer.
   *
   * Args:
   *   dates: Ascending, de-duplicated dates of all plotted points.
   *   pointerX: Pointer x position in plot-box pixels.
   *   x: Date-to-pixel scale from makeScales.
   *
   * Returns:
   *   Index into `dates` of the nearest date.
   */
  let lo = 0
  let hi = dates.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (x(dates[mid]) < pointerX) lo = mid + 1
    else hi = mid
  }
  if (lo > 0 && pointerX - x(dates[lo - 1]) < x(dates[lo]) - pointerX) return lo - 1
  return lo
}

export function useElementWidth(ref: RefObject<HTMLElement>, active: boolean): number {
  /**
   * Tracks the content width of an element with a ResizeObserver.
   *
   * Args:
   *   ref: Ref of the element to measure.
   *   active: Whether the element is currently rendered; the observer is
   *     re-attached when this changes, because the element mounts and unmounts
   *     with the plot box.
   *
   * Returns:
   *   The latest measured content width in pixels (0 before the first measurement).
   */
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) setWidth(entry.contentRect.width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, active])
  return width
}
