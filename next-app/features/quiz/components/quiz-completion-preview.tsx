'use client'

import { CheckCircle2Icon, InfoIcon, LightbulbIcon, RotateCcwIcon, XCircleIcon } from 'lucide-react'
import Link from 'next/link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { QuizSessionSummary } from '../schemas'

export interface QuizCompletionPreviewProps {
  title: string
  summary: QuizSessionSummary
  backHref: string
  onRestart: () => void
}

export function QuizCompletionPreview({
  title,
  summary,
  backHref,
  onRestart,
}: QuizCompletionPreviewProps) {
  const correctTotal = summary.correctWithoutHintCount + summary.correctWithHintCount

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader className="items-center text-center">
        <CardDescription>Hoàn thành phiên luyện tập</CardDescription>
        <CardTitle className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</CardTitle>
        <div className="pt-2">
          <p className="font-heading text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">
            {summary.accuracyPercent}%
          </p>
          <p className="text-muted-foreground mt-1.5 text-sm tabular-nums">
            {correctTotal} / {summary.totalQuestions} câu đúng · Tự làm đúng không gợi ý:{' '}
            {summary.independentAccuracyPercent}%
          </p>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="border-success/30 bg-success/10 flex flex-col gap-1 rounded-2xl border p-4 text-center">
            <div className="text-success flex items-center justify-center gap-1.5 text-xs font-medium">
              <CheckCircle2Icon className="size-4" />
              <span>Đúng hoàn toàn</span>
            </div>
            <p className="text-success text-2xl font-bold tabular-nums">
              {summary.correctWithoutHintCount}
            </p>
          </div>

          <div className="border-warning/30 bg-warning/10 flex flex-col gap-1 rounded-2xl border p-4 text-center">
            <div className="text-warning flex items-center justify-center gap-1.5 text-xs font-medium">
              <LightbulbIcon className="size-4" />
              <span>Đúng có gợi ý</span>
            </div>
            <p className="text-warning text-2xl font-bold tabular-nums">
              {summary.correctWithHintCount}
            </p>
          </div>

          <div className="border-destructive/30 bg-destructive/10 flex flex-col gap-1 rounded-2xl border p-4 text-center">
            <div className="text-destructive flex items-center justify-center gap-1.5 text-xs font-medium">
              <XCircleIcon className="size-4" />
              <span>Làm sai</span>
            </div>
            <p className="text-destructive text-2xl font-bold tabular-nums">{summary.wrongCount}</p>
          </div>
        </div>

        <Alert className="border-border bg-muted/30">
          <InfoIcon className="text-muted-foreground" />
          <AlertTitle>Ghi chú tiến độ M5</AlertTitle>
          <AlertDescription>
            Ở Milestone M5 tiếp theo, màn hình này sẽ được nâng cấp thành Màn hình Tổng kết đầy đủ
            (làm lại chỉ câu sai / câu sai + gợi ý) và tự động lưu lịch sử làm bài.
          </AlertDescription>
        </Alert>
      </CardContent>

      <CardFooter className="border-border flex flex-wrap items-center justify-between gap-3 border-t">
        <Button variant="outline" render={<Link href={backHref} />} nativeButton={false}>
          Quay về bộ đề
        </Button>
        <Button type="button" onClick={onRestart}>
          <RotateCcwIcon data-icon="inline-start" />
          Làm lại phiên mới
        </Button>
      </CardFooter>
    </Card>
  )
}
