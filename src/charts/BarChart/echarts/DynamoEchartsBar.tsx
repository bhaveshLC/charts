import { memo, useCallback, useMemo, useState } from 'react'
import type { EChartsOption } from 'echarts'
import ReactECharts from 'echarts-for-react'
import { PALETTE } from '../../common/pallete'
import type { EChartsTransformedData } from './transformForEcharts'

interface DynamicEChartProps {
  chart: EChartsTransformedData
  height?: number
  smooth?: boolean
  showTitle?: boolean
}

const AXIS_TEXT = '#64748b'
const GRID_LINE = '#e2e8f0'

interface PieCenterDatum {
  name: string
  value: number
}

function cartesianOption(
  chart: EChartsTransformedData,
  smooth: boolean,
  showTitle: boolean,
): EChartsOption {
  const isLine = chart.chartType === 'line'
  const hasManyPoints = chart.labels.length > 80
  const hasLegend = chart.datasets.length > 1
  const initialZoomEnd = Math.min(100, Math.max(4, 12000 / Math.max(chart.labels.length, 1)))

  const series: NonNullable<EChartsOption['series']> = chart.datasets.map((dataset) => ({
    name: dataset.label,
    type: isLine ? 'line' : 'bar',
    data: dataset.data,
    stack: chart.isStacked ? 'total' : undefined,
    smooth: isLine ? smooth : undefined,
    showSymbol: isLine ? chart.labels.length <= 70 : undefined,
    symbolSize: 5,
    connectNulls: false,
    sampling: isLine && chart.labels.length > 400 ? 'lttb' : undefined,
    large: !isLine && chart.meta.rowCount > 500,
    largeThreshold: 500,
    progressive: chart.meta.rowCount > 600 ? 300 : 0,
    progressiveThreshold: 600,
    emphasis: { focus: 'series' },
    barMaxWidth: 34,
    lineStyle: isLine ? { width: 2 } : undefined,
    areaStyle:
      isLine && chart.datasets.length === 1
        ? { opacity: 0.12 }
        : undefined,
  }))

  return {
    color: PALETTE,
    animation: chart.meta.rowCount < 750,
    title: showTitle
      ? {
          text: chart.title,
          left: 14,
          top: 10,
          textStyle: { fontSize: 14, fontWeight: 700, color: '#0f172a' },
        }
      : undefined,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: isLine ? 'cross' : 'shadow' },
      confine: true,
      appendToBody: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#ffffff', fontSize: 12 },
      padding: [8, 10],
    },
    legend: hasLegend
      ? {
          type: 'scroll',
          orient: 'vertical',
          top: showTitle ? 52 : 18,
          right: 8,
          bottom: 28,
          itemWidth: 10,
          itemHeight: 10,
          textStyle: { fontSize: 11, color: AXIS_TEXT },
        }
      : undefined,
    grid: {
      left: 12,
      right: hasLegend ? 170 : 18,
      top: showTitle ? 48 : 18,
      bottom: hasManyPoints ? 58 : 38,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: chart.labels,
      name: hasManyPoints ? '' : chart.xAxisLabel,
      nameLocation: 'middle',
      nameGap: hasManyPoints ? 46 : 34,
      boundaryGap: !isLine,
      axisLabel: {
        show: !chart.hideXAxisLabels,
        hideOverlap: true,
        interval: 'auto',
        rotate: chart.labels.length > 16 ? 35 : 0,
        color: AXIS_TEXT,
        fontSize: 11,
      },
      axisLine: { lineStyle: { color: GRID_LINE } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      name: chart.yAxisLabel,
      nameTextStyle: { color: AXIS_TEXT, fontSize: 11, align: 'right' },
      axisLabel: { color: AXIS_TEXT, fontSize: 11 },
      splitLine: { lineStyle: { color: GRID_LINE, type: 'dashed' } },
    },
    dataZoom: hasManyPoints
      ? [
          { type: 'inside', throttle: 80 },
          {
            type: 'slider',
            height: 18,
            bottom: 12,
            start: 0,
            end: initialZoomEnd,
            borderColor: GRID_LINE,
            fillerColor: 'rgba(59, 130, 246, 0.12)',
            handleSize: 12,
          },
        ]
      : undefined,
    series,
  }
}

function pieOption(
  chart: EChartsTransformedData,
  showTitle: boolean,
  centerDatum: PieCenterDatum | null,
): EChartsOption {
  const centerTotal = chart.pieRings[0]?.data.reduce((sum, slice) => sum + slice.value, 0) ?? 0
  const centerValue = centerDatum?.value ?? centerTotal
  const centerLabel = centerDatum?.name ?? chart.yAxisLabel ?? 'Total'
  const ringCount = chart.pieRings.length
  const pieCenter: [string, string] = ['43%', '56%']
  const radiiByRingCount: Record<number, [string, string][]> = {
    1: [['40%', '78%']],
    2: [
      ['26%', '50%'],
      ['56%', '80%'],
    ],
    3: [
      ['18%', '36%'],
      ['42%', '60%'],
      ['66%', '84%'],
    ],
  }
  const pieRadii = radiiByRingCount[Math.min(Math.max(ringCount, 1), 3)]

  return {
    color: PALETTE,
    animation: chart.meta.rowCount < 750,
    title: showTitle
      ? {
          text: chart.title,
          left: 14,
          top: 10,
          textStyle: { fontSize: 14, fontWeight: 700, color: '#0f172a' },
        }
      : undefined,
    tooltip: {
      trigger: 'item',
      confine: true,
      appendToBody: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#ffffff', fontSize: 12 },
      valueFormatter: (value) => Number(value).toLocaleString(),
    },
    legend: {
      type: 'scroll',
      orient: 'vertical',
      right: 8,
      top: showTitle ? 48 : 12,
      bottom: 12,
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { fontSize: 11, color: AXIS_TEXT },
    },
    graphic: [
      {
        type: 'group',
        left: pieCenter[0],
        top: pieCenter[1],
        bounding: 'raw',
        silent: true,
        children: [
          {
            type: 'text',
            left: 'center',
            top: -16,
            style: {
              text: centerValue.toLocaleString(),
              fill: '#0f172a',
              fontSize: 24,
              fontWeight: 700,
              align: 'center',
            },
          },
          {
            type: 'text',
            left: 'center',
            top: 14,
            style: {
              text: centerLabel,
              fill: AXIS_TEXT,
              fontSize: 11,
              align: 'center',
            },
          },
        ],
      },
    ],
    series: chart.pieRings.map((ring, index) => ({
      name: ring.name,
      type: 'pie',
      radius: pieRadii[index] ?? ring.radius,
      center: pieCenter,
      data: ring.data,
      minAngle: 2,
      avoidLabelOverlap: true,
      stillShowZeroSum: false,
      label: {
        show: ring.data.length <= 10,
        formatter: '{b}',
        fontSize: 10,
        color: AXIS_TEXT,
      },
      labelLine: { show: ring.data.length <= 10, length: 8, length2: 6 },
      emphasis: {
        scale: true,
        scaleSize: 4,
        focus: 'self',
      },
    })),
  }
}

function isPieEvent(params: unknown): params is {
  componentType?: string
  seriesType?: string
  name?: unknown
  value?: unknown
} {
  return typeof params === 'object' && params !== null
}

export const DynamicEChart = memo(function DynamicEChart({
  chart,
  height = 320,
  smooth = true,
  showTitle = true,
}: DynamicEChartProps) {
  const [pieCenterDatum, setPieCenterDatum] = useState<PieCenterDatum | null>(null)

  const option = useMemo(
    () =>
      chart.chartType === 'pie'
        ? pieOption(chart, showTitle, pieCenterDatum)
        : cartesianOption(chart, smooth, showTitle),
    [chart, showTitle, smooth, pieCenterDatum],
  )

  const handlePieMouseOver = useCallback((params: unknown) => {
    if (!isPieEvent(params)) return
    if (params.componentType !== 'series' || params.seriesType !== 'pie') return

    const value = Number(params.value)
    if (!Number.isFinite(value)) return

    setPieCenterDatum({
      name: String(params.name ?? ''),
      value,
    })
  }, [])

  const handlePieMouseOut = useCallback(() => {
    setPieCenterDatum(null)
  }, [])

  const onEvents = useMemo(
    () =>
      chart.chartType === 'pie'
        ? {
            mouseover: handlePieMouseOver,
            mouseout: handlePieMouseOut,
            globalout: handlePieMouseOut,
          }
        : undefined,
    [chart.chartType, handlePieMouseOut, handlePieMouseOver],
  )

  return (
    <ReactECharts
      option={option}
      onEvents={onEvents}
      style={{ height, width: '100%' }}
      opts={{ renderer: 'canvas' }}
      notMerge={false}
      lazyUpdate
    />
  )
})

export const DynamoEchartsBar = DynamicEChart
export const DynamoEChartsLine = DynamicEChart
