'use client'

import {
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_basic,
  tableFeatures,
} from '@tanstack/react-table'
import Link from 'next/link'
import { BookXIcon, FileTextIcon, ShuffleIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { getAttemptSourceBadgeVariant } from '@/lib/semantic-badges'
import { DEFAULT_STATS_TIMEZONE, type AttemptSourceType, type RecentAttemptItem } from '../schemas'
import { getAttemptSourceLabel } from '../stats-logic'

const attemptDateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: DEFAULT_STATS_TIMEZONE,
})

export const recentAttemptsTableFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: {
    basic: sortFn_basic,
  },
})

const columnHelper = createColumnHelper<typeof recentAttemptsTableFeatures, RecentAttemptItem>()

function formatAttemptDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : attemptDateFormatter.format(date)
}

function toBarPct(count: number, total: number): string {
  if (total <= 0 || count <= 0) return '0%'
  return `${Math.max(0, Math.min(100, (count / total) * 100))}%`
}

function SourceTypeBadge({ sourceType }: { sourceType: AttemptSourceType }) {
  const variant = getAttemptSourceBadgeVariant(sourceType)
  if (sourceType === 'CUSTOM_PRACTICE') {
    return (
      <Badge variant={variant} className="px-1.5 py-0 text-[11px]">
        <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
        {getAttemptSourceLabel(sourceType)}
      </Badge>
    )
  }
  if (sourceType === 'MISTAKE_REVIEW') {
    return (
      <Badge variant={variant} className="px-1.5 py-0 text-[11px]">
        <BookXIcon data-icon="inline-start" aria-hidden="true" />
        {getAttemptSourceLabel(sourceType)}
      </Badge>
    )
  }
  return (
    <Badge variant={variant} className="px-1.5 py-0 text-[11px]">
      <FileTextIcon data-icon="inline-start" aria-hidden="true" />
      {getAttemptSourceLabel(sourceType)}
    </Badge>
  )
}

export function createRecentAttemptColumns() {
  return columnHelper.columns([
    columnHelper.accessor((row) => row.sourceTitle, {
      id: 'sourceTitle',
      enableSorting: false,
      header: 'Nguồn luyện tập',
      cell: ({ row }) => {
        const item = row.original
        const canLinkToSet = Boolean(item.quizSetId && item.quizSetExists)
        const wasDeletedQuizSet = item.sourceType === 'QUIZ_SET' && !canLinkToSet
        const displayTitle = item.sourceTitle

        return (
          <div className="flex max-w-md min-w-52 flex-col gap-1 whitespace-normal">
            <div className="flex flex-wrap items-center gap-1.5">
              <SourceTypeBadge sourceType={item.sourceType} />
              {wasDeletedQuizSet ? (
                <Badge variant="secondary" className="px-1.5 py-0 text-[11px]">
                  Đề đã xóa
                </Badge>
              ) : null}
            </div>
            {canLinkToSet && item.quizSetId ? (
              <Link
                href={`/sets/${item.quizSetId}`}
                className="text-foreground hover:text-brand line-clamp-2 text-sm font-medium underline-offset-4 hover:underline"
              >
                {displayTitle}
              </Link>
            ) : (
              <span className="text-foreground line-clamp-2 text-sm font-medium">
                {displayTitle}
              </span>
            )}
          </div>
        )
      },
    }),
    columnHelper.accessor((row) => Date.parse(row.completedAtIso), {
      id: 'completedAt',
      header: 'Thời điểm',
      sortFn: 'basic',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs tabular-nums">
          {formatAttemptDate(row.original.completedAtIso)}
        </span>
      ),
    }),
    columnHelper.accessor((row) => row.accuracyPercent, {
      id: 'accuracyPercent',
      header: 'Điểm số',
      sortFn: 'basic',
      cell: ({ row }) => {
        const item = row.original
        const correctTotal = item.correctWithoutHintCount + item.correctWithHintCount
        return (
          <div className="flex flex-col gap-0.5 tabular-nums">
            <span className="text-foreground text-sm font-semibold">
              {item.accuracyPercent}%{' '}
              <span className="text-muted-foreground text-xs font-normal">
                ({correctTotal}/{item.totalQuestions})
              </span>
            </span>
            <span className="text-muted-foreground text-[11px]">
              Tự làm: {item.independentAccuracyPercent}%
            </span>
          </div>
        )
      },
    }),
    columnHelper.display({
      id: 'breakdown',
      enableSorting: false,
      header: 'Phân tách 3 nhóm',
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className="flex min-w-44 flex-col gap-1.5">
            <div
              role="img"
              aria-label={`${item.correctWithoutHintCount} đúng hoàn toàn, ${item.correctWithHintCount} đúng có gợi ý, ${item.wrongCount} sai`}
              className="bg-muted flex h-2 w-full overflow-hidden rounded-full"
            >
              {item.correctWithoutHintCount > 0 ? (
                <div
                  className="bg-success h-full"
                  style={{ width: toBarPct(item.correctWithoutHintCount, item.totalQuestions) }}
                />
              ) : null}
              {item.correctWithHintCount > 0 ? (
                <div
                  className="quiz-progress-hint h-full"
                  style={{ width: toBarPct(item.correctWithHintCount, item.totalQuestions) }}
                />
              ) : null}
              {item.wrongCount > 0 ? (
                <div
                  className="bg-destructive h-full"
                  style={{ width: toBarPct(item.wrongCount, item.totalQuestions) }}
                />
              ) : null}
            </div>
            <div className="flex items-center gap-2.5 text-xs tabular-nums">
              <span className="text-success font-medium">Đúng {item.correctWithoutHintCount}</span>
              <span className="text-warning font-medium">Gợi ý {item.correctWithHintCount}</span>
              <span className="text-destructive font-medium">Sai {item.wrongCount}</span>
            </div>
          </div>
        )
      },
    }),
  ])
}
