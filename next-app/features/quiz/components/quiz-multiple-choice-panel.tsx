'use client'

import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CheckIcon,
  CheckSquareIcon,
  XCircleIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getOptionLetter, type QuestionFeedbackModel } from '../engine'
import type { AnswerRecord, PracticeQuestion } from '../schemas'

export interface QuizMultipleChoicePanelProps {
  question: PracticeQuestion
  answer: AnswerRecord | undefined
  feedback: QuestionFeedbackModel | null
  pendingOptionIds: readonly string[]
  onToggleOption: (optionId: string) => void
  onSubmit: () => void
}

function buildResultSummaryText(feedback: QuestionFeedbackModel): string {
  const parts: string[] = [
    `Chọn đúng ${feedback.selectedCorrectCount}/${feedback.totalCorrectCount} đáp án đúng`,
  ]
  if (feedback.wrongSelectedCount > 0) {
    parts.push(`chọn nhầm ${feedback.wrongSelectedCount} phương án sai`)
  }
  if (feedback.missedCorrectCount > 0) {
    parts.push(`bỏ sót ${feedback.missedCorrectCount} đáp án đúng`)
  }
  return parts.join(' · ')
}

export function QuizMultipleChoicePanel({
  question,
  answer,
  feedback,
  pendingOptionIds,
  onToggleOption,
  onSubmit,
}: QuizMultipleChoicePanelProps) {
  if (!answer) {
    const pendingSet = new Set(pendingOptionIds)
    const selectedCount = pendingOptionIds.length

    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            Chọn tất cả phương án đúng rồi bấm <strong>Kiểm tra đáp án</strong>.
          </span>
          <Badge variant="outline" className="tabular-nums">
            Đã chọn {selectedCount}/{question.options.length}
          </Badge>
        </div>

        <div className="flex flex-col gap-2.5">
          {question.options.map((option, index) => {
            const letter = getOptionLetter(index)
            const isSelected = pendingSet.has(option.id)

            return (
              <Button
                key={option.id}
                type="button"
                variant="outline"
                aria-pressed={isSelected}
                onClick={() => onToggleOption(option.id)}
                className={cn(
                  'h-auto min-h-12 w-full justify-start gap-3 rounded-2xl px-4 py-3 text-left whitespace-normal transition-colors',
                  isSelected
                    ? 'border-primary bg-primary/10 hover:bg-primary/15'
                    : 'hover:border-primary/50 hover:bg-muted/40',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                    isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background',
                  )}
                >
                  {isSelected ? <CheckIcon className="size-3.5" /> : null}
                </span>

                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold',
                    isSelected
                      ? 'border-primary/40 bg-primary/15 text-primary'
                      : 'border-border bg-muted text-foreground',
                  )}
                >
                  {letter}
                </span>

                <div className="min-w-0 flex-1">
                  <MarkdownContent content={option.text} compact />
                </div>
              </Button>
            )
          })}
        </div>

        <div className="flex items-center justify-end pt-1">
          <Button type="button" disabled={selectedCount === 0} onClick={onSubmit}>
            <CheckSquareIcon data-icon="inline-start" aria-hidden="true" />
            Kiểm tra đáp án{selectedCount > 0 ? ` (${selectedCount})` : ''}
          </Button>
        </div>
      </div>
    )
  }

  const optionFeedbacks = feedback?.optionFeedbacks ?? []

  return (
    <div className="flex flex-col gap-3">
      {feedback ? (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium',
            feedback.isCorrect
              ? 'border-success/40 bg-success/10 text-success'
              : 'border-destructive/40 bg-destructive/10 text-destructive',
          )}
        >
          <span>{buildResultSummaryText(feedback)}</span>
          <span className="text-muted-foreground font-normal">
            {feedback.isCorrect ? 'Khớp hoàn toàn' : 'Cần chọn đủ và chính xác mọi đáp án đúng'}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col gap-2.5">
        {optionFeedbacks.map((item) => {
          const isCorrectSelected = item.status === 'correct_selected'
          const isWrongSelected = item.status === 'wrong_selected'
          const isMissedCorrect = item.status === 'missed_correct'
          const isNeutral = item.status === 'neutral_unselected'

          let explanationHeading: string | null = null
          let explanationFallback = ''
          if (isCorrectSelected) {
            explanationHeading = 'Vì sao phương án này đúng'
            explanationFallback = 'Phương án này chưa có giải thích riêng.'
          } else if (isWrongSelected) {
            explanationHeading = 'Vì sao phương án bạn chọn chưa đúng'
            explanationFallback = 'Phương án này chưa có giải thích riêng.'
          } else if (isMissedCorrect) {
            explanationHeading = 'Vì sao đáp án bạn bỏ sót này là đúng'
            explanationFallback = 'Đáp án đúng này chưa có giải thích riêng.'
          }

          return (
            <div
              key={item.option.id}
              className={cn(
                'flex flex-col gap-2.5 rounded-2xl border px-4 py-3 transition-colors',
                isCorrectSelected && 'border-success/60 bg-success/10',
                isWrongSelected && 'border-destructive/60 bg-destructive/10',
                isMissedCorrect && 'border-warning/60 bg-warning/10 border-dashed',
                isNeutral && 'border-border bg-muted/20 opacity-75',
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold',
                    isCorrectSelected && 'bg-success text-success-foreground',
                    isWrongSelected && 'bg-destructive text-destructive-foreground',
                    isMissedCorrect && 'bg-warning text-warning-foreground',
                    isNeutral && 'border-border bg-muted text-muted-foreground border',
                  )}
                >
                  {item.letter}
                </span>

                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isCorrectSelected ? (
                      <Badge className="bg-success/15 text-success border-success/30 border">
                        <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                        Đã chọn · Chính xác
                      </Badge>
                    ) : null}
                    {isWrongSelected ? (
                      <Badge variant="destructive">
                        <XCircleIcon data-icon="inline-start" aria-hidden="true" />
                        Đã chọn · Chưa đúng
                      </Badge>
                    ) : null}
                    {isMissedCorrect ? (
                      <Badge className="bg-warning/15 text-warning border-warning/40 border">
                        <AlertCircleIcon data-icon="inline-start" aria-hidden="true" />
                        Đáp án đúng (bạn bỏ sót)
                      </Badge>
                    ) : null}
                  </div>

                  <MarkdownContent content={item.option.text} compact />
                </div>

                {isCorrectSelected ? (
                  <CheckCircle2Icon
                    className="text-success mt-0.5 size-5 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
                {isWrongSelected ? (
                  <XCircleIcon
                    className="text-destructive mt-0.5 size-5 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
                {isMissedCorrect ? (
                  <AlertCircleIcon
                    className="text-warning mt-0.5 size-5 shrink-0"
                    aria-hidden="true"
                  />
                ) : null}
              </div>

              {explanationHeading ? (
                <div
                  className={cn(
                    'border-t pt-2.5 pl-10 text-sm',
                    isCorrectSelected && 'border-success/25',
                    isWrongSelected && 'border-destructive/25',
                    isMissedCorrect && 'border-warning/30',
                  )}
                >
                  <p
                    className={cn(
                      'mb-1 text-xs font-semibold',
                      isCorrectSelected && 'text-success',
                      isWrongSelected && 'text-destructive',
                      isMissedCorrect && 'text-warning',
                    )}
                  >
                    {explanationHeading}
                  </p>
                  {item.explanationText ? (
                    <MarkdownContent content={item.explanationText} compact />
                  ) : (
                    <p className="text-muted-foreground text-xs italic">{explanationFallback}</p>
                  )}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
