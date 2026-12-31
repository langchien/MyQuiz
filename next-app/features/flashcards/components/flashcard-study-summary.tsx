'use client'

import Link from 'next/link'
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  HelpCircleIcon,
  RotateCcwIcon,
  SparklesIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { StudySummaryStats } from '../srs'

export interface FlashcardStudySummaryProps {
  title: string
  stats: StudySummaryStats
  updateSrsEnabled: boolean
  backHref: string
  backLabel: string
  onRetryAgainOnly: () => void
  onRestartAll: () => void
}

export function FlashcardStudySummary({
  title,
  stats,
  updateSrsEnabled,
  backHref,
  backLabel,
  onRetryAgainOnly,
  onRestartAll,
}: FlashcardStudySummaryProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Card>
        <CardHeader className="text-center">
          <div className="bg-success/15 text-success mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl">
            <SparklesIcon className="size-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-2xl">Hoàn thành phiên học Flashcard!</CardTitle>
          <CardDescription>{title}</CardDescription>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <Badge variant="secondary" className="tabular-nums">
              {stats.totalUniqueCards} thẻ · {stats.totalReviewsDone} lượt lật
            </Badge>
            <Badge variant="outline">
              {updateSrsEnabled ? 'Đã cập nhật lịch ôn SRS' : 'Chế độ ôn thử (giữ nguyên lịch SRS)'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <Card size="sm" className="bg-muted/30 text-center">
            <CardHeader className="items-center">
              <CardDescription className="text-xs font-medium uppercase">
                Tỷ lệ nhớ ngay ở lượt đầu
              </CardDescription>
              <CardTitle className="text-4xl font-bold tracking-tight tabular-nums">
                {stats.rememberedPercent}%
              </CardTitle>
              <CardDescription className="text-xs">
                {stats.firstGoodCount + stats.firstHardCount} / {stats.totalUniqueCards} thẻ không
                cần lặp lại
              </CardDescription>
            </CardHeader>
          </Card>

          <div className="grid gap-3 sm:grid-cols-3">
            <Card size="sm" className="border-success/30 bg-success/10">
              <CardHeader>
                <CardDescription className="text-success flex items-center gap-1.5 text-xs font-medium">
                  <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                  Đã nhớ (lượt đầu)
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {stats.firstGoodCount}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card size="sm" className="border-warning/30 bg-warning/10">
              <CardHeader>
                <CardDescription className="text-warning flex items-center gap-1.5 text-xs font-medium">
                  <HelpCircleIcon className="size-3.5" aria-hidden="true" />
                  Mơ hồ (lượt đầu)
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {stats.firstHardCount}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card size="sm" className="border-destructive/30 bg-destructive/10">
              <CardHeader>
                <CardDescription className="text-destructive flex items-center gap-1.5 text-xs font-medium">
                  <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                  Chưa nhớ (đã lặp lại)
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {stats.firstAgainCount}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <Button variant="outline" render={<Link href={backHref} />} nativeButton={false}>
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            {backLabel}
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            {stats.againCardIds.length > 0 ? (
              <Button type="button" variant="secondary" onClick={onRetryAgainOnly}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                Ôn lại thẻ Chưa nhớ ({stats.againCardIds.length})
              </Button>
            ) : null}
            <Button type="button" onClick={onRestartAll}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              Học lại toàn bộ ({stats.totalUniqueCards})
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}
