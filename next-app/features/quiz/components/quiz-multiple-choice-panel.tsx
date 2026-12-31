'use client'

import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CheckSquareIcon,
  SquareIcon,
  XCircleIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia } from '@/components/ui/item'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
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

    const handleToggleGroupChange = (nextValues: string[]) => {
      const nextSet = new Set(nextValues)
      for (const option of question.options) {
        const wasSelected = pendingSet.has(option.id)
        const isNowSelected = nextSet.has(option.id)
        if (wasSelected !== isNowSelected) {
          onToggleOption(option.id)
        }
      }
    }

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

        <ToggleGroup
          multiple
          orientation="vertical"
          spacing={2}
          variant="outline"
          value={[...pendingOptionIds]}
          onValueChange={handleToggleGroupChange}
          aria-label="Chọn nhiều phương án đúng"
          className="flex w-full flex-col gap-2.5"
        >
          {question.options.map((option, index) => {
            const letter = getOptionLetter(index)
            const isSelected = pendingSet.has(option.id)

            return (
              <ToggleGroupItem
                key={option.id}
                value={option.id}
                className={cn(
                  'h-auto min-h-12 w-full justify-start gap-3 rounded-2xl px-4 py-3 text-left whitespace-normal transition-colors',
                  isSelected
                    ? 'border-brand-border bg-brand-soft hover:bg-brand-soft/80 aria-pressed:bg-brand-soft'
                    : 'hover:border-brand-border hover:bg-brand-soft/35',
                )}
              >
                {isSelected ? (
                  <CheckSquareIcon className="text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <SquareIcon className="text-muted-foreground shrink-0" aria-hidden="true" />
                )}

                <Kbd
                  className={cn(
                    'size-7 shrink-0 rounded-lg border font-mono text-xs font-semibold',
                    isSelected
                      ? 'border-brand-border bg-brand-soft text-brand'
                      : 'border-border bg-muted text-foreground',
                  )}
                >
                  {letter}
                </Kbd>

                <div className="min-w-0 flex-1">
                  <MarkdownContent content={option.text} compact />
                </div>
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>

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
        <Alert
          variant={feedback.isCorrect ? 'success' : 'destructive'}
          className={cn(
            'py-2.5',
            !feedback.isCorrect && 'border-destructive/40 bg-destructive/10',
          )}
        >
          {feedback.isCorrect ? <CheckCircle2Icon /> : <XCircleIcon />}
          <AlertTitle className="text-xs font-medium">{buildResultSummaryText(feedback)}</AlertTitle>
          <AlertDescription className="text-xs">
            {feedback.isCorrect ? 'Khớp hoàn toàn' : 'Cần chọn đủ và chính xác mọi đáp án đúng'}
          </AlertDescription>
        </Alert>
      ) : null}

      <ItemGroup className="gap-2.5">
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
            <Item
              key={item.option.id}
              variant={isNeutral ? 'muted' : 'outline'}
              size="sm"
              className={cn(
                'flex-col items-stretch gap-2.5 px-4 py-3',
                isCorrectSelected && 'border-success/60 bg-success/10',
                isWrongSelected && 'border-destructive/60 bg-destructive/10',
                isMissedCorrect && 'border-warning/60 bg-warning/10 border-dashed',
                isNeutral && 'border-border opacity-75',
              )}
            >
              <div className="flex items-start gap-3">
                <ItemMedia>
                  <Badge
                    variant={
                      isCorrectSelected
                        ? 'success'
                        : isWrongSelected
                          ? 'destructive'
                          : isMissedCorrect
                            ? 'warning'
                            : 'outline'
                    }
                    className="size-7 justify-center rounded-lg px-0 font-mono text-xs font-semibold"
                  >
                    {item.letter}
                  </Badge>
                </ItemMedia>

                <ItemContent className="min-w-0 gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isCorrectSelected ? (
                      <Badge variant="success">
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
                      <Badge variant="warning">
                        <AlertCircleIcon data-icon="inline-start" aria-hidden="true" />
                        Đáp án đúng (bạn bỏ sót)
                      </Badge>
                    ) : null}
                  </div>

                  <MarkdownContent content={item.option.text} compact />
                </ItemContent>

                <ItemActions className="shrink-0">
                  {isCorrectSelected ? (
                    <CheckCircle2Icon className="text-success mt-0.5 size-5" aria-hidden="true" />
                  ) : null}
                  {isWrongSelected ? (
                    <XCircleIcon className="text-destructive mt-0.5 size-5" aria-hidden="true" />
                  ) : null}
                  {isMissedCorrect ? (
                    <AlertCircleIcon className="text-warning mt-0.5 size-5" aria-hidden="true" />
                  ) : null}
                </ItemActions>
              </div>

              {explanationHeading ? (
                <>
                  <Separator
                    className={cn(
                      isCorrectSelected && 'bg-success/25',
                      isWrongSelected && 'bg-destructive/25',
                      isMissedCorrect && 'bg-warning/30',
                    )}
                  />
                  <div className="pl-10 text-sm">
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
                </>
              ) : null}
            </Item>
          )
        })}
      </ItemGroup>
    </div>
  )
}
