import { type ChartData, type ChartDataset } from 'chart.js'
import { type ApiData, groupByFirstColumn } from '../../data/mockdata'

export interface TransformedChartData extends ChartData<
  'bar',
  number[],
  string
> {
  isStacked: boolean
  hideXAxisLabels: boolean
  yAxisLabel: string
  title: string
}

export function transformApiDataToChart(
  data: ApiData,
  chartTitle?: string
): TransformedChartData {
  const { columns, rows } = data
  const numColumns = columns.length

  const grouped = groupByFirstColumn(rows, columns)
  const labels = Object.keys(grouped)

  const isMultiLevel = numColumns >= 3
  const isStacked = labels.length > 50
  const hideXAxisLabels = labels.length > 100

  let datasets: ChartDataset<'bar', number[]>[]

  if (!isMultiLevel) {
    // Single level
    const valueCol = columns[1]?.name || ''
    datasets = [
      {
        label: columns[1]?.displayName || 'Count',
        data: labels.map((key) => {
          const group = grouped[key] || []
          return group.length > 0 ? Number(group[0][valueCol] ?? 0) : 0
        }),
        backgroundColor: 'rgba(54, 162, 235, 0.85)',
        borderColor: 'rgba(54, 162, 235, 1)',
        borderWidth: 1,
      },
    ]
  } else {
    // Multi-level (stacked or grouped)
    const secondColName = columns[1].name
    const valueColName = columns[columns.length - 1].name

    const secondLevelKeys = [
      ...new Set(rows.map((r) => String(r[secondColName] ?? ''))),
    ].sort()

    const colors = [
      'rgba(255, 99, 132, 0.85)',
      'rgba(75, 192, 192, 0.85)',
      'rgba(255, 206, 86, 0.85)',
      'rgba(153, 102, 255, 0.85)',
      'rgba(255, 159, 64, 0.85)',
      'rgba(54, 162, 235, 0.85)',
    ]

    datasets = secondLevelKeys.map((key, i) => ({
      label: key,
      data: labels.map((groupKey) => {
        const groupRows = grouped[groupKey] || []
        const match = groupRows.find(
          (r) => String(r[secondColName] ?? '') === key
        )
        return match ? Number(match[valueColName] ?? 0) : 0
      }),
      backgroundColor: colors[i % colors.length],
      borderColor: colors[i % colors.length].replace(/0\.85/, '1'),
      borderWidth: 1,
      stack: isStacked ? 'stack1' : undefined,
    }))
  }

  return {
    labels,
    datasets,
    isStacked,
    hideXAxisLabels,
    yAxisLabel: columns[columns.length - 1]?.displayName || 'Count',
    title: chartTitle || 'Chart',
  }
}
