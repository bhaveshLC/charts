import React, { useState, useCallback, useRef, useEffect } from 'react'
import {
  PieChart,
  Pie,
  ResponsiveContainer,
  Sector,
  type PieSectorDataItem,
} from 'recharts'
import CustomTooltip from '../components/CustomToolTip'
import { ChartLocation, type ApiData } from '../data/mockdata'
import {
  type PieChartTransformResult,
  type OuterSlice,
  type TooltipRow,
} from './pieChartDataTransformer'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface Column {
  name: string
  displayName: string
  type: string
}

export interface ManualPayloadEntry {
  dataKey: string
  name: string
  value: number
  fill: string
}

interface InnerShapeProps extends PieSectorDataItem {
  payload?: { name: string; value: number }
}

interface HoverState {
  ring: 'inner' | 'outer'
  parentName: string
  childName?: string
  centreValue: number
  tooltipHeader: string
  tooltipRows: TooltipRow[]
  tooltipTotal: number
  x: number
  y: number
}

export interface PieChartProps {
  columns: Column[]
  dataKey: string
  hierarchyKeys: string[]
  transformResult: PieChartTransformResult
  className?: string
  responseData?: ApiData
  size: { width: number; height: number }
  location: ChartLocation
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DynamicPieChart2({
  columns,
  dataKey,
  hierarchyKeys,
  transformResult,
  className = '',
  size,
  location,
}: PieChartProps) {
  const { innerData, outerData, total, colorMap, outerColorOf, childrenOf } =
    transformResult

    // console.log('inner data: ',innerData)
    // console.log('outer data: ', outerData)
    // console.log('total: ', total)
    // console.log('colour map: ', colorMap)
    // console.log('outer colour of: ', outerColorOf)
    // console.log('children of: ', childrenOf)

  const [hover, setHover] = useState<HoverState | null>(null)
  const [hoveredSeriesName, setHoveredSeriesName] = useState<string | number>(
    ''
  )
  const [containerWidth, setContainerWidth] = useState(900)
  const [chartSize, setChartSize] = useState(
    size ?? { width: 500, height: 500 }
  )

  const containerElRef = useRef<HTMLDivElement>(null)

  // ── Resize observer ─────────────────────────────────────────────────────────

  useEffect(() => {
    const el = containerElRef.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0]?.contentRect ?? {
        width: 500,
        height: 500,
      }
      setContainerWidth(width)
      setChartSize({ width, height })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // ── Derived geometry ────────────────────────────────────────────────────────

  const minDim = Math.min(chartSize.width, chartSize.height)
  const innerRingInner = minDim * 0.15
  const innerRingOuter = minDim * 0.3
  const outerRingInner = minDim * 0.31
  const outerRingOuter = minDim * 0.45
  const hasOuter = outerData.length > 0

  // ── Display name lookup ─────────────────────────────────────────────────────

  const displayName = useCallback(
    (key: string) => columns.find((c) => c.name === key)?.displayName ?? key,
    [columns]
  )

  // ── Tooltip positioning ─────────────────────────────────────────────────────

  const coords = useCallback((e: React.MouseEvent) => {
    const rect = containerElRef.current?.getBoundingClientRect()
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) }
  }, [])

  const tooltipLeft = hover ? Math.min(hover.x + 16, containerWidth - 260) : 0
  const tooltipTop = hover ? Math.max(hover.y - 10, 8) : 0

  // ── Centre KPI ──────────────────────────────────────────────────────────────

  const centreValue = hover?.centreValue ?? total
  const centreName = hover
    ? hover.ring === 'outer'
      ? `${hover.parentName} › ${hover.childName}`
      : hover.parentName
    : displayName(dataKey)

  // ── Opacity helpers ─────────────────────────────────────────────────────────

  const innerOpacity = (name: string) => {
    if (!hover) return 1
    if (hover.ring === 'inner') return hover.parentName === name ? 1 : 0.5
    return hover.parentName === name ? 1 : 0.25
  }

  const outerOpacity = (d: OuterSlice) => {
    if (!hover) return 1
    if (hover.ring === 'inner') return 0.5
    return hover.childName === d.name && hover.parentName === d.parent ? 1 : 0.2
  }

  // ── Event handlers ──────────────────────────────────────────────────────────

  const onMouseLeaveChart = useCallback(() => {
    setHover(null)
    setHoveredSeriesName('')
  }, [])

  const onSectorLeave = useCallback(() => {
    setHover(null)
    setHoveredSeriesName('')
  }, [])

  const onInnerEnter = useCallback(
    (_d: unknown, index: number, e: React.MouseEvent) => {
      const slice = innerData[index]
      if (!slice) return
      const { x, y } = coords(e)
      setHoveredSeriesName(slice.name)

      const otherChildren = childrenOf.get(slice.name)
      const tooltipRows =
        otherChildren && otherChildren.length > 0
          ? otherChildren
          : innerData.map((s) => ({
              name: s.name,
              value: s.value,
              color: colorMap.get(s.name)!,
            }))

      setHover({
        ring: 'inner',
        parentName: slice.name,
        centreValue: slice.value,
        tooltipHeader: displayName(hierarchyKeys[0]),
        tooltipRows,
        tooltipTotal: total,
        x,
        y,
      })
    },
    [innerData, colorMap, total, displayName, hierarchyKeys, coords, childrenOf]
  )

  // ── Inner shape renderer ────────────────────────────────────────────────────

  const renderInnerShape = useCallback(
    (props: InnerShapeProps) => {
      const payload = props.payload
      if (!payload) return <Sector {...props} stroke='none' />

      const {
        cx = 0,
        cy = 0,
        innerRadius = 0,
        outerRadius = 0,
        startAngle = 0,
        endAngle = 0,
      } = props

      const midAngle =
        ((Number(startAngle) + Number(endAngle)) / 2) * (Math.PI / 180)
      const labelRadius = (Number(innerRadius) + Number(outerRadius)) / 2
      const lx = Number(cx) + labelRadius * Math.cos(-midAngle)
      const ly = Number(cy) + labelRadius * Math.sin(-midAngle)
      const angularSpan = Math.abs(Number(startAngle) - Number(endAngle))
      const showLabel =
        angularSpan > 8 &&
        location === ChartLocation.Query_Builder &&
        payload.name !== 'Other'
      const rotation = -midAngle * (180 / Math.PI)
      const adjustedRotation =
        rotation > 90 || rotation < -90 ? rotation + 180 : rotation

      const children = childrenOf.get(payload.name) ?? []
      const totalChildValue = children.reduce((s, c) => s + c.value, 0)
      const sliceSpan = Number(endAngle) - Number(startAngle)
      const OUTER_PAD = 0.4

      let cursor = Number(startAngle)
      const outerSectors =
        payload.name !== 'Other'
          ? children.map((child, idx) => {
              const proportion =
                totalChildValue > 0 ? child.value / totalChildValue : 0
              const rawSpan = proportion * sliceSpan
              const padStart = idx === 0 ? 0 : OUTER_PAD / 2
              const padEnd = idx === children.length - 1 ? 0 : OUTER_PAD / 2
              const childStart = cursor + padStart
              const childEnd = cursor + rawSpan - padEnd
              cursor += rawSpan

              const outerSlice: OuterSlice = {
                name: child.name,
                parent: payload.name,
                value: child.value,
                siblingIndex: idx,
                siblingCount: children.length,
              }

              const handleOuterEnter = (e: React.MouseEvent) => {
                const { x, y } = coords(e)
                setHoveredSeriesName(child.name)
                const sibTotal = children.reduce((s, r) => s + r.value, 0)
                setHover({
                  ring: 'outer',
                  parentName: payload.name,
                  childName: child.name,
                  centreValue: child.value,
                  tooltipHeader: payload.name,
                  tooltipRows: children,
                  tooltipTotal: sibTotal,
                  x,
                  y,
                })
              }

              return (
                <Sector
                  key={`${payload.name}-${child.name}-${idx}`}
                  cx={Number(cx)}
                  cy={Number(cy)}
                  innerRadius={outerRingInner}
                  outerRadius={outerRingOuter}
                  startAngle={childStart}
                  endAngle={childEnd}
                  fill={outerColorOf(outerSlice)}
                  opacity={outerOpacity(outerSlice)}
                  stroke='none'
                  onMouseEnter={handleOuterEnter}
                  onMouseLeave={onSectorLeave}
                />
              )
            })
          : []

      return (
        <g>
          <Sector
            {...props}
            fill={colorMap.get(payload.name)!}
            opacity={innerOpacity(payload.name)}
            stroke='none'
          />
          {outerSectors}
          {showLabel && (
            <text
              x={lx}
              y={ly}
              textAnchor='middle'
              dominantBaseline='middle'
              transform={`rotate(${adjustedRotation}, ${lx}, ${ly})`}
              className='pointer-events-none fill-white text-[11px] font-semibold select-none'
            >
              {payload.name}
            </text>
          )}
        </g>
      )
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      childrenOf,
      colorMap,
      coords,
      hover,
      innerOpacity,
      location,
      onSectorLeave,
      outerColorOf,
      outerOpacity,
      outerRingInner,
      outerRingOuter,
    ]
  )

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div
      className='flex w-full flex-row items-center gap-4'
      style={{ height: size.height ?? 500 }}
    >
      {/* ── Left legend ── */}
      <div className='flex max-w-[180px] min-w-[160px] shrink-0 flex-col gap-[6px] pt-2'>
        {innerData.map((slice) => {
          const pct =
            total > 0 ? ((slice.value / total) * 100).toFixed(2) : '0.00'
          const color = colorMap.get(slice.name) ?? '#888'
          const isHovered = hover?.parentName === slice.name

          return (
            <div
              key={slice.name}
              className={`flex cursor-default items-center gap-2 transition-opacity duration-200 ease-in-out ${hover && !isHovered ? 'opacity-40' : 'opacity-100'}`}
            >
              <span
                className='h-2.5 w-2.5 flex-shrink-0 rounded-full'
                style={{ backgroundColor: color }}
              />
              <span
                className={`flex-grow text-xs whitespace-nowrap transition-colors ${isHovered ? 'font-bold text-slate-900 dark:text-slate-100' : 'font-normal text-slate-700 dark:text-slate-200'}`}
              >
                {slice.name}
              </span>
              <span className='text-xs whitespace-nowrap text-slate-500 dark:text-slate-400'>
                {pct}%
              </span>
            </div>
          )
        })}
      </div>

      {/* ── Chart section ── */}
      <section
        ref={containerElRef}
        onMouseLeave={onMouseLeaveChart}
        aria-label='custom pie chart'
        className={`relative min-w-0 ${className}`}
        style={{
          height: size.height ?? 500,
          width: size.width ?? 500,
          minWidth: Math.max(size.width ?? 500, 320),
          minHeight: Math.max(size.height ?? 500, 320),
          position: 'relative',
        }}
      >
        <ResponsiveContainer
          width='100%'
          height='100%'
          initialDimension={{
            width: Math.max(size.width ?? 500, 400),
            height: Math.max(size.height ?? 500, 400),
          }}
        >
          <PieChart onMouseLeave={onMouseLeaveChart}>
            <Pie
              data={innerData}
              dataKey='value'
              nameKey='name'
              cx='50%'
              cy='50%'
              innerRadius={innerRingInner}
              outerRadius={hasOuter ? innerRingOuter : minDim * 0.42}
              paddingAngle={1}
              startAngle={90}
              endAngle={-270}
              stroke='none'
              onMouseEnter={onInnerEnter}
              onMouseLeave={onSectorLeave}
              labelLine={false}
              isAnimationActive={false}
              className='cursor-pointer'
              shape={renderInnerShape}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* ── Centre KPI ── */}
        <div
          className='pointer-events-none absolute flex flex-col items-center justify-center'
          style={{
            left: '50%',
            top: '51%',
            transform: 'translate(-50%, -50%)',
            width: innerRingInner * 2,
          }}
        >
          <strong className='text-[28px] leading-none font-bold tracking-[-0.02em] transition-all duration-200 ease-in-out'>
            {centreValue.toLocaleString()}
          </strong>
          <span className='mt-1.5 max-w-[28%] text-center text-xs leading-[1.3] break-words text-slate-500 transition-all duration-200 ease-in-out'>
            {centreName === 'Count'
              ? 'Total'
              : centreName.length > 6
                ? `${centreName.slice(0, 6)}...`
                : centreName}
          </span>
        </div>

        {/* ── Tooltip ── */}
        {hover &&
          (() => {
            const manualPayload: ManualPayloadEntry[] = hover.tooltipRows.map(
              (row) => ({
                dataKey: row.name,
                name: row.name,
                value: row.value,
                fill: row.color,
              })
            )

            return (
              <div
                role='tooltip'
                className='pointer-events-none absolute z-20 animate-[fadeIn_0.15s_ease]'
                style={{ top: tooltipTop, left: tooltipLeft }}
              >
                <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}`}</style>
                <CustomTooltip
                  manualPayload={manualPayload}
                  manualLabel={hover.tooltipHeader}
                  hoveredSeries={hoveredSeriesName}
                />
              </div>
            )
          })()}
      </section>
    </div>
  )
}
