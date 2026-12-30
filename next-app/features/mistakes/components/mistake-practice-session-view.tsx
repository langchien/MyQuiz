'use client'

import { useRouter } from 'next/navigation'
import { QuizPracticeWorkspace, type PracticeQuizData } from '@/features/quiz/public-client'
import type { MistakeFilter, MistakeSortDirection, MistakeSortField } from '../schemas'
import { buildMistakePracticeUrl } from '../search-params'

export interface MistakePracticeSessionViewProps {
  data: PracticeQuizData
  initialAttemptId: string
  shuffleQuestions: boolean
  filter: MistakeFilter
  sortField: MistakeSortField
  sortDirection: MistakeSortDirection
  limit: number | null
  selectedQuestionIds: string[]
}

function createNonce(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function MistakePracticeSessionView({
  data,
  initialAttemptId,
  shuffleQuestions,
  filter,
  sortField,
  sortDirection,
  limit,
  selectedQuestionIds,
}: MistakePracticeSessionViewProps) {
  const router = useRouter()

  const handleResample =
    shuffleQuestions && selectedQuestionIds.length === 0
      ? () => {
          router.replace(
            buildMistakePracticeUrl({
              folderId: filter.folderId,
              tagIds: filter.tagIds,
              tagMatchMode: filter.tagMatchMode,
              query: filter.query,
              sortField,
              sortDirection,
              limit: limit ?? 'all',
              shuffleQuestions,
              nonce: createNonce(),
            }),
          )
        }
      : undefined

  return (
    <QuizPracticeWorkspace
      data={data}
      initialSession={{ attemptId: initialAttemptId, shuffleQuestions }}
      onResampleSession={handleResample}
    />
  )
}
