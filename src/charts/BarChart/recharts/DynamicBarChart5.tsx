import type { ApiResponse, ChartLocation } from '../../data/mockdata'
import type { BarChartTransformResult } from './recharts_barChartDataTransformer'

interface Props {
  apiResponse: ApiResponse
  transformResult: BarChartTransformResult
  size?: { width: number; height: number }
  location: ChartLocation
}

function DynamicBarChart5({ transformResult, size = { width: 500, height: 400 } }: Props) {
  return (
    <div
      style={{
        width: size.width,
        height: size.height,
        display: 'grid',
        placeItems: 'center',
        color: '#64748b',
        fontSize: 13,
      }}
    >
      Recharts bar chart archived. Use the ECharts DynamicEChart component.
      {transformResult.chartData.length === 0 ? ' No data available.' : ''}
    </div>
  )
}

export default DynamicBarChart5
