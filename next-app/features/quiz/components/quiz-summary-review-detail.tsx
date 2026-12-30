'use client'

import {
  AlertCircleIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  InfoIcon,
  LightbulbIcon,
  PencilIcon,
  XCircleIcon,
} from 'lucide-react'
import { useMemo } from 'react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getQuestionTypeShortLabel } from '@/lib/question-types'
import { cn } from '@/lib/utils'
import { resolveQuestionFeedback } from '../engine'
import type { PracticeQuestion, QuizSummaryReviewItem } from '../schemas'
import { QuestionImageSlot } from './question-image-slot'

export interface QuizSummaryReviewDetailProps {
  item: QuizSummaryReviewItem
  onEditQuestion?: (question: PracticeQuestion) => void
}

export function QuizSummaryReviewDetail({ item, onEditQuestion }: QuizSummaryReviewDetailProps) {
  const feedback = useMemo(
    () => resolveQuestionFeedback(item.question, item.answer),
    [item.question, item.answer],
  )

  const renderAnswerComparison = () => {
    if (item.question.type === 'FILL_BLANK') {
      return (
        <div className="flex flex-col gap-2.5">
          <div
            className={cn(
              'flex flex-col gap-1.5 rounded-xl border p-3',
              feedback.isCorrect
                ? item.outcome === 'correct_with_hint'
                  ? 'border-warning/35 bg-warning/10'
                  : 'border-success/35 bg-success/10'
                : 'border-destructive/35 bg-destructive/10',
            )}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {feedback.isCorrect ? (
                item.outcome === 'correct_with_hint' ? (
                  <LightbulbIcon className="text-warning size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2Icon className="text-success size-4 shrink-0" aria-hidden="true" />
                )
              ) : (
                <XCircleIcon className="text-destructive size-4 shrink-0" aria-hidden="true" />
              )}
              <span
                className={
                  feedback.isCorrect
                    ? item.outcome === 'correct_with_hint'
                      ? 'text-warning'
                      : 'text-success'
                    : 'text-destructive'
                }
              >
                Câu trả lời bạn đã điền
              </span>
            </div>
            <p className="text-foreground font-mono text-sm font-medium break-words">
              {feedback.submittedText ?? item.answer.submittedText ?? '—'}
            </p>
          </div>

          <div className="border-success/35 bg-success/10 flex flex-col gap-2 rounded-xl border p-3">
            <div className="text-success flex flex-wrap items-center gap-2 text-xs font-semibold">
              <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>
                {feedback.acceptedAnswers.length > 1 ? 'Các đáp án chấp nhận' : 'Đáp án đúng'}
              </span>
              {item.question.caseSensitive ? (
                <Badge variant="outline" className="text-[11px]">
                  Phân biệt HOA/thường
                </Badge>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {feedback.acceptedAnswers.map((opt) => (
                <Badge key={opt.id} variant="secondary" className="font-mono text-xs">
                  {opt.text}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      )
    }

    if (item.question.type === 'MULTIPLE_CHOICE') {
      const relevantItems = feedback.optionFeedbacks.filter(
        (opt) => opt.status !== 'neutral_unselected',
      )

      return (
        <div className="flex flex-col gap-2.5">
          {relevantItems.map((opt) => {
            const isCorrectSelected = opt.status === 'correct_selected'
            const isWrongSelected = opt.status === 'wrong_selected'
            const isMissed = opt.status === 'missed_correct'

            return (
              <div
                key={opt.option.id}
                className={cn(
                  'flex flex-col gap-2 rounded-xl border p-3',
                  isCorrectSelected && 'border-success/35 bg-success/10',
                  isWrongSelected && 'border-destructive/35 bg-destructive/10',
                  isMissed && 'border-warning/40 bg-warning/10 border-dashed',
                )}
              >
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  {isCorrectSelected ? (
                    <CheckCircle2Icon className="text-success size-4 shrink-0" aria-hidden="true" />
                  ) : isWrongSelected ? (
                    <XCircleIcon className="text-destructive size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircleIcon className="text-warning size-4 shrink-0" aria-hidden="true" />
                  )}
                  <span
                    className={cn(
                      isCorrectSelected && 'text-success',
                      isWrongSelected && 'text-destructive',
                      isMissed && 'text-warning',
                    )}
                  >
                    {isCorrectSelected
                      ? `Đã chọn đúng (${opt.letter})`
                      : isWrongSelected
                        ? `Chọn nhầm (${opt.letter})`
                        : `Đáp án đúng bị bỏ sót (${opt.letter})`}
                  </span>
                </div>
                <MarkdownContent content={opt.option.text} compact />
                {opt.explanationText ? (
                  <div className="border-border/70 border-t pt-2">
                    <MarkdownContent content={opt.explanationText} compact />
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      )
    }

    // SINGLE_CHOICE & TRUE_FALSE
    const showCorrectOptionCard =
      feedback.correctOption !== null &&
      (!feedback.isCorrect ||
        feedback.selectedOption === null ||
        feedback.selectedOption.id !== feedback.correctOption.id)

    return (
      <div className="flex flex-col gap-2.5">
        {feedback.selectedOption ? (
          <div
            className={cn(
              'flex flex-col gap-2 rounded-xl border p-3',
              feedback.isCorrect
                ? item.outcome === 'correct_with_hint'
                  ? 'border-warning/35 bg-warning/10'
                  : 'border-success/35 bg-success/10'
                : 'border-destructive/35 bg-destructive/10',
            )}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {feedback.isCorrect ? (
                item.outcome === 'correct_with_hint' ? (
                  <LightbulbIcon className="text-warning size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2Icon className="text-success size-4 shrink-0" aria-hidden="true" />
                )
              ) : (
                <XCircleIcon className="text-destructive size-4 shrink-0" aria-hidden="true" />
              )}
              <span
                className={
                  feedback.isCorrect
                    ? item.outcome === 'correct_with_hint'
                      ? 'text-warning'
                      : 'text-success'
                    : 'text-destructive'
                }
              >
                Phương án bạn đã chọn ({feedback.selectedLetter})
              </span>
            </div>
            <MarkdownContent content={feedback.selectedOption.text} compact />
            {feedback.selectedExplanationText ? (
              <div className="border-border/70 border-t pt-2">
                <MarkdownContent content={feedback.selectedExplanationText} compact />
              </div>
            ) : null}
          </div>
        ) : (
          <Alert className="border-border bg-muted/30">
            <InfoIcon className="text-muted-foreground" />
            <AlertTitle>Phương án bạn đã chọn không còn tồn tại</AlertTitle>
            <AlertDescription>
              Phương án bạn đã chọn trong phiên này đã bị xóa sau khi chỉnh sửa câu hỏi.
            </AlertDescription>
          </Alert>
        )}

        {showCorrectOptionCard && feedback.correctOption ? (
          <div className="border-success/35 bg-success/10 flex flex-col gap-2 rounded-xl border p-3">
            <div className="text-success flex flex-wrap items-center gap-2 text-xs font-semibold">
              <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>Đáp án đúng ({feedback.correctLetter})</span>
            </div>
            <MarkdownContent content={feedback.correctOption.text} compact />
            {feedback.correctExplanationText ? (
              <div className="border-border/70 border-t pt-2">
                <MarkdownContent content={feedback.correctExplanationText} compact />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="border-border flex flex-col gap-4 border-t px-4 pt-4 pb-4">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-xs font-medium">Nội dung câu hỏi</span>
            <Badge variant="outline" className="text-[11px]">
              {getQuestionTypeShortLabel(item.question.type)}
            </Badge>
          </div>
          {onEditQuestion ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEditQuestion(item.question)}
            >
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
              <span>Sửa nhanh</span>
            </Button>
          ) : null}
        </div>
        <MarkdownContent content={item.question.content} compact />
        <QuestionImageSlot src={item.question.imageUrl} alt="Hình ảnh minh họa câu hỏi" />
      </div>

      {renderAnswerComparison()}

      {feedback.generalExplanationText || item.question.explanationImageUrl ? (
        <Alert className="border-brand-border bg-brand-soft/55">
          <BookOpenIcon className="text-brand" />
          <AlertTitle>Kiến thức cốt lõi</AlertTitle>
          <AlertDescription className="text-foreground flex flex-col gap-2.5 pt-1">
            {feedback.generalExplanationText ? (
              <MarkdownContent content={feedback.generalExplanationText} compact />
            ) : null}
            <QuestionImageSlot
              src={item.question.explanationImageUrl}
              alt="Hình ảnh minh họa giải thích"
            />
          </AlertDescription>
        </Alert>
      ) : null}

      {item.answer.usedHint && item.question.hint ? (
        <Alert className="border-warning/40 bg-warning/10">
          <LightbulbIcon className="text-warning" />
          <AlertTitle>Gợi ý đã xem</AlertTitle>
          <AlertDescription className="text-foreground pt-1">
            <MarkdownContent content={item.question.hint} compact />
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
