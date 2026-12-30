'use client'

import {
  BookOpenIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  FilterIcon,
  InfoIcon,
  LightbulbIcon,
  PencilIcon,
  XCircleIcon,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { cn } from '@/lib/utils'
import { filterSummaryReviewItems, resolveQuestionFeedback } from '../engine'
import type { PracticeQuestion, QuizSummaryReviewItem, SummaryReviewFilter } from '../schemas'
import { QuestionImageSlot } from './question-image-slot'

export interface QuizSummaryReviewListProps {
  items: readonly QuizSummaryReviewItem[]
  onEditQuestion?: (question: PracticeQuestion) => void
}

function summarizeQuestionPreview(content: string): string {
  return content
    .replace(/```[\s\S]*?```/g, ' [mã nguồn] ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' [hình ảnh] ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function OutcomeBadge({ item }: { item: QuizSummaryReviewItem }) {
  if (item.outcome === 'correct') {
    return (
      <Badge className="bg-success/15 text-success border-success/30 border">Đúng hoàn toàn</Badge>
    )
  }
  if (item.outcome === 'correct_with_hint') {
    return (
      <Badge className="bg-warning/15 text-warning border-warning/30 border">Đúng có gợi ý</Badge>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="destructive">Làm sai</Badge>
      {item.answer.usedHint ? (
        <Badge variant="outline" className="border-warning/40 text-warning">
          Có gợi ý
        </Badge>
      ) : null}
    </div>
  )
}

function ReviewItemDetail({
  item,
  onEditQuestion,
}: {
  item: QuizSummaryReviewItem
  onEditQuestion?: (question: PracticeQuestion) => void
}) {
  const feedback = useMemo(
    () => resolveQuestionFeedback(item.question, item.answer),
    [item.question, item.answer],
  )
  const showCorrectOptionCard =
    !feedback.isCorrect ||
    feedback.selectedOption === null ||
    feedback.selectedOption.id !== feedback.correctOption.id

  return (
    <div className="border-border flex flex-col gap-4 border-t px-4 pt-4 pb-4">
      <div className="flex flex-col gap-2.5">
        {onEditQuestion ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground text-xs font-medium">Nội dung câu hỏi</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEditQuestion(item.question)}
            >
              <PencilIcon data-icon="inline-start" />
              <span>Sửa nhanh</span>
            </Button>
          </div>
        ) : null}
        <MarkdownContent content={item.question.content} compact />
        <QuestionImageSlot src={item.question.imageUrl} alt="Hình ảnh minh họa câu hỏi" />
      </div>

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
                  <LightbulbIcon className="text-warning size-4 shrink-0" />
                ) : (
                  <CheckCircle2Icon className="text-success size-4 shrink-0" />
                )
              ) : (
                <XCircleIcon className="text-destructive size-4 shrink-0" />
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

        {showCorrectOptionCard ? (
          <div className="border-success/35 bg-success/10 flex flex-col gap-2 rounded-xl border p-3">
            <div className="text-success flex flex-wrap items-center gap-2 text-xs font-semibold">
              <CheckCircle2Icon className="size-4 shrink-0" />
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

      {feedback.generalExplanationText || item.question.explanationImageUrl ? (
        <Alert className="border-primary/20 bg-muted/30">
          <BookOpenIcon className="text-primary" />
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

export function QuizSummaryReviewList({ items, onEditQuestion }: QuizSummaryReviewListProps) {
  const [filter, setFilter] = useState<SummaryReviewFilter>('all')
  const [openQuestionIds, setOpenQuestionIds] = useState<ReadonlySet<string>>(() => new Set())

  const counts = useMemo(() => {
    let wrong = 0
    let correctWithHint = 0
    let correct = 0
    for (const item of items) {
      if (item.outcome === 'wrong') wrong += 1
      else if (item.outcome === 'correct_with_hint') correctWithHint += 1
      else correct += 1
    }
    return { all: items.length, wrong, correctWithHint, correct }
  }, [items])

  const filterOptions: ReadonlyArray<{
    value: SummaryReviewFilter
    label: string
    count: number
  }> = [
    { value: 'all', label: 'Tất cả', count: counts.all },
    { value: 'wrong', label: 'Làm sai', count: counts.wrong },
    { value: 'correct_with_hint', label: 'Đúng có gợi ý', count: counts.correctWithHint },
    { value: 'correct', label: 'Đúng hoàn toàn', count: counts.correct },
  ]

  const filteredItems = useMemo(() => filterSummaryReviewItems(items, filter), [items, filter])

  const allFilteredOpen =
    filteredItems.length > 0 && filteredItems.every((item) => openQuestionIds.has(item.question.id))

  const handleToggleQuestion = (questionId: string, open: boolean) => {
    setOpenQuestionIds((prev) => {
      const next = new Set(prev)
      if (open) next.add(questionId)
      else next.delete(questionId)
      return next
    })
  }

  const handleToggleAll = () => {
    setOpenQuestionIds((prev) => {
      const next = new Set(prev)
      if (allFilteredOpen) {
        for (const item of filteredItems) next.delete(item.question.id)
      } else {
        for (const item of filteredItems) next.add(item.question.id)
      }
      return next
    })
  }

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-lg font-semibold tracking-tight">
              Xem lại nhanh từng câu
            </CardTitle>
            <CardDescription>
              Mở từng câu để đối chiếu phương án bạn đã chọn, đáp án đúng và giải thích.
            </CardDescription>
          </div>

          {filteredItems.length > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={handleToggleAll}>
              {allFilteredOpen ? (
                <>
                  <ChevronsDownUpIcon data-icon="inline-start" />
                  Thu gọn tất cả
                </>
              ) : (
                <>
                  <ChevronsUpDownIcon data-icon="inline-start" />
                  Mở tất cả
                </>
              )}
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filterOptions.map((option) => {
            const isActive = filter === option.value
            return (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={isActive ? 'default' : 'outline'}
                aria-pressed={isActive}
                onClick={() => setFilter(option.value)}
                className="tabular-nums"
              >
                <span>{option.label}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 text-[11px] font-semibold',
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {option.count}
                </span>
              </Button>
            )
          })}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-2.5">
        {filteredItems.length === 0 ? (
          <Empty className="border-border border py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FilterIcon />
              </EmptyMedia>
              <EmptyTitle>Không có câu hỏi nào trong nhóm này</EmptyTitle>
              <EmptyDescription>
                Thử chọn bộ lọc khác để xem lại các câu bạn đã hoàn thành trong phiên.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          filteredItems.map((item) => {
            const isOpen = openQuestionIds.has(item.question.id)
            const previewText = summarizeQuestionPreview(item.question.content)
            return (
              <Collapsible
                key={item.question.id}
                open={isOpen}
                onOpenChange={(open) => handleToggleQuestion(item.question.id, open)}
                className="border-border bg-card overflow-hidden rounded-2xl border"
              >
                <CollapsibleTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-auto w-full items-start justify-between gap-3 rounded-none px-4 py-3 text-left whitespace-normal"
                    />
                  }
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-muted-foreground text-xs font-semibold tabular-nums">
                        Câu {item.questionNumber}
                      </span>
                      <OutcomeBadge item={item} />
                      {item.question.sourceQuizSetTitle ? (
                        <Badge
                          variant="secondary"
                          className="max-w-48 truncate"
                          title={item.question.sourceQuizSetTitle}
                        >
                          {item.question.sourceQuizSetTitle}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-foreground line-clamp-2 text-sm font-medium">
                      {previewText || `Câu hỏi ${item.questionNumber}`}
                    </p>
                  </div>
                  <ChevronDownIcon
                    className={cn(
                      'text-muted-foreground mt-1 size-4 shrink-0 transition-transform',
                      isOpen && 'rotate-180',
                    )}
                  />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ReviewItemDetail item={item} onEditQuestion={onEditQuestion} />
                </CollapsibleContent>
              </Collapsible>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
