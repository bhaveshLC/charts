import { useEffect, useMemo, useRef, useState } from 'react'
import {
  apiResponse,
  apiResponse3,
  apiResponse4,
  apiResponseCityState,
  apiResponseCompanyIndustry,
  apiResponseMockMetrics,
} from './data/mockdata'
import { DynamicEChart } from './BarChart/echarts/DynamoEchartsBar'
import {
  transformApiDataToEChart,
  type ChartAxesConfig,
  type DynamoChartType,
  type EChartsTransformedData,
} from './BarChart/echarts/transformForEcharts'
import type { QueryState } from '../query.types'

interface ChartDefinition {
  id: string
  type: DynamoChartType
  title: string
  height: number
  data: typeof apiResponse.data
  queryState: QueryState
  axes?: ChartAxesConfig
}

function summarizeQueryState(metricColumnId: string, breakoutColumnIds: string[]): QueryState {
  return {
    dataSourceId: 'demo',
    pipeline: [
      {
        type: 'source',
        stageData: {
          tableId: 'demo-table',
        },
      },
      {
        type: 'summarize',
        stageData: {
          metrics: [{ columnId: metricColumnId, aggregation: 'sum' }],
          breakouts: breakoutColumnIds.map((columnId) => ({ columnId })),
        },
      },
    ],
  }
}

const CHART_DEFINITIONS: ChartDefinition[] = [
  {
    id: 'rating-pie',
    type: 'pie',
    title: 'Ratings Distribution',
    height: 460,
    data: apiResponse.data,
    queryState: summarizeQueryState('count', ['rating']),
  },
  {
    id: 'subscription-bar',
    type: 'bar',
    title: 'Accounts by Source and Subscription',
    height: 340,
    data: apiResponse3.data,
    queryState: summarizeQueryState('count', ['source', 'active_subscription']),
  },
  {
    id: 'state-source-line',
    type: 'line',
    title: 'Users by State and Source',
    height: 360,
    data: apiResponse4.data,
    queryState: summarizeQueryState('col-count', ['col-state', 'col-source']),
  },
  {
    id: 'state-source-rings',
    type: 'pie',
    title: 'State and Source Rings',
    height: 480,
    data: apiResponse4.data,
    queryState: summarizeQueryState('col-count', ['col-state', 'col-source']),
    axes: { maxPieSlicesPerRing: 14 },
  },
  {
    id: 'city-state-bar',
    type: 'bar',
    title: 'City Counts by State',
    height: 380,
    data: apiResponseCityState.data,
    queryState: summarizeQueryState('count', ['city', 'state']),
  },
  {
    id: 'company-revenue-bar',
    type: 'bar',
    title: 'Large Company Revenue Dataset',
    height: 420,
    data: apiResponseCompanyIndustry.data,
    queryState: summarizeQueryState('revenue_millions', ['company']),
  },
  {
    id: 'metrics-rings',
    type: 'pie',
    title: 'Category and Channel Rings',
    height: 480,
    data: apiResponseMockMetrics.data,
    queryState: summarizeQueryState('count', ['category', 'channel']),
    axes: { maxPieSlicesPerRing: 16 },
  },
]

function useVisibleOnce(rootMargin = '480px') {
  const elementRef = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    if (isVisible) return

    const element = elementRef.current
    if (!element) return

    const bounds = element.getBoundingClientRect()
    if (bounds.top < window.innerHeight + 200) {
      setIsVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setIsVisible(true)
        observer.disconnect()
      },
      { rootMargin },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [isVisible, rootMargin])

  return { elementRef, isVisible }
}

function LazyChartCard({ chart, height }: { chart: EChartsTransformedData; height: number }) {
  const { elementRef, isVisible } = useVisibleOnce()

  return (
    <section className="chart-card" ref={elementRef} style={{ minHeight: height + 48 }}>
      {isVisible ? (
        <DynamicEChart chart={chart} height={height} />
      ) : (
        <div className="chart-placeholder" style={{ height }}>
          Loading chart
        </div>
      )}
    </section>
  )
}

function ChartsPage() {
  const charts = useMemo(
    () =>
      CHART_DEFINITIONS.map((definition) => ({
        ...definition,
        chart: transformApiDataToEChart(
          definition.data,
          definition.type,
          definition.title,
          definition.queryState,
          definition.axes,
        ),
      })),
    [],
  )

  return (
    <main className="charts-page">
      <div className="charts-header">
        <h1>Dynamic Charts</h1>
        <p>One dumb ECharts component rendering bar, line, and multi-ring pie charts.</p>
      </div>

      <div className="charts-grid">
        {charts.map(({ id, chart, height }) => (
          <LazyChartCard key={id} chart={chart} height={height} />
        ))}
      </div>
    </main>
  )
}

export default ChartsPage
