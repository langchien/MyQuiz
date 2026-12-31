'use client'

import { ChevronsDownUpIcon, ChevronsUpDownIcon, FilterIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { getQuestionTypeShortLabel } from '@/lib/question-types'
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
    return <Badge variant="success">Đúng hoàn toàn</Badge>
  }
  if (item.outcome === 'correct_with_hint') {
    return <Badge variant="warning">Đúng có gợi ý</Badge>
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="destructive">Làm sai</Badge>
      {item.answer.usedHint ? <Badge variant="warning">Có gợi ý</Badge> : null}
    </div>
  )
}

export function QuizSummaryReviewList({ items, onEditQuestion }: QuizSummaryReviewListProps) {
  const [filter, setFilter] = useState<SummaryReviewFilter>('all')
  const [openQuestionIds, setOpenQuestionIds] = useState<string[]>([])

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

  const openIdSet = useMemo(() => new Set(openQuestionIds), [openQuestionIds])
  const allFilteredOpen =
    filteredItems.length > 0 && filteredItems.every((item) => openIdSet.has(item.question.id))

  const handleToggleAll = () => {
    if (allFilteredOpen) {
      const filteredSet = new Set(filteredItems.map((item) => item.question.id))
      setOpenQuestionIds((prev) => prev.filter((id) => !filteredSet.has(id)))
    } else {
      const nextSet = new Set(openQuestionIds)
      for (const item of filteredItems) nextSet.add(item.question.id)
      setOpenQuestionIds([...nextSet])
    }
  }

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader>
        <CardTitle className="text-lg font-semibold tracking-tight">
          Xem lại nhanh từng câu
        </CardTitle>
        <CardDescription>
          Mở từng câu để đối chiếu câu trả lời của bạn, đáp án đúng và giải thích.
        </CardDescription>

        {filteredItems.length > 0 ? (
          <CardAction>
            <Button type="button" variant="outline" size="sm" onClick={handleToggleAll}>
              {allFilteredOpen ? (
                <>
                  <ChevronsDownUpIcon data-icon="inline-start" aria-hidden="true" />
                  Thu gọn tất cả
                </>
              ) : (
                <>
                  <ChevronsUpDownIcon data-icon="inline-start" aria-hidden="true" />
                  Mở tất cả
                </>
              )}
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <ToggleGroup
          value={[filter]}
          onValueChange={(values) => {
            const next = values[0] as SummaryReviewFilter | undefined
            if (next) setFilter(next)
          }}
          variant="outline"
          size="sm"
          spacing={2}
          aria-label="Lọc danh sách câu hỏi xem lại"
          className="flex-wrap"
        >
          {filterOptions.map((option) => {
            const isActive = filter === option.value
            return (
              <ToggleGroupItem key={option.value} value={option.value} className="gap-1.5 tabular-nums">
                <span>{option.label}</span>
                <Badge
                  variant={isActive ? 'brand' : 'secondary'}
                  className="h-4 px-1.5 text-[11px] tabular-nums"
                >
                  {option.count}
                </Badge>
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>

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
          <Accordion
            multiple
            value={openQuestionIds}
            onValueChange={(values) => setOpenQuestionIds(values.map(String))}
          >
            {filteredItems.map((item) => {
              const previewText = summarizeQuestionPreview(item.question.content)
              return (
                <AccordionItem key={item.question.id} value={item.question.id}>
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-muted-foreground text-xs font-semibold tabular-nums">
                          Câu {item.questionNumber}
                        </span>
                        <Badge variant="outline">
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
                  </AccordionTrigger>
                  <AccordionContent>
                    <QuizSummaryReviewDetail item={item} onEditQuestion={onEditQuestion} />
                  </AccordionContent>
                </AccordionItem>
              )
            })}
          </Accordion>
        )}
      </CardContent>
    </Card>
  )
}
