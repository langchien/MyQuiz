'use client'

import Link from 'next/link'
import {
  ArrowRightIcon,
  BookXIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  LayersIcon,
  LightbulbIcon,
  XCircleIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { StatsOverviewSummary, StatsTimeRange } from '../schemas'

export interface StatsOverviewCardsProps {
  overview: StatsOverviewSummary
  range: StatsTimeRange
}

function toPercentWidth(count: number, total: number): string {
  if (total <= 0 || count <= 0) return '0%'
  return `${Math.max(0, Math.min(100, (count / total) * 100))}%`
}

function buildSourceBreakdownLabel(overview: StatsOverviewSummary): string {
  const { QUIZ_SET, CUSTOM_PRACTICE, MISTAKE_REVIEW } = overview.attemptsBySource
  const parts: string[] = []
  if (QUIZ_SET > 0) parts.push(`${QUIZ_SET} đề lẻ`)
  if (CUSTOM_PRACTICE > 0) parts.push(`${CUSTOM_PRACTICE} tổng hợp`)
  if (MISTAKE_REVIEW > 0) parts.push(`${MISTAKE_REVIEW} ôn câu sai`)
  return parts.length > 0 ? parts.join(' · ') : 'Chưa có phiên hoàn thành trong kỳ'
}

function getRangeHintLabel(range: StatsTimeRange): string {
  if (range === '7d') return '7 ngày qua'
  if (range === '30d') return '30 ngày qua'
  return 'toàn thời gian'
}

export function StatsOverviewCards({ overview, range }: StatsOverviewCardsProps) {
  const totalCorrect = overview.correctWithoutHintCount + overview.correctWithHintCount
  const avgQuestionsPerAttempt =
    overview.totalAttempts > 0
      ? Math.round((overview.totalQuestionsAnswered / overview.totalAttempts) * 10) / 10
      : 0

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Phiên đã hoàn thành</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl tabular-nums">
              <ClipboardCheckIcon className="text-muted-foreground size-5" aria-hidden="true" />
              <span>{overview.totalAttempts}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            {buildSourceBreakdownLabel(overview)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Tổng câu đã luyện</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl tabular-nums">
              <LayersIcon className="text-muted-foreground size-5" aria-hidden="true" />
              <span>{overview.totalQuestionsAnswered}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs tabular-nums">
            {overview.totalAttempts > 0
              ? `Trung bình ${avgQuestionsPerAttempt} câu/phiên · ${overview.activeStudyDays} ngày học`
              : `Chưa có lượt trả lời (${getRangeHintLabel(range)})`}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Tự làm đúng (không gợi ý)</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl tabular-nums">
              <CheckCircle2Icon className="text-success size-5" aria-hidden="true" />
              <span>{overview.independentAccuracyPercent}%</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs tabular-nums">
            Tổng đúng (gồm gợi ý): {overview.accuracyPercent}% ({totalCorrect}/
            {overview.totalQuestionsAnswered} câu)
          </CardContent>
        </Card>

        <Link
          href="/mistakes"
          className="group focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2"
        >
          <Card className="group-hover:border-foreground/25 group-hover:bg-accent/30 h-full transition-colors">
            <CardHeader className="pb-2">
              <CardDescription>Kho câu sai hiện tại</CardDescription>
              <CardTitle className="flex items-center gap-2 text-2xl tabular-nums">
                <BookXIcon
                  className={
                    overview.activeMistakeCount > 0
                      ? 'text-destructive size-5'
                      : 'text-muted-foreground size-5'
                  }
                  aria-hidden="true"
                />
                <span>{overview.activeMistakeCount}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground flex items-center justify-between gap-2 text-xs tabular-nums">
              <span>
                {overview.activeMistakeCount > 0
                  ? `Đang chờ ôn · ${overview.resolvedMistakeCount} câu đã thuộc`
                  : `Không có câu chờ ôn · ${overview.resolvedMistakeCount} đã thuộc`}
              </span>
              <ArrowRightIcon
                className="group-hover:text-foreground size-3.5 shrink-0 transition-colors"
                aria-hidden="true"
              />
            </CardContent>
          </Card>
        </Link>
      </div>

      {overview.totalQuestionsAnswered > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Phân bố 3 nhóm kết quả</CardTitle>
                <CardDescription>
                  Tách bạch rõ câu tự làm đúng, câu cần mở gợi ý và câu làm sai (
                  {getRangeHintLabel(range)}).
                </CardDescription>
              </div>
              <Badge variant="secondary" className="tabular-nums">
                {overview.totalQuestionsAnswered} lượt trả lời
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div
              role="img"
              aria-label={`Phân bố kết quả: ${overview.correctWithoutHintCount} đúng hoàn toàn (${overview.independentAccuracyPercent}%), ${overview.correctWithHintCount} đúng nhờ gợi ý (${overview.hintRatePercent}%), ${overview.wrongCount} làm sai (${overview.wrongRatePercent}%)`}
              className="bg-muted flex h-3.5 w-full overflow-hidden rounded-full"
            >
              {overview.correctWithoutHintCount > 0 ? (
                <div
                  className="bg-success h-full transition-all"
                  style={{
                    width: toPercentWidth(
                      overview.correctWithoutHintCount,
                      overview.totalQuestionsAnswered,
                    ),
                  }}
                />
              ) : null}
              {overview.correctWithHintCount > 0 ? (
                <div
                  className="quiz-progress-hint h-full transition-all"
                  style={{
                    width: toPercentWidth(
                      overview.correctWithHintCount,
                      overview.totalQuestionsAnswered,
                    ),
                  }}
                />
              ) : null}
              {overview.wrongCount > 0 ? (
                <div
                  className="bg-destructive h-full transition-all"
                  style={{
                    width: toPercentWidth(overview.wrongCount, overview.totalQuestionsAnswered),
                  }}
                />
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="border-success/30 bg-success/10 flex items-center justify-between gap-2 rounded-xl border px-4 py-3">
                <div className="text-success flex items-center gap-2 text-xs font-medium">
                  <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>Đúng hoàn toàn</span>
                </div>
                <div className="text-success flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-lg font-bold">{overview.correctWithoutHintCount}</span>
                  <span className="text-xs font-medium">
                    ({overview.independentAccuracyPercent}%)
                  </span>
                </div>
              </div>

              <div className="border-warning/30 bg-warning/10 flex items-center justify-between gap-2 rounded-xl border px-4 py-3">
                <div className="text-warning flex items-center gap-2 text-xs font-medium">
                  <LightbulbIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span>Đúng nhờ gợi ý</span>
                </div>
                <div className="text-warning flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-lg font-bold">{overview.correctWithHintCount}</span>
                  <span className="text-xs font-medium">({overview.hintRatePercent}%)</span>
                </div>
              </div>

              <div className="border-destructive/30 bg-destructive/10 flex items-center justify-between gap-2 rounded-xl border px-4 py-3">
                <div className="text-destructive flex items-center gap-2 text-xs font-medium">
                  <XCircleIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span>Làm sai</span>
                </div>
                <div className="text-destructive flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-lg font-bold">{overview.wrongCount}</span>
                  <span className="text-xs font-medium">({overview.wrongRatePercent}%)</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
