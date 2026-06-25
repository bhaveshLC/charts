import { cn } from '../../utils'
import type { ManualPayloadEntry } from '../PieChart/PieChartComp2'
import { type ApiData } from '../data/mockdata'

export interface TooltipPayloadEntry {
  dataKey: string
  name: string
  value: number
  fill: string
}

interface CustomTooltipProps {
  active?: boolean
  payload?: ManualPayloadEntry[]
  label?: string
  hoveredSeries?: string | number
  data?: ApiData
  manualPayload?: TooltipPayloadEntry[]
  manualLabel?: string
}

const MAX_VISIBLE_ITEMS = 20
const ITEM_HEIGHT_PX = 22
const MAX_HEIGHT_PX = MAX_VISIBLE_ITEMS * ITEM_HEIGHT_PX

type TooltipItem = {
  dataKey: string
  name: string
  value: number
  fill: string
}

const TooltipRow = ({
  entry,
  hoveredSeries,
  showPercentage,
  total,
  payloadLength,
}: {
  entry: TooltipItem
  hoveredSeries?: string | number
  showPercentage: boolean
  total: number
  payloadLength: number
}) => {
  const percentage =
    showPercentage && total > 0
      ? ((Number(entry.value) / total) * 100).toFixed(1)
      : null

  return (
    <div
      className={`// added py-0.5, removed implicit padding flex items-center justify-between px-2 py-0.5 transition-colors ${hoveredSeries === entry.name && payloadLength > 1 ? 'bg-gray-700' : ''
        }`}
    >
      <div className='flex items-center gap-2'>
        <span
          className='inline-block h-2 w-2 rounded-sm'
          style={{ backgroundColor: entry.fill }}
        />
        <span className='text-sm text-gray-900 dark:text-gray-100'>
          {entry.name}
        </span>
      </div>

      <div className='flex min-w-[90px] items-center justify-end'>
        <span className='w-8 text-right font-medium text-gray-900 tabular-nums dark:text-gray-100'>
          {entry.value}
        </span>

        {percentage && (
          <span className='w-14 text-right text-xs text-gray-900 tabular-nums dark:text-gray-100'>
            ({percentage}%)
          </span>
        )}
      </div>
    </div>
  )
}

const getTotal = (items: TooltipItem[]) =>
  items.reduce((sum, item) => sum + (Number(item.value) || 0), 0)

const CustomTooltip = ({
  active,
  payload,
  hoveredSeries,
  data,
  manualPayload,
  manualLabel,
  label
}: CustomTooltipProps) => {
  const isManual = manualPayload !== undefined

  if (!isManual) {
    if (!active || !payload?.length || !data) return null

    const needsScroll = payload.length > MAX_VISIBLE_ITEMS
    const total = getTotal(payload)

    return (
      <div
        className='rounded-sm bg-gray-500 pb-1 text-sm shadow-md'
        style={{ zIndex: 9999, position: 'relative' }}
      >
        <>

        </>
        <p className='mb-1 p-2 font-medium'>{label ?? data.columns[0].displayName}</p>

        <div
          style={{
            maxHeight: needsScroll ? `${MAX_HEIGHT_PX}px` : undefined,
            overflowY: needsScroll ? 'auto' : undefined,
          }}
        >
          {payload.map((entry) => (
            <TooltipRow
              key={entry.dataKey}
              entry={entry}
              hoveredSeries={hoveredSeries}
              total={total}
              showPercentage={payload.length > 1}
              payloadLength={payload.length}
            />
          ))}
        </div>
      </div>
    )
  }

  if (!manualPayload?.length) return null

  const needsScroll = manualPayload.length > MAX_VISIBLE_ITEMS
  const total = getTotal(manualPayload)

  return (
    <div
      className='rounded-sm bg-gray-500 pb-1 text-sm shadow-md'
      style={{
        zIndex: 9999,
        position: 'relative',
        pointerEvents: 'all',
        maxWidth: '320px',
      }}
    >
      {manualLabel && (
        <p className='mb-1 border-b border-gray-500 p-2 font-medium'>
          {manualLabel}
        </p>
      )}

      <div
        className={cn(
          'overflow-x-hidden',
          needsScroll ? 'overflow-y-auto pb-1' : 'overflow-y-visible'
        )}
        style={{
          maxHeight: needsScroll ? `${MAX_HEIGHT_PX}px` : undefined,
        }}
        onWheel={(e) => e.stopPropagation()}
      >
        {manualPayload.map((entry) => (
          <TooltipRow
            key={entry.dataKey}
            entry={entry}
            hoveredSeries={hoveredSeries}
            total={total}
            showPercentage={manualPayload.length > 1}
            payloadLength={manualPayload.length}
          />
        ))}
      </div>
    </div>
  )
}

export default CustomTooltip
