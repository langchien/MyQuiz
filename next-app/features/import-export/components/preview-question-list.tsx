'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { PreviewQuestionItem } from '../schemas'
import { PreviewQuestionCard } from './preview-question-card'

export type PreviewQuestionFilter = 'all' | 'error' | 'warning' | 'valid'

export interface PreviewQuestionListHandle {
  jumpToQuestion: (questionNumber: number) => void
}

export interface PreviewQuestionListProps {
  questions: readonly PreviewQuestionItem[]
  ref?: React.Ref<PreviewQuestionListHandle>
}

function buildInitialExpandedSet(questions: readonly PreviewQuestionItem[]): Set<number> {
  const expanded = new Set<number>()
  for (const question of questions) {
    if (question.status === 'error') {
      expanded.add(question.questionNumber)
    }
  }
  if (expanded.size === 0) {
    for (const question of questions.slice(0, 2)) {
      expanded.add(question.questionNumber)
    }
  }
  return expanded
}

export function PreviewQuestionList({ questions, ref }: PreviewQuestionListProps) {
  const [filter, setFilter] = React.useState<PreviewQuestionFilter>('all')
  const [expandedNumbers, setExpandedNumbers] = React.useState<Set<number>>(() =>
    buildInitialExpandedSet(questions),
  )

  const counts = React.useMemo(() => {
    let error = 0
    let warning = 0
    let valid = 0
    for (const q of questions) {
      if (q.status === 'error') error += 1
      else if (q.status === 'warning') warning += 1
      else valid += 1
    }
    return { all: questions.length, error, warning, valid }
  }, [questions])

  const filteredQuestions = React.useMemo(() => {
    if (filter === 'all') return questions
    return questions.filter((q) => q.status === filter)
  }, [filter, questions])

  const allVisibleExpanded =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((q) => expandedNumbers.has(q.questionNumber))

  React.useImperativeHandle(
    ref,
    () => ({
      jumpToQuestion(questionNumber: number) {
        const target = questions.find((q) => q.questionNumber === questionNumber)
        if (!target) return
        if (filter !== 'all' && target.status !== filter) {
          setFilter('all')
        }
        setExpandedNumbers((prev) => {
          const next = new Set(prev)
          next.add(questionNumber)
          return next
        })
        requestAnimationFrame(() => {
          const el = document.getElementById(`preview-question-${questionNumber}`)
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        })
      },
    }),
    [filter, questions],
  )

  const toggleQuestion = (questionNumber: number) => {
    setExpandedNumbers((prev) => {
      const next = new Set(prev)
      if (next.has(questionNumber)) next.delete(questionNumber)
      else next.add(questionNumber)
      return next
    })
  }

  const handleToggleAll = () => {
    if (allVisibleExpanded) {
      setExpandedNumbers((prev) => {
        const next = new Set(prev)
        for (const q of filteredQuestions) {
          next.delete(q.questionNumber)
        }
        return next
      })
      return
    }
    setExpandedNumbers((prev) => {
      const next = new Set(prev)
      for (const q of filteredQuestions) {
        next.add(q.questionNumber)
      }
      return next
    })
  }

  if (questions.length === 0) {
    return null
  }

  return (
    <section aria-label="Xem trước danh sách câu hỏi" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold tracking-tight">Xem trước câu hỏi</h2>
          <ToggleGroup
            value={[filter]}
            onValueChange={(values) => {
              const next = values[0] as PreviewQuestionFilter | undefined
              if (next) setFilter(next)
            }}
            variant="outline"
            size="sm"
            aria-label="Lọc câu hỏi xem trước theo trạng thái"
          >
            <ToggleGroupItem value="all">Tất cả ({counts.all})</ToggleGroupItem>
            {counts.error > 0 ? (
              <ToggleGroupItem value="error">Có lỗi ({counts.error})</ToggleGroupItem>
            ) : null}
            {counts.warning > 0 ? (
              <ToggleGroupItem value="warning">Cảnh báo ({counts.warning})</ToggleGroupItem>
            ) : null}
            <ToggleGroupItem value="valid">Đạt chuẩn ({counts.valid})</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleToggleAll}
          disabled={filteredQuestions.length === 0}
        >
          {allVisibleExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
        </Button>
      </div>

      {filteredQuestions.length === 0 ? (
        <Empty className="border-border bg-card/50 border border-dashed p-6">
          <EmptyHeader>
            <EmptyTitle className="text-sm">Không có câu hỏi khớp bộ lọc</EmptyTitle>
            <EmptyDescription className="text-xs">
              Chọn &ldquo;Tất cả&rdquo; để xem toàn bộ {questions.length} câu hỏi.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredQuestions.map((question) => (
            <PreviewQuestionCard
              key={question.questionNumber}
              question={question}
              isExpanded={expandedNumbers.has(question.questionNumber)}
              onToggle={() => toggleQuestion(question.questionNumber)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
