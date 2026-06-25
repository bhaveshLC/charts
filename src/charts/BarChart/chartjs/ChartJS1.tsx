import React, { useMemo } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  type ChartOptions,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { type TransformedChartData } from './chartjs_transformedData'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

interface DynamicBarChartProps {
  transformedData: TransformedChartData
  height?: number
}

export const ChartJS1: React.FC<DynamicBarChartProps> = ({
  transformedData,
  height = 560,
}) => {
const [hoveredDatasetIndex, setHoveredDatasetIndex] = React.useState<number | null>(null)

const fadeColor = (color: string, opacity: number) => {
  if (color.startsWith('#')) {
    const hex = color.replace('#', '')

    const r = parseInt(hex.substring(0, 2), 16)
    const g = parseInt(hex.substring(2, 4), 16)
    const b = parseInt(hex.substring(4, 6), 16)

    return `rgba(${r}, ${g}, ${b}, ${opacity})`
  }

  return color
}

  const chartData = useMemo(() => ({
  ...transformedData,
  datasets: transformedData.datasets.map((dataset, index) => ({
    ...dataset,
    backgroundColor:
      hoveredDatasetIndex !== null &&
      hoveredDatasetIndex !== index
        ? fadeColor(dataset.backgroundColor as string, 1)
        : dataset.backgroundColor,

    
  })),
}), [transformedData, hoveredDatasetIndex])


  const options: ChartOptions<'bar'> = useMemo(
    () => ({
      responsive: true,
    maintainAspectRatio: false,

    onHover: (_, elements) => {
      if (elements.length > 0) {
        setHoveredDatasetIndex(elements[0].datasetIndex)
      } else {
        setHoveredDatasetIndex(null)
      }
    },
      plugins: {
        legend: {
          position: 'top' as const,
          display: transformedData.datasets.length > 1,
        },
        title: {
          display: true,
          text: transformedData.title,
          font: { size: 16, weight: 'bold' },
        },
        tooltip: {
          mode: 'index',
          intersect: false,
        },
      },
      scales: {
        x: {
          stacked: transformedData.isStacked,
          display: !transformedData.hideXAxisLabels,
          ticks: transformedData.hideXAxisLabels
            ? { display: false }
            : {
                maxRotation: transformedData.isStacked ? 90 : 65,
                minRotation: transformedData.isStacked ? 45 : 0,
                autoSkip: true,
                autoSkipPadding: transformedData.isStacked ? 20 : 8,
                maxTicksLimit: transformedData.isStacked ? 25 : 60,
              },
        },
        y: {
          stacked: transformedData.isStacked,
          beginAtZero: true,
          title: {
            display: true,
            text: transformedData.yAxisLabel,
          },
        },
      },
    }),
    [transformedData]
  )

  return (
    <div style={{ height: `${height}px`, width: '100%', position: 'relative' }}>
      <Bar data={chartData} options={options} />
    </div>
  )
}
