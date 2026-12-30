'use client'

import { useRouter } from 'next/navigation'
import { QuizPracticeWorkspace, type PracticeQuizData } from '@/features/quiz/public-client'
import { buildCustomPracticeSessionUrl } from '../search-params'
import type { CustomPracticeFilter } from '../schemas'

export interface CustomPracticeSessionViewProps {
  data: PracticeQuizData
  initialAttemptId: string
  shuffleQuestions: boolean
  filter: CustomPracticeFilter
  /** `null` = tất cả. */
  limit: number | null
}

function createNonce(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function CustomPracticeSessionView({
  data,
  initialAttemptId,
  shuffleQuestions,
  filter,
  limit,
}: CustomPracticeSessionViewProps) {
  const router = useRouter()

  const handleResample = () => {
    router.replace(
      buildCustomPracticeSessionUrl(filter, {
        limit: limit ?? 'all',
        shuffleQuestions,
        nonce: createNonce(),
      }),
    )
  }

  return (
    <QuizPracticeWorkspace
      data={data}
      initialSession={{ attemptId: initialAttemptId, shuffleQuestions }}
      onResampleSession={handleResample}
    />
  )
}
