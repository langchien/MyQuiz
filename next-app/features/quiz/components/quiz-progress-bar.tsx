'use client'

import { useEffect, useRef } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { getQuestionOutcome } from '../engine'
import type { AnswerRecord, PracticeQuestion, QuestionOutcome } from '../schemas'

export interface QuizProgressBarProps {
  questions: readonly PracticeQuestion[]
  currentIndex: number
  highestReachableIndex: number
  answersByQuestionId: Readonly<Record<string, AnswerRecord>>
  onSelectQuestion: (index: number) => void
  onJumpToActive: () => void
}

const OUTCOME_STYLE: Record<QuestionOutcome, string> = {
  unanswered: 'bg-muted hover:bg-muted/80',
  correct: 'bg-success hover:bg-success/90',
  correct_with_hint: 'quiz-progress-hint hover:opacity-90',
  wrong: 'bg-destructive hover:bg-destructive/90',
}

const OUTCOME_LABEL: Record<QuestionOutcome, string> = {
  unanswered: 'Chưa làm',
  correct: 'Đúng hoàn toàn',
  correct_with_hint: 'Đúng có gợi ý',
  wrong: 'Sai',
}

export function QuizProgressBar({
  questions,
  currentIndex,
  highestReachableIndex,
  answersByQuestionId,
  onSelectQuestion,
  onJumpToActive,
}: QuizProgressBarProps) {
  const segmentRefs = useRef<Map<number, HTMLButtonElement>>(new Map())

  useEffect(() => {
    const activeEl = segmentRefs.current.get(currentIndex)
    activeEl?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [currentIndex])

  let correctCount = 0
  let correctWithHintCount = 0
  let wrongCount = 0
  let unansweredCount = 0

  for (const question of questions) {
    const outcome = getQuestionOutcome(answersByQuestionId[question.id])
    if (outcome === 'correct') {
      correctCount += 1
    } else if (outcome === 'correct_with_hint') {
      correctWithHintCount += 1
    } else if (outcome === 'wrong') {
      wrongCount += 1
    } else {
      unansweredCount += 1
    }
  }

  const isReviewing = currentIndex < highestReachableIndex

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium tabular-nums">
            Câu {currentIndex + 1} / {questions.length}
          </span>
          {isReviewing ? <Badge variant="secondary">Đang xem lại</Badge> : null}
        </div>

        {isReviewing ? (
          <Button type="button" variant="outline" size="xs" onClick={onJumpToActive}>
            Về câu đang làm (Câu {highestReachableIndex + 1})
          </Button>
        ) : null}
      </div>

      <ScrollArea className="w-full">
        <div
          className="flex items-center gap-1 px-0.5 py-1.5"
          role="group"
          aria-label="Tiến độ các câu hỏi"
        >
          {questions.map((question, index) => {
            const answer = answersByQuestionId[question.id]
            const outcome = getQuestionOutcome(answer)
            const isCurrent = index === currentIndex
            const isLocked = index > highestReachableIndex
            const tooltipText = isLocked
              ? `Câu ${index + 1} · Chưa mở khóa`
              : outcome === 'wrong' && answer?.usedHint
                ? `Câu ${index + 1} · Sai (có gợi ý)`
                : `Câu ${index + 1} · ${OUTCOME_LABEL[outcome]}`

            return (
              <Tooltip key={question.id}>
                <TooltipTrigger
                  render={
                    <Button
                      ref={(el) => {
                        if (el) {
                          segmentRefs.current.set(index, el)
                        } else {
                          segmentRefs.current.delete(index)
                        }
                      }}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-label={tooltipText}
                      aria-current={isCurrent ? 'step' : undefined}
                      aria-disabled={isLocked ? 'true' : undefined}
                      onClick={() => {
                        if (!isLocked) {
                          onSelectQuestion(index)
                        }
                      }}
                      className={cn(
                        'h-2.5 min-w-5 flex-1 rounded-full p-0 transition-all',
                        OUTCOME_STYLE[outcome],
                        isCurrent && 'ring-primary ring-offset-background ring-2 ring-offset-2',
                        isLocked &&
                          'cursor-default opacity-50 hover:opacity-50 active:translate-y-0',
                      )}
                    />
                  }
                />
                <TooltipContent>{tooltipText}</TooltipContent>
              </Tooltip>
            )
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="bg-success size-2.5 rounded-sm" aria-hidden="true" />
          <span className="tabular-nums">Đúng hoàn toàn: {correctCount}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="quiz-progress-hint size-2.5 rounded-sm" aria-hidden="true" />
          <span className="tabular-nums">Đúng có gợi ý: {correctWithHintCount}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="bg-destructive size-2.5 rounded-sm" aria-hidden="true" />
          <span className="tabular-nums">Sai: {wrongCount}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="bg-muted border-border size-2.5 rounded-sm border" aria-hidden="true" />
          <span className="tabular-nums">Chưa làm: {unansweredCount}</span>
        </div>
      </div>
    </div>
  )
}
