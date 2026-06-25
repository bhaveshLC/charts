import type { QueryState, SummarizeStageData } from '../../../query.types'
import type { ApiData, Column } from '../../data/mockdata'

export type DynamoChartType = 'bar' | 'line' | 'pie'

export interface DynamoChartDataset {
  label: string
  data: (number | null)[]
}

export interface DynamoPieSlice {
  name: string
  value: number
}

export interface DynamoPieRing {
  name: string
  data: DynamoPieSlice[]
  radius: [string, string]
}

export interface EChartsTransformedData {
  chartType: DynamoChartType
  title: string
  labels: string[]
  datasets: DynamoChartDataset[]
  pieRings: DynamoPieRing[]
  isStacked: boolean
  hideXAxisLabels: boolean
  yAxisLabel: string
  xAxisLabel: string
  meta: {
    rowCount: number
    categoryCount: number
    seriesCount: number
  }
}

export interface ChartAxesConfig {
  categoryKey?: string
  seriesKey?: string
  valueKey?: string
  ringKeys?: string[]
  maxPieSlicesPerRing?: number
}

interface ResolvedAxes {
  categoryKey: string
  seriesKey?: string
  valueKey: string
  ringKeys: string[]
}

const NUMERIC_TYPES = new Set([
  'numeric',
  'integer',
  'bigint',
  'smallint',
  'float',
  'double',
  'decimal',
  'number',
])

const PIE_RADII: [string, string][] = [
  ['18%', '34%'],
  ['40%', '56%'],
  ['62%', '78%'],
]

function normalize(value: unknown): string {
  if (value === null || value === undefined || value === '') return '(empty)'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

function numericValue(value: unknown): number {
  const next = Number(value)
  return Number.isFinite(next) ? next : 0
}

function displayName(columns: Column[], name: string): string {
  return columns.find((column) => column.name === name)?.displayName ?? name
}

function columnNameById(data: ApiData, columnId: string): string {
  const column = data.columns.find((candidate) => candidate.id === columnId)
  if (!column) throw new Error(`Column id "${columnId}" not found.`)
  return column.name
}

function summarizeStage(queryState?: QueryState): SummarizeStageData | undefined {
  const stage = queryState?.pipeline.find(
    (item): item is { type: 'summarize'; stageData: SummarizeStageData } =>
      item.type === 'summarize',
  )

  return stage?.stageData
}

function resolveValueColumn(data: ApiData, axes?: ChartAxesConfig, queryState?: QueryState): string {
  const metric = summarizeStage(queryState)?.metrics[0]
  if (metric) return columnNameById(data, metric.columnId)

  if (axes?.valueKey) return axes.valueKey

  const numericColumns = data.columns.filter((column) =>
    NUMERIC_TYPES.has(column.type.toLowerCase()),
  )

  return (
    numericColumns.find((column) => column.name.toLowerCase() === 'count')?.name ??
    numericColumns.at(-1)?.name ??
    data.columns.at(-1)?.name ??
    ''
  )
}

function resolveAxes(data: ApiData, queryState?: QueryState, axes?: ChartAxesConfig): ResolvedAxes {
  const valueKey = resolveValueColumn(data, axes, queryState)
  const breakouts = summarizeStage(queryState)?.breakouts.map((breakout) =>
    columnNameById(data, breakout.columnId),
  )
  const dimensionColumns = data.columns
    .map((column) => column.name)
    .filter((name) => name !== valueKey)

  const categoryKey = breakouts?.[0] ?? axes?.categoryKey ?? dimensionColumns[0] ?? valueKey
  const seriesKey = breakouts?.[1] ?? axes?.seriesKey ?? dimensionColumns[1]
  const ringKeys = (breakouts ?? axes?.ringKeys ?? dimensionColumns).filter(
    (key, index, allKeys) => key !== valueKey && allKeys.indexOf(key) === index,
  )

  return {
    categoryKey,
    seriesKey,
    valueKey,
    ringKeys: ringKeys.slice(0, 3),
  }
}

function buildCartesianChart(
  data: ApiData,
  chartType: 'bar' | 'line',
  title: string,
  queryState?: QueryState,
  axes?: ChartAxesConfig,
): EChartsTransformedData {
  const { categoryKey, seriesKey, valueKey } = resolveAxes(data, queryState, axes)
  const labels = Array.from(new Set(data.rows.map((row) => normalize(row[categoryKey]))))
  const seriesLabels = seriesKey
    ? Array.from(new Set(data.rows.map((row) => normalize(row[seriesKey]))))
    : [displayName(data.columns, valueKey)]

  const totals = new Map<string, number>()
  for (const row of data.rows) {
    const category = normalize(row[categoryKey])
    const series = seriesKey ? normalize(row[seriesKey]) : displayName(data.columns, valueKey)
    const key = `${category}\u0000${series}`
    totals.set(key, (totals.get(key) ?? 0) + numericValue(row[valueKey]))
  }

  const datasets = seriesLabels.map((series) => ({
    label: series,
    data: labels.map((label) => totals.get(`${label}\u0000${series}`) ?? null),
  }))

  return {
    chartType,
    title,
    labels,
    datasets,
    pieRings: [],
    isStacked: chartType === 'bar' && datasets.length > 1,
    hideXAxisLabels: labels.length > 60,
    yAxisLabel: displayName(data.columns, valueKey),
    xAxisLabel: displayName(data.columns, categoryKey),
    meta: {
      rowCount: data.rows.length,
      categoryCount: labels.length,
      seriesCount: datasets.length,
    },
  }
}

function capSlices(slices: DynamoPieSlice[], limit: number): DynamoPieSlice[] {
  if (slices.length <= limit) return slices

  const visible = slices.slice(0, limit - 1)
  const otherValue = slices.slice(limit - 1).reduce((sum, slice) => sum + slice.value, 0)
  return [...visible, { name: 'Other', value: otherValue }]
}

function buildPieChart(
  data: ApiData,
  title: string,
  queryState?: QueryState,
  axes?: ChartAxesConfig,
): EChartsTransformedData {
  const { valueKey, ringKeys } = resolveAxes(data, queryState, axes)
  const maxPieSlicesPerRing = axes?.maxPieSlicesPerRing ?? 16
  const resolvedRingKeys = ringKeys.length ? ringKeys : [data.columns[0]?.name ?? valueKey]

  const pieRings = resolvedRingKeys.slice(0, 3).map((ringKey, index) => {
    const totals = new Map<string, number>()

    for (const row of data.rows) {
      const label = normalize(row[ringKey])
      totals.set(label, (totals.get(label) ?? 0) + numericValue(row[valueKey]))
    }

    const slices = Array.from(totals.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((left, right) => right.value - left.value)

    return {
      name: displayName(data.columns, ringKey),
      data: capSlices(slices, maxPieSlicesPerRing),
      radius: PIE_RADII[index],
    }
  })

  return {
    chartType: 'pie',
    title,
    labels: [],
    datasets: [],
    pieRings,
    isStacked: false,
    hideXAxisLabels: true,
    yAxisLabel: displayName(data.columns, valueKey),
    xAxisLabel: '',
    meta: {
      rowCount: data.rows.length,
      categoryCount: pieRings[0]?.data.length ?? 0,
      seriesCount: pieRings.length,
    },
  }
}

export function transformApiDataToEChart(
  data: ApiData,
  chartType: DynamoChartType,
  title = 'Chart',
  queryState?: QueryState,
  axes?: ChartAxesConfig,
): EChartsTransformedData {
  if (!data.columns.length || !data.rows.length) {
    return {
      chartType,
      title,
      labels: [],
      datasets: [],
      pieRings: [],
      isStacked: false,
      hideXAxisLabels: false,
      yAxisLabel: '',
      xAxisLabel: '',
      meta: { rowCount: 0, categoryCount: 0, seriesCount: 0 },
    }
  }

  if (chartType === 'pie') return buildPieChart(data, title, queryState, axes)
  return buildCartesianChart(data, chartType, title, queryState, axes)
}

export function transformApiDataToEChartLine(
  data: ApiData,
  queryState: QueryState,
  title = 'Line Chart',
  axes?: ChartAxesConfig,
): EChartsTransformedData {
  return transformApiDataToEChart(data, 'line', title, queryState, axes)
}
