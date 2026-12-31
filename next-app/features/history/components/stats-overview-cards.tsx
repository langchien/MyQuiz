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
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from '@/components/ui/item'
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
            <CardTitle className="text-2xl tabular-nums">{overview.totalAttempts}</CardTitle>
            <CardAction>
              <span className="bg-info/12 text-info flex size-8 shrink-0 items-center justify-center rounded-xl">
                <ClipboardCheckIcon className="size-4" aria-hidden="true" />
              </span>
            </CardAction>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            {buildSourceBreakdownLabel(overview)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Tổng câu đã luyện</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {overview.totalQuestionsAnswered}
            </CardTitle>
            <CardAction>
              <span className="bg-brand-soft text-brand flex size-8 shrink-0 items-center justify-center rounded-xl">
                <LayersIcon className="size-4" aria-hidden="true" />
              </span>
            </CardAction>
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
            <CardTitle className="text-2xl tabular-nums">
              {overview.independentAccuracyPercent}%
            </CardTitle>
            <CardAction>
              <span className="bg-success/12 text-success flex size-8 shrink-0 items-center justify-center rounded-xl">
                <CheckCircle2Icon className="size-4" aria-hidden="true" />
              </span>
            </CardAction>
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
          <Card className="group-hover:border-brand-border group-hover:bg-brand-soft/35 h-full transition-colors">
            <CardHeader className="pb-2">
              <CardDescription>Kho câu sai hiện tại</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{overview.activeMistakeCount}</CardTitle>
              <CardAction>
                <span
                  className={
                    overview.activeMistakeCount > 0
                      ? 'bg-destructive/12 text-destructive flex size-8 shrink-0 items-center justify-center rounded-xl'
                      : 'bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-xl'
                  }
                >
                  <BookXIcon className="size-4" aria-hidden="true" />
                </span>
              </CardAction>
            </CardHeader>
            <CardContent className="text-muted-foreground flex items-center justify-between gap-2 text-xs tabular-nums">
              <span>
                {overview.activeMistakeCount > 0
                  ? `Đang chờ ôn · ${overview.resolvedMistakeCount} câu đã thuộc`
                  : `Không có câu chờ ôn · ${overview.resolvedMistakeCount} đã thuộc`}
              </span>
              <ArrowRightIcon
                className="group-hover:text-brand size-3.5 shrink-0 transition-colors"
                aria-hidden="true"
              />
            </CardContent>
          </Card>
        </Link>
      </div>

      {overview.totalQuestionsAnswered > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Phân bố 3 nhóm kết quả</CardTitle>
            <CardDescription>
              Tách bạch rõ câu tự làm đúng, câu cần mở gợi ý và câu làm sai (
              {getRangeHintLabel(range)}).
            </CardDescription>
            <CardAction>
              <Badge variant="secondary" className="tabular-nums">
                {overview.totalQuestionsAnswered} lượt trả lời
              </Badge>
            </CardAction>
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
              <Item
                variant="outline"
                size="sm"
                className="border-success/30 bg-success/10 rounded-xl px-4 py-3"
              >
                <ItemMedia variant="icon" className="text-success">
                  <CheckCircle2Icon aria-hidden="true" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="text-success text-xs font-medium">Đúng hoàn toàn</ItemTitle>
                </ItemContent>
                <ItemActions className="text-success items-baseline gap-1.5 tabular-nums">
                  <span className="text-lg font-bold">{overview.correctWithoutHintCount}</span>
                  <span className="text-xs font-medium">
                    ({overview.independentAccuracyPercent}%)
                  </span>
                </ItemActions>
              </Item>

              <Item
                variant="outline"
                size="sm"
                className="border-warning/30 bg-warning/10 rounded-xl px-4 py-3"
              >
                <ItemMedia variant="icon" className="text-warning">
                  <LightbulbIcon aria-hidden="true" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="text-warning text-xs font-medium">Đúng nhờ gợi ý</ItemTitle>
                </ItemContent>
                <ItemActions className="text-warning items-baseline gap-1.5 tabular-nums">
                  <span className="text-lg font-bold">{overview.correctWithHintCount}</span>
                  <span className="text-xs font-medium">({overview.hintRatePercent}%)</span>
                </ItemActions>
              </Item>

              <Item
                variant="outline"
                size="sm"
                className="border-destructive/30 bg-destructive/10 rounded-xl px-4 py-3"
              >
                <ItemMedia variant="icon" className="text-destructive">
                  <XCircleIcon aria-hidden="true" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="text-destructive text-xs font-medium">Làm sai</ItemTitle>
                </ItemContent>
                <ItemActions className="text-destructive items-baseline gap-1.5 tabular-nums">
                  <span className="text-lg font-bold">{overview.wrongCount}</span>
                  <span className="text-xs font-medium">({overview.wrongRatePercent}%)</span>
                </ItemActions>
              </Item>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
