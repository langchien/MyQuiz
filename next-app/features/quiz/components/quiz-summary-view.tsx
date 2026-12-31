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
import type { MistakeSyncSummary } from '@/features/mistakes/schemas'
import {
  DEFAULT_BACK_LABEL,
  type PracticeQuestion,
  type PracticeSourceType,
  type QuizSessionMode,
  type QuizSessionSummary,
  type QuizSummaryReviewItem,
} from '../schemas'
import type { AttemptSaveStatus } from '../use-attempt-history-saver'
import { QuizSummaryReviewList } from './quiz-summary-review-list'

export interface QuizSummaryViewProps {
  title: string
  sourceType?: PracticeSourceType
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
  mistakeSync?: MistakeSyncSummary | null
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

function buildMistakeReviewFeedback(sync: MistakeSyncSummary): {
  title: string
  description: string
  tone: 'success' | 'neutral'
} {
  const stillWrong = sync.addedCount + sync.incrementedCount + sync.reopenedCount
  const detailParts: string[] = []
  if (sync.autoResolvedCount > 0) {
    detailParts.push(`Đã tự động gỡ ${sync.autoResolvedCount} câu làm đúng không gợi ý`)
  }
  if (sync.keptWithHintCount > 0) {
    detailParts.push(`giữ lại ${sync.keptWithHintCount} câu do có xem gợi ý`)
  }
  if (stillWrong > 0) {
    detailParts.push(`${stillWrong} câu làm sai vẫn ở trong kho để ôn tiếp`)
  }

  if (sync.autoResolvedCount > 0) {
    return {
      title: `Đã gỡ ${sync.autoResolvedCount} câu khỏi Kho câu sai`,
      description:
        detailParts.length > 0
          ? `${detailParts.join(' · ')}.`
          : 'Các câu bạn tự trả lời đúng không cần gợi ý đã được đánh dấu đã thuộc.',
      tone: 'success',
    }
  }

  return {
    title: 'Kho câu sai chưa gỡ thêm câu nào',
    description:
      detailParts.length > 0
        ? `${detailParts.join(' · ')}. Hãy làm đúng không dùng gợi ý để hệ thống tự gỡ khỏi kho.`
        : 'Các câu cần trả lời đúng không xem gợi ý để tự động chuyển sang Đã thuộc.',
    tone: 'neutral',
  }
}

function buildCompactMistakeSyncLine(sync: MistakeSyncSummary): string | null {
  const addedOrReopened = sync.addedCount + sync.reopenedCount
  const parts: string[] = []
  if (addedOrReopened > 0) {
    parts.push(`thêm ${addedOrReopened} câu vào Kho câu sai`)
  }
  if (sync.incrementedCount > 0) {
    parts.push(`cập nhật ${sync.incrementedCount} câu sai lại`)
  }
  if (sync.autoResolvedCount > 0) {
    parts.push(`tự gỡ ${sync.autoResolvedCount} câu đã thuộc`)
  }
  if (sync.keptWithHintCount > 0) {
    parts.push(`giữ ${sync.keptWithHintCount} câu trong kho do dùng gợi ý`)
  }
  return parts.length > 0 ? parts.join(' · ') : null
}

export function QuizSummaryView({
  title,
  sourceType = 'QUIZ_SET',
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
  mistakeSync = null,
  onRetrySave,
  onRetryWrong,
  onRetryWrongAndHint,
  onRestartFull,
  onResample,
  onEditQuestion,
}: QuizSummaryViewProps) {
  const correctTotal = summary.correctWithoutHintCount + summary.correctWithHintCount
  const modeLabel = getModeBadgeLabel(mode)
  const mistakeReviewFeedback =
    sourceType === 'MISTAKE_REVIEW' && saveStatus === 'saved' && mistakeSync
      ? buildMistakeReviewFeedback(mistakeSync)
      : null
  const compactMistakeNote =
    sourceType !== 'MISTAKE_REVIEW' && saveStatus === 'saved' && mistakeSync
      ? buildCompactMistakeSyncLine(mistakeSync)
      : null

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
            <Card size="sm" className="border-success/30 bg-success/10 border text-center shadow-none ring-0">
              <CardHeader className="items-center justify-items-center gap-1">
                <CardDescription className="text-success flex items-center justify-center gap-1.5 text-xs font-medium">
                  <CheckCircle2Icon className="size-4" aria-hidden="true" />
                  <span>Đúng hoàn toàn</span>
                </CardDescription>
                <CardTitle className="text-success text-2xl font-bold tabular-nums">
                  {summary.correctWithoutHintCount}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card size="sm" className="border-warning/30 bg-warning/10 border text-center shadow-none ring-0">
              <CardHeader className="items-center justify-items-center gap-1">
                <CardDescription className="text-warning flex items-center justify-center gap-1.5 text-xs font-medium">
                  <LightbulbIcon className="size-4" aria-hidden="true" />
                  <span>Đúng có gợi ý</span>
                </CardDescription>
                <CardTitle className="text-warning text-2xl font-bold tabular-nums">
                  {summary.correctWithHintCount}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card size="sm" className="border-destructive/30 bg-destructive/10 border text-center shadow-none ring-0">
              <CardHeader className="items-center justify-items-center gap-1">
                <CardDescription className="text-destructive flex items-center justify-center gap-1.5 text-xs font-medium">
                  <XCircleIcon className="size-4" aria-hidden="true" />
                  <span>Làm sai</span>
                </CardDescription>
                <CardTitle className="text-destructive text-2xl font-bold tabular-nums">
                  {summary.wrongCount}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          {saveStatus === 'saving' ? (
            <div className="text-muted-foreground flex items-center justify-center gap-2 text-xs">
              <Spinner className="size-3.5" />
              <span>Đang lưu lịch sử...</span>
            </div>
          ) : null}

          {saveStatus === 'saved' ? (
            <div className="flex flex-col items-center gap-2">
              <div className="text-muted-foreground flex items-center justify-center gap-1.5 text-xs">
                <CheckIcon className="size-3.5" />
                <span>Đã lưu lịch sử</span>
              </div>

              {compactMistakeNote ? (
                <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-1.5 text-center text-xs">
                  <span>Kho câu sai: {compactMistakeNote}.</span>
                  <Link
                    href="/mistakes"
                    className="text-foreground hover:text-brand underline underline-offset-4"
                  >
                    Mở Kho câu sai
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          {mistakeReviewFeedback ? (
            <Alert
              variant={mistakeReviewFeedback.tone === 'success' ? 'success' : 'default'}
              className={
                mistakeReviewFeedback.tone !== 'success' ? 'border-border bg-muted/40' : undefined
              }
            >
              {mistakeReviewFeedback.tone === 'success' ? (
                <CheckCircle2Icon />
              ) : (
                <LightbulbIcon className="text-warning" />
              )}
              <AlertTitle>{mistakeReviewFeedback.title}</AlertTitle>
              <AlertDescription>{mistakeReviewFeedback.description}</AlertDescription>
            </Alert>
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
