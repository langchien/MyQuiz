'use client'

import * as React from 'react'
import { CaseSensitiveIcon, CheckCircle2Icon, CornerDownLeftIcon, InfoIcon, XCircleIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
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
        <FieldGroup>
          <Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel htmlFor={inputId}>Nhập đáp án của bạn</FieldLabel>
              {question.caseSensitive ? (
                <Badge variant="warning">
                  <CaseSensitiveIcon data-icon="inline-start" aria-hidden="true" />
                  Phân biệt chữ HOA / thường
                </Badge>
              ) : (
                <span className="text-muted-foreground text-xs">
                  Không phân biệt chữ HOA / thường
                </span>
              )}
            </div>

            <InputGroup className="h-11 rounded-xl">
              <InputGroupInput
                ref={inputRef}
                id={inputId}
                type="text"
                value={pendingText}
                onChange={(event) => onChangeText(event.target.value)}
                placeholder="Gõ đáp án vào đây rồi nhấn Enter..."
                maxLength={FILL_BLANK_ANSWER_MAX_LENGTH}
                autoComplete="off"
                spellCheck={false}
                className="h-11 text-base"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  type="submit"
                  variant="default"
                  size="sm"
                  disabled={!canSubmit}
                  className="h-8 rounded-lg px-3.5"
                >
                  <CornerDownLeftIcon data-icon="inline-start" aria-hidden="true" />
                  Kiểm tra đáp án
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>

            <FieldDescription>
              Khoảng trắng thừa ở hai đầu hoặc giữa các từ sẽ được tự động chuẩn hóa khi chấm điểm.
            </FieldDescription>
          </Field>
        </FieldGroup>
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
      <Alert
        variant={answer.isCorrect ? 'success' : 'destructive'}
        className={!answer.isCorrect ? 'border-destructive/60 bg-destructive/10' : undefined}
      >
        {answer.isCorrect ? <CheckCircle2Icon /> : <XCircleIcon />}
        <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant={answer.isCorrect ? 'success' : 'destructive'}>
            {answer.isCorrect ? (
              <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <XCircleIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {answer.isCorrect
              ? 'Câu trả lời của bạn — Chính xác'
              : 'Câu trả lời của bạn — Chưa đúng'}
          </Badge>
          {question.caseSensitive ? <Badge variant="outline">Phân biệt HOA / thường</Badge> : null}
        </AlertTitle>
        <AlertDescription className="text-foreground pt-1.5 font-mono text-base font-medium break-words">
          {submittedText}
        </AlertDescription>
      </Alert>

      {!answer.isCorrect ? (
        <Alert variant="success">
          <CheckCircle2Icon />
          <AlertTitle>
            <Badge variant="success">
              <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
              {acceptedAnswers.length > 1 ? 'Các đáp án được chấp nhận' : 'Đáp án đúng'}
            </Badge>
          </AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-2 pt-2">
            {acceptedAnswers.map((opt, idx) => (
              <Badge
                key={opt.id}
                variant={idx === 0 ? 'success' : 'outline'}
                className="px-2.5 py-1 font-mono text-sm"
              >
                {opt.text}
              </Badge>
            ))}
          </AlertDescription>
        </Alert>
      ) : otherAcceptedAnswers.length > 0 ? (
        <Alert className="bg-muted/25 py-2.5">
          <InfoIcon className="text-muted-foreground" />
          <AlertTitle className="text-muted-foreground text-xs font-medium">
            Các cách viết khác cũng được chấp nhận
          </AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-1.5 pt-1">
            {otherAcceptedAnswers.map((opt) => (
              <Badge key={opt.id} variant="outline" className="font-mono">
                {opt.text}
              </Badge>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
