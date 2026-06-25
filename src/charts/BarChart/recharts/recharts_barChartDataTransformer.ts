import { type ApiResponse } from "../../data/mockdata"

export interface ChartDataItem {
  [key: string]: string | number
}

export interface BarChartTransformResult {
  chartData: ChartDataItem[]
  xAxisKey: string
  barSeries: string[]
  metricColumns: ApiResponse['data']['columns']
}

/**
 * Resolves which columns are metric (numeric) vs dimension (categorical).
 * Mirrors the heuristic used previously inline.
 */
function resolveColumnKinds(columns: ApiResponse['data']['columns']) {
  const metricColumns = columns.filter(
    (col) =>
      col.name === 'count' ||
      col.type === 'numeric' ||
      col.type === 'integer' ||
      col.type === 'bigint'
  )
  const dimensionColumns = columns.filter((col) => !metricColumns.includes(col))
  return { metricColumns, dimensionColumns }
}

/**
 * Single-dimension, single-metric case.
 * e.g. [city, count] → one bar per city.
 */
function transformSingleDimension(
  rows: ApiResponse['data']['rows'],
  metricKey: string
): ChartDataItem[] {
  return rows.map((row) => ({
    ...(row as ChartDataItem),
    [metricKey]: Number(row[metricKey]),
  }))
}

/**
 * Two-dimension, single-metric case — pivot the second dimension into series.
 * e.g. [city, state, count] → one group per city, one bar per state.
 */
function transformPivot(
  rows: ApiResponse['data']['rows'],
  xAxisKey: string,
  pivotKey: string,
  valueKey: string
): { chartData: ChartDataItem[]; barSeries: string[] } {
  const uniquePivotValues = [...new Set(rows.map((r) => String(r[pivotKey])))]

  const groupedData: Record<string, ChartDataItem> = {}
  for (const row of rows) {
    const xVal = String(row[xAxisKey])
    if (!groupedData[xVal]) {
      groupedData[xVal] = { [xAxisKey]: xVal }
    }
    groupedData[xVal][String(row[pivotKey])] = Number(row[valueKey])
  }

  return {
    chartData: Object.values(groupedData),
    barSeries: uniquePivotValues,
  }
}

/**
 * Fallback: treat first column as x-axis, second and third as two explicit series.
 */
function transformFallback(
  rows: ApiResponse['data']['rows'],
  columns: ApiResponse['data']['columns']
): { chartData: ChartDataItem[]; xAxisKey: string; barSeries: string[] } {
  const xAxisKey = columns[0].name
  const series = [columns[1].name, columns[2].name]

  const chartData = rows.map((row) => ({
    [xAxisKey]: String(row[xAxisKey]),
    [series[0]]: Number(row[series[0]] ?? row.count ?? 0),
    [series[1]]: Number(row[series[1]] ?? row.count ?? 0),
  }))

  return { chartData, xAxisKey, barSeries: series }
}

/**
 * Main entry point. Call this outside the render cycle (e.g. in a
 * Web Worker, server action, or top-level useMemo at the page level)
 * so the bar chart component itself stays display-only.
 */
export function transformBarChartData(
  apiResponse: ApiResponse
): BarChartTransformResult {
  const { rows, columns } = apiResponse.data
  const { metricColumns, dimensionColumns } = resolveColumnKinds(columns)

  if (dimensionColumns.length === 0 || metricColumns.length === 0) {
    return { chartData: [], xAxisKey: '', barSeries: [], metricColumns: [] }
  }

  // ── Case 1: single dimension ────────────────────────────────────────────────
  if (dimensionColumns.length === 1) {
    const xAxisKey = dimensionColumns[0].name
    const metricKey = metricColumns[0].name
    return {
      chartData: transformSingleDimension(rows, metricKey),
      xAxisKey,
      barSeries: [metricKey],
      metricColumns,
    }
  }

  // ── Case 2: two dimensions, single metric → pivot ───────────────────────────
  if (dimensionColumns.length === 2 && metricColumns.length === 1) {
    const xAxisKey = dimensionColumns[0].name
    const pivotKey = dimensionColumns[1].name
    const valueKey = metricColumns[0].name
    const { chartData, barSeries } = transformPivot(
      rows,
      xAxisKey,
      pivotKey,
      valueKey
    )
    return { chartData, xAxisKey, barSeries, metricColumns }
  }

  // ── Case 3: fallback ────────────────────────────────────────────────────────
  const { chartData, xAxisKey, barSeries } = transformFallback(rows, columns)
  return { chartData, xAxisKey, barSeries, metricColumns }
}
