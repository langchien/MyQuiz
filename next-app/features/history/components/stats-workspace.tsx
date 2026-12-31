'use client'

import { useRouter } from 'next/navigation'
import * as React from 'react'
import { AlertCircleIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { LearningStatsData, StatsSourceFilter, StatsTimeRange } from '../schemas'
import { buildStatsUrl } from '../stats-logic'
import { StatsActivityChart } from './stats-activity-chart'
import { StatsEmptyState } from './stats-empty-state'
import { StatsOverviewCards } from './stats-overview-cards'
import { StatsRecentAttemptsTable } from './stats-recent-attempts-table'
import { StatsWeaknessSection } from './stats-weakness-section'

export interface StatsWorkspaceProps {
  data: LearningStatsData
  initialSourceFilter: StatsSourceFilter
  initialQuery: string
}

const TIME_RANGE_OPTIONS: ReadonlyArray<{ value: StatsTimeRange; label: string }> = [
  { value: 'all', label: 'Toàn thời gian' },
  { value: '30d', label: '30 ngày' },
  { value: '7d', label: '7 ngày' },
]

export function StatsWorkspace({ data, initialSourceFilter, initialQuery }: StatsWorkspaceProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const handleRangeChange = (nextValue: string) => {
    const nextRange: StatsTimeRange =
      nextValue === '7d' || nextValue === '30d' || nextValue === 'all' ? nextValue : 'all'
    if (nextRange === data.range) return
    startTransition(() => {
      router.replace(buildStatsUrl({ range: nextRange }), { scroll: false })
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Thống kê học tập</h1>
          <p className="text-muted-foreground max-w-2xl text-sm lg:text-base">
            Tổng hợp trực quan từ lịch sử làm bài và Kho câu sai giúp bạn nhìn nhanh điểm yếu cần ưu
            tiên ôn tập.
          </p>
        </div>

        {data.ok && data.hasAnyHistoryEver ? (
          <div className="flex items-center gap-2">
            {isPending ? <Spinner className="text-muted-foreground" /> : null}
            <ToggleGroup
              value={[data.range]}
              onValueChange={(values) => {
                const next = values[0]
                if (next) handleRangeChange(next)
              }}
              variant="outline"
              size="sm"
              aria-label="Khoảng thời gian thống kê"
            >
              {TIME_RANGE_OPTIONS.map((option) => (
                <ToggleGroupItem key={option.value} value={option.value}>
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        ) : null}
      </section>

      {!data.ok ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Chưa thể tải thống kê học tập</AlertTitle>
          <AlertDescription>
            {data.error ?? 'Hãy kiểm tra kết nối PostgreSQL rồi thử tải lại trang.'}
          </AlertDescription>
        </Alert>
      ) : !data.hasAnyHistoryEver ? (
        <div className="flex flex-col gap-6">
          {data.overview.activeMistakeCount > 0 ? (
            <StatsOverviewCards overview={data.overview} range={data.range} />
          ) : null}
          <StatsEmptyState variant="no_history_ever" range={data.range} />
        </div>
      ) : data.overview.totalAttempts === 0 ? (
        <div className="flex flex-col gap-6">
          <StatsOverviewCards overview={data.overview} range={data.range} />
          <StatsEmptyState
            variant="empty_in_range"
            range={data.range}
            onShowAllTime={() => handleRangeChange('all')}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <StatsOverviewCards overview={data.overview} range={data.range} />

          <StatsActivityChart points={data.dailyActivity} />

          <StatsWeaknessSection
            weakQuizSets={data.weakQuizSets}
            weakTags={data.weakTags}
            range={data.range}
          />

          <StatsRecentAttemptsTable
            key={data.range}
            attempts={data.recentAttempts}
            totalAttemptsInRange={data.overview.totalAttempts}
            truncated={data.recentAttemptsTruncated}
            initialSourceFilter={initialSourceFilter}
            initialQuery={initialQuery}
          />
        </div>
      )}
    </div>
  )
}
