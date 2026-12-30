'use client'

import { CheckCircle2Icon, XCircleIcon } from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { QuestionFeedbackModel } from '../engine'
import type { AnswerRecord, PracticeOption } from '../schemas'

export interface QuizOptionItemProps {
  option: PracticeOption
  letter: string
  answer: AnswerRecord | undefined
  feedback: QuestionFeedbackModel | null
  onSelect: (optionId: string) => void
}

export function QuizOptionItem({
  option,
  letter,
  answer,
  feedback,
  onSelect,
}: QuizOptionItemProps) {
  if (!answer) {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => onSelect(option.id)}
        className="hover:border-primary/50 hover:bg-muted/40 h-auto min-h-12 w-full justify-start gap-3 rounded-2xl px-4 py-3 text-left whitespace-normal"
      >
        <span className="border-border bg-muted text-foreground flex size-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold">
          {letter}
        </span>
        <div className="min-w-0 flex-1">
          <MarkdownContent content={option.text} compact />
        </div>
      </Button>
    )
  }

  const isSelected = answer.selectedOptionIds.includes(option.id)
  const isCorrect = option.isCorrect
  const isWrongSelection = isSelected && !isCorrect

  let explanationHeading: string | null = null
  let explanationText: string | null = null
  let explanationFallback = ''

  if (isSelected && isCorrect) {
    explanationHeading = 'Vì sao phương án này đúng'
    explanationText = feedback?.selectedExplanationText ?? null
    explanationFallback = 'Phương án này chưa có giải thích riêng.'
  } else if (isWrongSelection) {
    explanationHeading = 'Vì sao phương án bạn chọn chưa đúng'
    explanationText = feedback?.selectedExplanationText ?? null
    explanationFallback = 'Phương án này chưa có giải thích riêng.'
  } else if (isCorrect) {
    explanationHeading = 'Vì sao đáp án đúng là đúng'
    explanationText = feedback?.correctExplanationText ?? null
    explanationFallback = 'Đáp án đúng này chưa có giải thích riêng.'
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-2.5 rounded-2xl border px-4 py-3 transition-colors',
        isCorrect && 'border-success/60 bg-success/10',
        isWrongSelection && 'border-destructive/60 bg-destructive/10',
        !isCorrect && !isWrongSelection && 'border-border bg-muted/20 opacity-75',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex size-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold',
            isCorrect && 'bg-success text-success-foreground',
            isWrongSelection && 'bg-destructive text-destructive-foreground',
            !isCorrect &&
              !isWrongSelection &&
              'border-border bg-muted text-muted-foreground border',
          )}
        >
          {letter}
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {isCorrect ? (
              <Badge className="bg-success/15 text-success border-success/30 border">
                <CheckCircle2Icon data-icon="inline-start" />
                {isSelected ? 'Chính xác' : 'Đáp án đúng'}
              </Badge>
            ) : null}
            {isWrongSelection ? (
              <Badge variant="destructive">
                <XCircleIcon data-icon="inline-start" />
                Lựa chọn của bạn — Chưa đúng
              </Badge>
            ) : null}
          </div>

          <MarkdownContent content={option.text} compact />
        </div>

        {isCorrect ? (
          <CheckCircle2Icon className="text-success mt-0.5 size-5 shrink-0" aria-hidden="true" />
        ) : null}
        {isWrongSelection ? (
          <XCircleIcon className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden="true" />
        ) : null}
      </div>

      {explanationHeading ? (
        <div
          className={cn(
            'border-t pt-2.5 pl-10 text-sm',
            isCorrect ? 'border-success/25' : 'border-destructive/25',
          )}
        >
          <p
            className={cn(
              'mb-1 text-xs font-semibold',
              isCorrect ? 'text-success' : 'text-destructive',
            )}
          >
            {explanationHeading}
          </p>
          {explanationText ? (
            <MarkdownContent content={explanationText} compact />
          ) : (
            <p className="text-muted-foreground text-xs italic">{explanationFallback}</p>
          )}
        </div>
      ) : null}
    </div>
  )
}
