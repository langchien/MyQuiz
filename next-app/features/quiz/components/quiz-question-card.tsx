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
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Item, ItemContent, ItemGroup, ItemMedia } from '@/components/ui/item'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { Toggle } from '@/components/ui/toggle'
import { getQuestionTypeShortLabel, type SupportedQuestionType } from '@/lib/question-types'
import { getQuestionTypeBadgeVariant } from '@/lib/semantic-badges'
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
        <ChevronDownIcon
          data-icon="inline-end"
          className={cn('transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-2.5 pt-2 pb-1">
        <ItemGroup className="gap-2">
          {items.map((item) => (
            <Item
              key={item.option.id}
              variant="outline"
              size="xs"
              className="bg-background/80 flex-col items-stretch gap-1.5 rounded-xl p-3"
            >
              <div className="flex items-start gap-2">
                <ItemMedia>
                  <Badge variant="outline" className="size-6 justify-center rounded-md px-0 font-mono">
                    {item.letter}
                  </Badge>
                </ItemMedia>
                <ItemContent className="text-muted-foreground min-w-0 text-xs font-medium">
                  <MarkdownContent content={item.option.text} compact />
                </ItemContent>
              </div>
              <Separator />
              <div className="pl-8">
                <MarkdownContent content={item.explanation} compact />
              </div>
            </Item>
          ))}
        </ItemGroup>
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
      <CardHeader className="pb-0">
        <CardTitle className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span className="text-muted-foreground tabular-nums">Câu {questionNumber}</span>
          <Badge variant={getQuestionTypeBadgeVariant(question.type)}>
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
          {outcome === 'correct' ? <Badge variant="success">Đúng hoàn toàn</Badge> : null}
          {outcome === 'correct_with_hint' ? (
            <Badge variant="warning">Đúng có dùng gợi ý</Badge>
          ) : null}
          {outcome === 'wrong' ? <Badge variant="destructive">Chưa chính xác</Badge> : null}
        </CardTitle>

        {hasHint || onQuickEdit || showHintBadge ? (
          <CardAction className="flex flex-wrap items-center justify-end gap-2">
            {showHintBadge ? <Badge variant="warning">Đã dùng gợi ý</Badge> : null}
            {hasHint ? (
              <Toggle
                variant="outline"
                size="sm"
                pressed={isHintOpen}
                onPressedChange={onToggleHint}
                aria-expanded={isHintOpen}
              >
                <LightbulbIcon data-icon="inline-start" className="text-warning" aria-hidden="true" />
                <span>Gợi ý</span>
                <Kbd className="ml-0.5 hidden h-4 min-w-4 text-[10px] sm:inline-flex">H</Kbd>
              </Toggle>
            ) : null}
            {onQuickEdit ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Sửa nhanh câu này"
                onClick={onQuickEdit}
              >
                <PencilIcon data-icon="inline-start" aria-hidden="true" />
                <span>Sửa nhanh</span>
                {canUseQuickEditShortcut ? (
                  <Kbd className="ml-0.5 hidden h-4 min-w-4 text-[10px] sm:inline-flex">E</Kbd>
                ) : null}
              </Button>
            ) : null}
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <MarkdownContent content={question.content} />
          <QuestionImageSlot src={question.imageUrl} alt="Hình ảnh minh họa câu hỏi" />
        </div>

        {hasHint && question.hint ? (
          <Collapsible open={isHintOpen}>
            <CollapsibleContent>
              <Alert variant="warning">
                <LightbulbIcon />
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
            </CollapsibleContent>
          </Collapsible>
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
          <ItemGroup className="gap-2.5">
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
          </ItemGroup>
        )}

        {answer && feedback ? (
          <div className="flex flex-col gap-3">
            {feedback.generalExplanationText || question.explanationImageUrl ? (
              <Alert className="border-brand-border bg-brand-soft/55">
                <BookOpenIcon className="text-brand" />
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
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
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
          <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </CardFooter>
    </Card>
  )
}
