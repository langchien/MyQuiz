'use client'

import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  CheckIcon,
  LightbulbIcon,
  RotateCcwIcon,
  ShuffleIcon,
  XCircleIcon,
} from 'lucide-react'
import Link from 'next/link'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Spinner } from '@/components/ui/spinner'
import {
  DEFAULT_BACK_LABEL,
  type PracticeQuestion,
  type QuizSessionMode,
  type QuizSessionSummary,
  type QuizSummaryReviewItem,
} from '../schemas'
import type { AttemptSaveStatus } from '../use-attempt-history-saver'
import { QuizSummaryReviewList } from './quiz-summary-review-list'

export interface QuizSummaryViewProps {
  title: string
  mode: QuizSessionMode
  summary: QuizSessionSummary
  reviewItems: readonly QuizSummaryReviewItem[]
  wrongRetryCount: number
  wrongAndHintRetryCount: number
  totalSetQuestionCount: number
  backHref: string
  backLabel?: string
  saveStatus: AttemptSaveStatus
  saveError: string | null
  onRetrySave: () => void
  onRetryWrong: () => void
  onRetryWrongAndHint: () => void
  onRestartFull: () => void
  onResample?: () => void
  onEditQuestion?: (question: PracticeQuestion) => void
}

function getModeBadgeLabel(mode: QuizSessionMode): string | null {
  if (mode === 'wrong_only') return 'Làm lại câu sai'
  if (mode === 'wrong_and_hint') return 'Làm lại sai + gợi ý'
  return null
}

function toPercentWidth(count: number, total: number): string {
  if (total <= 0 || count <= 0) return '0%'
  return `${Math.max(0, Math.min(100, (count / total) * 100))}%`
}

export function QuizSummaryView({
  title,
  mode,
  summary,
  reviewItems,
  wrongRetryCount,
  wrongAndHintRetryCount,
  totalSetQuestionCount,
  backHref,
  backLabel = DEFAULT_BACK_LABEL,
  saveStatus,
  saveError,
  onRetrySave,
  onRetryWrong,
  onRetryWrongAndHint,
  onRestartFull,
  onResample,
  onEditQuestion,
}: QuizSummaryViewProps) {
  const correctTotal = summary.correctWithoutHintCount + summary.correctWithHintCount
  const modeLabel = getModeBadgeLabel(mode)

  return (
    <div className="flex w-full flex-col gap-6">
      <Card className="mx-auto w-full max-w-3xl">
        <CardHeader className="items-center text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <CardDescription>Hoàn thành phiên luyện tập</CardDescription>
            {modeLabel ? <Badge variant="secondary">{modeLabel}</Badge> : null}
          </div>
          <CardTitle className="text-xl font-semibold tracking-tight sm:text-2xl">
            {title}
          </CardTitle>

          <div className="pt-2">
            <p className="font-heading text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">
              {summary.accuracyPercent}%
            </p>
            <p className="text-foreground mt-1.5 text-sm font-medium tabular-nums">
              {correctTotal} / {summary.totalQuestions} câu đúng
            </p>
            <p className="text-muted-foreground mt-1 text-xs tabular-nums sm:text-sm">
              Tự làm đúng không gợi ý: {summary.independentAccuracyPercent}% (
              {summary.correctWithoutHintCount}/{summary.totalQuestions} câu)
            </p>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div
              role="img"
              aria-label={`Phân bố kết quả: ${summary.correctWithoutHintCount} đúng hoàn toàn, ${summary.correctWithHintCount} đúng có gợi ý, ${summary.wrongCount} làm sai`}
              className="bg-muted flex h-3 w-full overflow-hidden rounded-full"
            >
              {summary.correctWithoutHintCount > 0 ? (
                <div
                  className="bg-success h-full transition-all"
                  style={{
                    width: toPercentWidth(summary.correctWithoutHintCount, summary.totalQuestions),
                  }}
                />
              ) : null}
              {summary.correctWithHintCount > 0 ? (
                <div
                  className="quiz-progress-hint h-full transition-all"
                  style={{
                    width: toPercentWidth(summary.correctWithHintCount, summary.totalQuestions),
                  }}
                />
              ) : null}
              {summary.wrongCount > 0 ? (
                <div
                  className="bg-destructive h-full transition-all"
                  style={{
                    width: toPercentWidth(summary.wrongCount, summary.totalQuestions),
                  }}
                />
              ) : null}
            </div>
          </div>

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
              <p className="text-destructive text-2xl font-bold tabular-nums">
                {summary.wrongCount}
              </p>
            </div>
          </div>

          {saveStatus === 'saving' ? (
            <div className="text-muted-foreground flex items-center justify-center gap-2 text-xs">
              <Spinner className="size-3.5" />
              <span>Đang lưu lịch sử...</span>
            </div>
          ) : null}

          {saveStatus === 'saved' ? (
            <div className="text-muted-foreground flex items-center justify-center gap-1.5 text-xs">
              <CheckIcon className="size-3.5" />
              <span>Đã lưu lịch sử</span>
            </div>
          ) : null}

          {saveStatus === 'error' ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Chưa lưu được lịch sử</AlertTitle>
              <AlertDescription>{saveError ?? 'Đã xảy ra lỗi khi lưu kết quả.'}</AlertDescription>
              <AlertAction>
                <Button type="button" variant="outline" size="sm" onClick={onRetrySave}>
                  Thử lưu lại
                </Button>
              </AlertAction>
            </Alert>
          ) : null}
        </CardContent>

        <CardFooter className="border-border flex flex-col gap-3 border-t">
          <div className="flex w-full flex-wrap items-center justify-center gap-2.5 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={wrongRetryCount === 0}
              onClick={onRetryWrong}
              className="tabular-nums"
            >
              Chỉ làm lại câu sai ({wrongRetryCount})
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={wrongAndHintRetryCount === 0}
              onClick={onRetryWrongAndHint}
              className="tabular-nums"
            >
              Làm lại câu sai + câu đã xem gợi ý ({wrongAndHintRetryCount})
            </Button>
            <Button type="button" onClick={onRestartFull} className="tabular-nums">
              <RotateCcwIcon data-icon="inline-start" />
              Làm lại toàn bộ ({totalSetQuestionCount})
            </Button>
            {onResample ? (
              <Button type="button" variant="secondary" onClick={onResample}>
                <ShuffleIcon data-icon="inline-start" />
                Rút bộ câu mới
              </Button>
            ) : null}
          </div>

          <div className="flex w-full justify-center sm:justify-start">
            <Button variant="ghost" render={<Link href={backHref} />} nativeButton={false}>
              <ArrowLeftIcon data-icon="inline-start" />
              {backLabel}
            </Button>
          </div>
        </CardFooter>
      </Card>

      <QuizSummaryReviewList items={reviewItems} onEditQuestion={onEditQuestion} />
    </div>
  )
}
