import { PALETTE } from '../common/pallete'

// ── Types ────────────────────────────────────────────────────────────────────

interface FlatRow {
  [key: string]: unknown
}

export interface InnerSlice {
  name: string
  value: number
}

export interface OuterSlice {
  name: string
  parent: string
  value: number
  siblingIndex: number
  siblingCount: number
}

export interface TooltipRow {
  name: string
  value: number
  color: string
}

export interface PieChartTransformResult {
  innerData: InnerSlice[]
  outerData: OuterSlice[]
  total: number
  colorMap: Map<string, string>
  outerColorOf: (d: OuterSlice) => string
  childrenOf: Map<string, TooltipRow[]>
}

// ── Constants ─────────────────────────────────────────────────────────────────

const MAX_SLICES = 17
const MAX_TOTAL = 50
const OTHER_LABEL = 'Other'

// ── Helpers ───────────────────────────────────────────────────────────────────

export function normalize(v: unknown): string {
  if (v === null || v === undefined) return '(empty)'
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  return String(v)
}

export function lighten(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16)
  const r = (num >> 16) & 0xff
  const g = (num >> 8) & 0xff
  const b = num & 0xff
  const mix = (c: number) => Math.round(c + (255 - c) * amount)
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`
}

// ── Aggregation ───────────────────────────────────────────────────────────────

function aggregateRows(
  data: FlatRow[],
  dataKey: string,
  hierarchyKeys: string[]
): {
  innerTotals: Map<string, number>
  childMap: Map<string, Map<string, number>>
} {
  const innerTotals = new Map<string, number>()
  const childMap = new Map<string, Map<string, number>>()

  for (const row of data) {
    const parent = normalize(row[hierarchyKeys[0]])
    const value = Number(row[dataKey]) || 0
    innerTotals.set(parent, (innerTotals.get(parent) ?? 0) + value)

    if (hierarchyKeys[1] !== undefined) {
      const child = normalize(row[hierarchyKeys[1]])
      if (!childMap.has(parent)) childMap.set(parent, new Map())
      const cm = childMap.get(parent)!
      cm.set(child, (cm.get(child) ?? 0) + value)
    }
  }

  return { innerTotals, childMap }
}

// ── Slice capping ─────────────────────────────────────────────────────────────

function capInnerSlices(
  allInner: InnerSlice[],
  childMap: Map<string, Map<string, number>>
): InnerSlice[] {
  // Far too many groups — collapse everything into a single "Other"
  if (allInner.length > MAX_TOTAL) {
    const totalValue = allInner.reduce((s, d) => s + d.value, 0)
    const otherChildMap = new Map<string, number>()
    allInner.forEach((d) => otherChildMap.set(d.name, d.value))
    childMap.clear()
    childMap.set(OTHER_LABEL, otherChildMap)
    return [{ name: OTHER_LABEL, value: totalValue }]
  }

  // Over the visual limit — keep top N, bucket the rest
  if (allInner.length > MAX_SLICES) {
    const top = allInner.slice(0, MAX_SLICES)
    const rest = allInner.slice(MAX_SLICES)
    const otherValue = rest.reduce((s, d) => s + d.value, 0)

    const otherChildTotal = rest.reduce((s, r) => {
      const cm = childMap.get(r.name)
      if (!cm) return s
      return s + Array.from(cm.values()).reduce((a, b) => a + b, 0)
    }, 0)

    for (const r of rest) childMap.delete(r.name)

    if (otherChildTotal > 0) {
      childMap.set(OTHER_LABEL, new Map([[OTHER_LABEL, otherChildTotal]]))
    }

    return [...top, { name: OTHER_LABEL, value: otherValue }]
  }

  return allInner
}

// ── Color helpers ─────────────────────────────────────────────────────────────

function buildColorMap(inner: InnerSlice[]): Map<string, string> {
  const cMap = new Map<string, string>()
  inner.forEach((d, i) => {
    cMap.set(
      d.name,
      d.name === OTHER_LABEL ? '#94a3b8' : PALETTE[i % PALETTE.length]
    )
  })
  return cMap
}

function makeOuterColorOf(cMap: Map<string, string>) {
  return (d: OuterSlice): string => {
    const base = cMap.get(d.parent) ?? '#888'
    const lightness =
      d.siblingCount > 1 ? (d.siblingIndex / (d.siblingCount - 1)) * 0.45 : 0
    return lightness > 0 ? lighten(base, lightness) : base
  }
}

// ── Outer slices ──────────────────────────────────────────────────────────────

function buildOuterSlices(
  inner: InnerSlice[],
  childMap: Map<string, Map<string, number>>
): OuterSlice[] {
  return inner.flatMap((p) => {
    const children = childMap.get(p.name)
    if (!children) return []
    const entries = Array.from(children.entries())
    return entries.map(([child, value], idx) => ({
      name: child,
      parent: p.name,
      value,
      siblingIndex: idx,
      siblingCount: entries.length,
    }))
  })
}

// ── Children tooltip map ──────────────────────────────────────────────────────

function buildChildrenOf(
  outer: OuterSlice[],
  outerColorOf: (d: OuterSlice) => string
): Map<string, TooltipRow[]> {
  const childrenOf = new Map<string, TooltipRow[]>()
  for (const o of outer) {
    if (!childrenOf.has(o.parent)) childrenOf.set(o.parent, [])
    childrenOf.get(o.parent)!.push({
      name: o.name,
      value: o.value,
      color: outerColorOf(o),
    })
  }
  return childrenOf
}

// ── Main export ───────────────────────────────────────────────────────────────

export function transformPieChartData(
  data: FlatRow[],
  dataKey: string,
  hierarchyKeys: string[]
): PieChartTransformResult {
  const { innerTotals, childMap } = aggregateRows(data, dataKey, hierarchyKeys)

  const sorted: InnerSlice[] = Array.from(innerTotals.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)

  const inner = capInnerSlices(sorted, childMap)
  const total = inner.reduce((s, d) => s + d.value, 0)

  const colorMap = buildColorMap(inner)
  const outerColorOf = makeOuterColorOf(colorMap)
  const outerData = buildOuterSlices(inner, childMap)
  const childrenOf = buildChildrenOf(outerData, outerColorOf)

  return {
    innerData: inner,
    outerData,
    total,
    colorMap,
    outerColorOf,
    childrenOf,
  }
}
