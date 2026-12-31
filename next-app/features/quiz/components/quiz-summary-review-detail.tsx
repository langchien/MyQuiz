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
import { Separator } from '@/components/ui/separator'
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
      const answerVariant = feedback.isCorrect
        ? item.outcome === 'correct_with_hint'
          ? 'warning'
          : 'success'
        : 'destructive'

      return (
        <div className="flex flex-col gap-2.5">
          <Alert
            variant={answerVariant}
            className={cn(
              'py-3',
              answerVariant === 'destructive' && 'border-destructive/35 bg-destructive/10',
            )}
          >
            {feedback.isCorrect ? (
              item.outcome === 'correct_with_hint' ? (
                <LightbulbIcon />
              ) : (
                <CheckCircle2Icon />
              )
            ) : (
              <XCircleIcon />
            )}
            <AlertTitle className="text-xs font-semibold">Câu trả lời bạn đã điền</AlertTitle>
            <AlertDescription className="text-foreground pt-1 font-mono text-sm font-medium break-words">
              {feedback.submittedText ?? item.answer.submittedText ?? '—'}
            </AlertDescription>
          </Alert>

          <Alert variant="success" className="py-3">
            <CheckCircle2Icon />
            <AlertTitle className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span>
                {feedback.acceptedAnswers.length > 1 ? 'Các đáp án chấp nhận' : 'Đáp án đúng'}
              </span>
              {item.question.caseSensitive ? (
                <Badge variant="outline">Phân biệt HOA/thường</Badge>
              ) : null}
            </AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-1.5 pt-1.5">
              {feedback.acceptedAnswers.map((opt) => (
                <Badge key={opt.id} variant="secondary" className="font-mono">
                  {opt.text}
                </Badge>
              ))}
            </AlertDescription>
          </Alert>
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
              <Alert
                key={opt.option.id}
                variant={
                  isCorrectSelected ? 'success' : isWrongSelected ? 'destructive' : 'warning'
                }
                className={cn(
                  'py-3',
                  isWrongSelected && 'border-destructive/35 bg-destructive/10',
                  isMissed && 'border-dashed',
                )}
              >
                {isCorrectSelected ? (
                  <CheckCircle2Icon />
                ) : isWrongSelected ? (
                  <XCircleIcon />
                ) : (
                  <AlertCircleIcon />
                )}
                <AlertTitle className="text-xs font-semibold">
                  {isCorrectSelected
                    ? `Đã chọn đúng (${opt.letter})`
                    : isWrongSelected
                      ? `Chọn nhầm (${opt.letter})`
                      : `Đáp án đúng bị bỏ sót (${opt.letter})`}
                </AlertTitle>
                <AlertDescription className="text-foreground flex flex-col gap-2 pt-1">
                  <MarkdownContent content={opt.option.text} compact />
                  {opt.explanationText ? (
                    <>
                      <Separator />
                      <MarkdownContent content={opt.explanationText} compact />
                    </>
                  ) : null}
                </AlertDescription>
              </Alert>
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

    const selectedVariant = feedback.isCorrect
      ? item.outcome === 'correct_with_hint'
        ? 'warning'
        : 'success'
      : 'destructive'

    return (
      <div className="flex flex-col gap-2.5">
        {feedback.selectedOption ? (
          <Alert
            variant={selectedVariant}
            className={cn(
              'py-3',
              selectedVariant === 'destructive' && 'border-destructive/35 bg-destructive/10',
            )}
          >
            {feedback.isCorrect ? (
              item.outcome === 'correct_with_hint' ? (
                <LightbulbIcon />
              ) : (
                <CheckCircle2Icon />
              )
            ) : (
              <XCircleIcon />
            )}
            <AlertTitle className="text-xs font-semibold">
              Phương án bạn đã chọn ({feedback.selectedLetter})
            </AlertTitle>
            <AlertDescription className="text-foreground flex flex-col gap-2 pt-1">
              <MarkdownContent content={feedback.selectedOption.text} compact />
              {feedback.selectedExplanationText ? (
                <>
                  <Separator />
                  <MarkdownContent content={feedback.selectedExplanationText} compact />
                </>
              ) : null}
            </AlertDescription>
          </Alert>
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
          <Alert variant="success" className="py-3">
            <CheckCircle2Icon />
            <AlertTitle className="text-xs font-semibold">
              Đáp án đúng ({feedback.correctLetter})
            </AlertTitle>
            <AlertDescription className="text-foreground flex flex-col gap-2 pt-1">
              <MarkdownContent content={feedback.correctOption.text} compact />
              {feedback.correctExplanationText ? (
                <>
                  <Separator />
                  <MarkdownContent content={feedback.correctExplanationText} compact />
                </>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Separator />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-xs font-medium">Nội dung câu hỏi</span>
              <Badge variant="outline">{getQuestionTypeShortLabel(item.question.type)}</Badge>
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
          <Alert variant="warning">
            <LightbulbIcon />
            <AlertTitle>Gợi ý đã xem</AlertTitle>
            <AlertDescription className="text-foreground pt-1">
              <MarkdownContent content={item.question.hint} compact />
            </AlertDescription>
          </Alert>
        ) : null}
      </div>
    </div>
  )
}
