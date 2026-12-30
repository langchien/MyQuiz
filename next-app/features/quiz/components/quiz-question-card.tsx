'use client'

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  ChevronDownIcon,
  LightbulbIcon,
  PencilIcon,
} from 'lucide-react'
import { useState } from 'react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { getQuestionTypeShortLabel, type SupportedQuestionType } from '@/lib/question-types'
import { cn } from '@/lib/utils'
import {
  getOptionLetter,
  getQuestionOutcome,
  hasQuestionHint,
  type OtherOptionExplanation,
  type QuestionFeedbackModel,
} from '../engine'
import type { AnswerRecord, PracticeQuestion } from '../schemas'
import { QuestionImageSlot } from './question-image-slot'
import { QuizFillBlankPanel } from './quiz-fill-blank-panel'
import { QuizMultipleChoicePanel } from './quiz-multiple-choice-panel'
import { QuizOptionItem } from './quiz-option-item'

export interface QuizQuestionCardProps {
  question: PracticeQuestion
  questionNumber: number
  answer: AnswerRecord | undefined
  feedback: QuestionFeedbackModel | null
  pendingOptionIds: readonly string[]
  pendingText: string
  isHintOpen: boolean
  isHintRecorded: boolean
  isLastQuestion: boolean
  canGoPrev: boolean
  onToggleHint: () => void
  onSelectOption: (optionId: string) => void
  onToggleMultiOption: (optionId: string) => void
  onSubmitMultiChoice: () => void
  onChangeFillBlankText: (text: string) => void
  onSubmitFillBlank: () => void
  onPrev: () => void
  onNext: () => void
  onQuickEdit?: () => void
}

function formatFooterShortcutHint(
  type: SupportedQuestionType,
  optionCount: number,
  hasPendingMulti: boolean,
): string {
  if (type === 'FILL_BLANK') {
    return 'Gõ đáp án và nhấn Enter để kiểm tra'
  }
  if (optionCount <= 0) {
    return ''
  }
  const maxNumber = Math.min(optionCount, 8)
  const maxLetter = getOptionLetter(Math.min(optionCount, 7) - 1)
  if (type === 'MULTIPLE_CHOICE') {
    return hasPendingMulti
      ? `Nhấn 1–${maxNumber} để chọn thêm · Enter để kiểm tra`
      : `Nhấn 1–${maxNumber} / A–${maxLetter} để chọn nhiều đáp án`
  }
  return maxNumber === 1
    ? 'Nhấn 1 / A để chọn đáp án'
    : `Nhấn 1–${maxNumber} / A–${maxLetter} để chọn đáp án`
}

function OtherOptionsCollapsible({ items }: { items: readonly OtherOptionExplanation[] }) {
  const [open, setOpen] = useState(false)

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="border-border bg-muted/15 rounded-2xl border p-2"
    >
      <CollapsibleTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-between px-2.5"
          />
        }
      >
        <span>Xem giải thích các phương án còn lại ({items.length})</span>
        <ChevronDownIcon className={cn('transition-transform', open && 'rotate-180')} />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-2 px-2.5 pt-2 pb-1">
        {items.map((item) => (
          <div
            key={item.option.id}
            className="border-border bg-background/80 flex flex-col gap-1.5 rounded-xl border p-3"
          >
            <div className="flex items-start gap-2">
              <span className="border-border bg-muted text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold">
                {item.letter}
              </span>
              <div className="text-muted-foreground min-w-0 flex-1 text-xs font-medium">
                <MarkdownContent content={item.option.text} compact />
              </div>
            </div>
            <div className="border-border border-t pt-1.5 pl-8">
              <MarkdownContent content={item.explanation} compact />
            </div>
          </div>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

export function QuizQuestionCard({
  question,
  questionNumber,
  answer,
  feedback,
  pendingOptionIds,
  pendingText,
  isHintOpen,
  isHintRecorded,
  isLastQuestion,
  canGoPrev,
  onToggleHint,
  onSelectOption,
  onToggleMultiOption,
  onSubmitMultiChoice,
  onChangeFillBlankText,
  onSubmitFillBlank,
  onPrev,
  onNext,
  onQuickEdit,
}: QuizQuestionCardProps) {
  const hasHint = hasQuestionHint(question)
  const outcome = getQuestionOutcome(answer)
  const showHintBadge = Boolean(answer ? answer.usedHint : isHintRecorded)
  const canUseQuickEditShortcut =
    question.type === 'FILL_BLANK' || question.options.length < 5 || Boolean(answer)

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-sm font-semibold tabular-nums">
            Câu {questionNumber}
          </span>
          <Badge variant="outline" className="text-xs">
            {getQuestionTypeShortLabel(question.type)}
          </Badge>
          {question.sourceQuizSetTitle ? (
            <Badge
              variant="secondary"
              className="max-w-48 truncate"
              title={question.sourceQuizSetTitle}
            >
              {question.sourceQuizSetTitle}
            </Badge>
          ) : null}
          {outcome === 'correct' ? (
            <Badge className="bg-success/15 text-success border-success/30 border">
              Đúng hoàn toàn
            </Badge>
          ) : null}
          {outcome === 'correct_with_hint' ? (
            <Badge className="bg-warning/15 text-warning border-warning/30 border">
              Đúng có dùng gợi ý
            </Badge>
          ) : null}
          {outcome === 'wrong' ? <Badge variant="destructive">Chưa chính xác</Badge> : null}
        </div>

        {hasHint || onQuickEdit || showHintBadge ? (
          <div className="flex flex-wrap items-center gap-2">
            {showHintBadge ? (
              <Badge variant="outline" className="border-warning/40 text-warning">
                Đã dùng gợi ý
              </Badge>
            ) : null}
            {hasHint ? (
              <Button
                type="button"
                variant={isHintOpen ? 'secondary' : 'outline'}
                size="sm"
                aria-expanded={isHintOpen}
                onClick={onToggleHint}
              >
                <LightbulbIcon data-icon="inline-start" className="text-warning" />
                <span>Gợi ý</span>
                <kbd className="border-border bg-muted text-muted-foreground ml-0.5 hidden rounded border px-1 font-mono text-[10px] sm:inline">
                  H
                </kbd>
              </Button>
            ) : null}
            {onQuickEdit ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Sửa nhanh câu này"
                onClick={onQuickEdit}
              >
                <PencilIcon data-icon="inline-start" />
                <span>Sửa nhanh</span>
                {canUseQuickEditShortcut ? (
                  <kbd className="border-border bg-muted text-muted-foreground ml-0.5 hidden rounded border px-1 font-mono text-[10px] sm:inline">
                    E
                  </kbd>
                ) : null}
              </Button>
            ) : null}
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <MarkdownContent content={question.content} />
          <QuestionImageSlot src={question.imageUrl} alt="Hình ảnh minh họa câu hỏi" />
        </div>

        {isHintOpen && hasHint && question.hint ? (
          <Alert className="border-warning/40 bg-warning/10">
            <LightbulbIcon className="text-warning" />
            <AlertTitle>Gợi ý</AlertTitle>
            <AlertDescription className="text-foreground flex flex-col gap-2">
              <MarkdownContent content={question.hint} compact />
              {!answer ? (
                <p className="text-muted-foreground text-xs">
                  Câu này đã được đánh dấu là có dùng gợi ý.
                </p>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}

        {question.type === 'MULTIPLE_CHOICE' ? (
          <QuizMultipleChoicePanel
            question={question}
            answer={answer}
            feedback={feedback}
            pendingOptionIds={pendingOptionIds}
            onToggleOption={onToggleMultiOption}
            onSubmit={onSubmitMultiChoice}
          />
        ) : question.type === 'FILL_BLANK' ? (
          <QuizFillBlankPanel
            question={question}
            answer={answer}
            feedback={feedback}
            pendingText={pendingText}
            onChangeText={onChangeFillBlankText}
            onSubmit={onSubmitFillBlank}
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {question.options.map((option, index) => (
              <QuizOptionItem
                key={option.id}
                option={option}
                letter={getOptionLetter(index)}
                answer={answer}
                feedback={feedback}
                onSelect={onSelectOption}
              />
            ))}
          </div>
        )}

        {answer && feedback ? (
          <div className="flex flex-col gap-3">
            {feedback.generalExplanationText || question.explanationImageUrl ? (
              <Alert className="border-primary/20 bg-muted/30">
                <BookOpenIcon className="text-primary" />
                <AlertTitle>Kiến thức cốt lõi</AlertTitle>
                <AlertDescription className="text-foreground flex flex-col gap-3 pt-1">
                  {feedback.generalExplanationText ? (
                    <MarkdownContent content={feedback.generalExplanationText} compact />
                  ) : null}
                  <QuestionImageSlot
                    src={question.explanationImageUrl}
                    alt="Hình ảnh minh họa giải thích"
                  />
                </AlertDescription>
              </Alert>
            ) : null}

            {feedback.otherOptionsWithExplanation.length > 0 ? (
              <OtherOptionsCollapsible
                key={question.id}
                items={feedback.otherOptionsWithExplanation}
              />
            ) : null}
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="border-border flex items-center justify-between gap-3 border-t">
        <Button type="button" variant="outline" disabled={!canGoPrev} onClick={onPrev}>
          <ArrowLeftIcon data-icon="inline-start" />
          Câu trước
        </Button>

        <span className="text-muted-foreground hidden text-xs sm:inline">
          {answer
            ? 'Nhấn Enter hoặc → để tiếp tục'
            : formatFooterShortcutHint(
                question.type,
                question.options.length,
                pendingOptionIds.length > 0,
              )}
        </span>

        <Button type="button" disabled={!answer} onClick={onNext}>
          {isLastQuestion ? 'Hoàn thành' : 'Câu tiếp theo'}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </CardFooter>
    </Card>
  )
}
