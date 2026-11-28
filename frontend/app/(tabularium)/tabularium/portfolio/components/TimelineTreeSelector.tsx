'use client'

import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { TimelineTreeNode } from '../utils/timelineSeries'

export function TimelineTreeSelector({
  nodes,
  checked,
  onToggle,
  colorOf,
  ariaLabel,
}: {
  nodes: TimelineTreeNode[]
  checked: ReadonlySet<string>
  onToggle: (key: string) => void
  colorOf: (key: string) => string
  ariaLabel: string
}): JSX.Element {
  /**
   * Collapsible tree of checkable nodes.
   *
   * Each row has a chevron (expand/collapse), a checkbox (select) and the node
   * label, plus a colour swatch while checked; a node with `selectable === false`
   * is a grouping row and shows only its label. Expanding never changes the
   * selection and checking never changes expansion; checking a parent does not
   * check its children. The chevron is a separate `<button aria-expanded>` and
   * the checkbox a native input inside a `<label>`, so the two never trigger
   * each other. Nested `<ul>` lists are used instead of `role="tree"` to avoid
   * half-implementing the ARIA tree keyboard contract; the native controls
   * keep keyboard access. Expanded keys are local state (cosmetic, reset with
   * the tab); the root and owner nodes (depth < 2) start expanded.
   *
   * Args:
   *   nodes: Root nodes of the tree.
   *   checked: Keys of the checked nodes (state lives in the parent).
   *   onToggle: Called with a node key when its checkbox changes.
   *   colorOf: Maps a node key to the colour of its line.
   *   ariaLabel: Accessible name of the whole tree.
   *
   * Returns:
   *   The nested list.
   */
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const keys = new Set<string>()
    const visit = (list: TimelineTreeNode[]) => {
      for (const n of list) {
        if (n.depth < 2 && n.children.length > 0) keys.add(n.key)
        visit(n.children)
      }
    }
    visit(nodes)
    return keys
  })

  const toggleExpanded = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const renderNodes = (list: TimelineTreeNode[]): JSX.Element => (
    <ul className="space-y-1">
      {list.map((node) => {
        const isOpen = expanded.has(node.key)
        const isChecked = checked.has(node.key)
        return (
          <li key={node.key}>
            <div className="flex items-center gap-1 text-sm text-roman-stone">
              {node.children.length > 0 ? (
                <button
                  type="button"
                  onClick={() => toggleExpanded(node.key)}
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${node.label}`}
                  className="rounded p-0.5 hover:text-roman-gold"
                >
                  {isOpen ? (
                    <ChevronDown aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <ChevronRight aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              ) : (
                <span aria-hidden="true" className="inline-block w-5" />
              )}
              {node.selectable === false ? (
                <span className="font-medium">{node.label}</span>
              ) : (
                <label className="flex cursor-pointer items-center gap-2 hover:text-roman-gold">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggle(node.key)}
                  />
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: isChecked ? colorOf(node.key) : 'transparent' }}
                  />
                  {node.label}
                </label>
              )}
            </div>
            {node.children.length > 0 && isOpen && (
              <div className="ml-5 mt-1">{renderNodes(node.children)}</div>
            )}
          </li>
        )
      })}
    </ul>
  )

  return <nav aria-label={ariaLabel}>{renderNodes(nodes)}</nav>
}
