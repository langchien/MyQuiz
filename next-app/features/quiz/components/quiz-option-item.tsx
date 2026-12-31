'use client'

import { CheckCircle2Icon, XCircleIcon } from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemMedia } from '@/components/ui/item'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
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
        className="hover:border-brand-border hover:bg-brand-soft/35 h-auto min-h-12 w-full justify-start gap-3 rounded-2xl px-4 py-3 text-left whitespace-normal"
      >
        <Kbd className="border-border bg-muted text-foreground size-7 shrink-0 rounded-lg border font-mono text-xs font-semibold">
          {letter}
        </Kbd>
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
    <Item
      variant={!isCorrect && !isWrongSelection ? 'muted' : 'outline'}
      size="sm"
      className={cn(
        'flex-col items-stretch gap-2.5 px-4 py-3',
        isCorrect && 'border-success/60 bg-success/10',
        isWrongSelection && 'border-destructive/60 bg-destructive/10',
        !isCorrect && !isWrongSelection && 'border-border opacity-75',
      )}
    >
      <div className="flex items-start gap-3">
        <ItemMedia>
          <Badge
            variant={isCorrect ? 'success' : isWrongSelection ? 'destructive' : 'outline'}
            className="size-7 justify-center rounded-lg px-0 font-mono text-xs font-semibold"
          >
            {letter}
          </Badge>
        </ItemMedia>

        <ItemContent className="min-w-0 gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {isCorrect ? (
              <Badge variant="success">
                <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                {isSelected ? 'Chính xác' : 'Đáp án đúng'}
              </Badge>
            ) : null}
            {isWrongSelection ? (
              <Badge variant="destructive">
                <XCircleIcon data-icon="inline-start" aria-hidden="true" />
                Lựa chọn của bạn — Chưa đúng
              </Badge>
            ) : null}
          </div>

          <MarkdownContent content={option.text} compact />
        </ItemContent>

        <ItemActions className="shrink-0">
          {isCorrect ? (
            <CheckCircle2Icon className="text-success mt-0.5 size-5" aria-hidden="true" />
          ) : null}
          {isWrongSelection ? (
            <XCircleIcon className="text-destructive mt-0.5 size-5" aria-hidden="true" />
          ) : null}
        </ItemActions>
      </div>

      {explanationHeading ? (
        <>
          <Separator className={cn(isCorrect ? 'bg-success/25' : 'bg-destructive/25')} />
          <div className="pl-10 text-sm">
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
        </>
      ) : null}
    </Item>
  )
}
