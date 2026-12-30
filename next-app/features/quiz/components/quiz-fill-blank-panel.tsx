'use client'

import * as React from 'react'
import { CaseSensitiveIcon, CheckCircle2Icon, CornerDownLeftIcon, XCircleIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { FILL_BLANK_ANSWER_MAX_LENGTH } from '@/lib/question-types'
import type { QuestionFeedbackModel } from '../engine'
import type { AnswerRecord, PracticeQuestion } from '../schemas'

export interface QuizFillBlankPanelProps {
  question: PracticeQuestion
  answer: AnswerRecord | undefined
  feedback: QuestionFeedbackModel | null
  pendingText: string
  onChangeText: (text: string) => void
  onSubmit: () => void
}

export function QuizFillBlankPanel({
  question,
  answer,
  feedback,
  pendingText,
  onChangeText,
  onSubmit,
}: QuizFillBlankPanelProps) {
  const inputId = React.useId()
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    if (!answer) {
      inputRef.current?.focus()
    }
  }, [question.id, answer])

  if (!answer) {
    const canSubmit = pendingText.trim().length > 0

    const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (!canSubmit) return
      onSubmit()
    }

    return (
      <form onSubmit={handleFormSubmit} className="flex flex-col gap-3">
        <Field>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FieldLabel htmlFor={inputId}>Nhập đáp án của bạn</FieldLabel>
            {question.caseSensitive ? (
              <Badge variant="outline" className="border-warning/40 text-warning gap-1 text-xs">
                <CaseSensitiveIcon className="size-3.5" aria-hidden="true" />
                Phân biệt chữ HOA / thường
              </Badge>
            ) : (
              <span className="text-muted-foreground text-xs">
                Không phân biệt chữ HOA / thường
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              ref={inputRef}
              id={inputId}
              type="text"
              value={pendingText}
              onChange={(event) => onChangeText(event.target.value)}
              placeholder="Gõ đáp án vào đây rồi nhấn Enter..."
              maxLength={FILL_BLANK_ANSWER_MAX_LENGTH}
              autoComplete="off"
              spellCheck={false}
              className="h-11 flex-1 rounded-xl text-base"
            />
            <Button type="submit" disabled={!canSubmit} className="h-11 shrink-0 rounded-xl px-5">
              <CornerDownLeftIcon data-icon="inline-start" aria-hidden="true" />
              Kiểm tra đáp án
            </Button>
          </div>

          <FieldDescription>
            Khoảng trắng thừa ở hai đầu hoặc giữa các từ sẽ được tự động chuẩn hóa khi chấm điểm.
          </FieldDescription>
        </Field>
      </form>
    )
  }

  const submittedText = feedback?.submittedText ?? answer.submittedText ?? ''
  const acceptedAnswers =
    feedback?.acceptedAnswers ?? question.options.filter((opt) => opt.isCorrect)
  const matchedId = feedback?.matchedAcceptedOption?.id ?? answer.selectedOptionIds[0] ?? null
  const otherAcceptedAnswers = answer.isCorrect
    ? acceptedAnswers.filter((opt) => opt.id !== matchedId)
    : acceptedAnswers

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          'flex flex-col gap-2 rounded-2xl border px-4 py-3.5',
          answer.isCorrect
            ? 'border-success/60 bg-success/10'
            : 'border-destructive/60 bg-destructive/10',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {answer.isCorrect ? (
              <Badge className="bg-success/15 text-success border-success/30 border">
                <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                Câu trả lời của bạn — Chính xác
              </Badge>
            ) : (
              <Badge variant="destructive">
                <XCircleIcon data-icon="inline-start" aria-hidden="true" />
                Câu trả lời của bạn — Chưa đúng
              </Badge>
            )}
          </div>
          {question.caseSensitive ? (
            <Badge variant="outline" className="text-xs">
              Phân biệt HOA / thường
            </Badge>
          ) : null}
        </div>

        <p className="text-foreground font-mono text-base font-medium break-words">
          {submittedText}
        </p>
      </div>

      {!answer.isCorrect ? (
        <div className="border-success/60 bg-success/10 flex flex-col gap-2 rounded-2xl border px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Badge className="bg-success/15 text-success border-success/30 border">
              <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
              {acceptedAnswers.length > 1 ? 'Các đáp án được chấp nhận' : 'Đáp án đúng'}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {acceptedAnswers.map((opt, idx) => (
              <Badge
                key={opt.id}
                variant={idx === 0 ? 'default' : 'outline'}
                className={cn(
                  'px-2.5 py-1 font-mono text-sm',
                  idx === 0 && 'bg-success text-success-foreground border-transparent',
                )}
              >
                {opt.text}
              </Badge>
            ))}
          </div>
        </div>
      ) : otherAcceptedAnswers.length > 0 ? (
        <div className="border-border bg-muted/25 flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground font-medium">
            Các cách viết khác cũng được chấp nhận:
          </span>
          {otherAcceptedAnswers.map((opt) => (
            <Badge key={opt.id} variant="outline" className="font-mono text-xs">
              {opt.text}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  )
}
