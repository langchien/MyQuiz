'use client'

import { ChevronDownIcon, ChevronsDownUpIcon, ChevronsUpDownIcon, FilterIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { getQuestionTypeShortLabel } from '@/lib/question-types'
import { cn } from '@/lib/utils'
import { filterSummaryReviewItems } from '../engine'
import type { PracticeQuestion, QuizSummaryReviewItem, SummaryReviewFilter } from '../schemas'
import { QuizSummaryReviewDetail } from './quiz-summary-review-detail'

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
              Mở từng câu để đối chiếu câu trả lời của bạn, đáp án đúng và giải thích.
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
                      <Badge variant="outline" className="text-[11px]">
                        {getQuestionTypeShortLabel(item.question.type)}
                      </Badge>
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
                  <QuizSummaryReviewDetail item={item} onEditQuestion={onEditQuestion} />
                </CollapsibleContent>
              </Collapsible>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
