'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { saveQuizAttemptAction } from '@/features/history/actions'
import type { AttemptAnswerInput, SaveQuizAttemptInput } from '@/features/history/schemas'
import type { MistakeSyncSummary } from '@/features/mistakes/schemas'
import type {
  AnswerRecord,
  PracticePhase,
  PracticeQuestion,
  PracticeSourceType,
  QuizSessionSummary,
} from './schemas'

export type AttemptSaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export interface UseAttemptHistorySaverParams {
  phase: PracticePhase
  attemptId: string | null
  quizSetId: string | null
  sourceType: PracticeSourceType
  sourceTitle: string
  questions: readonly PracticeQuestion[]
  answersByQuestionId: Readonly<Record<string, AnswerRecord>>
  summary: QuizSessionSummary
  onSessionCompleted?: (payload: { summary: QuizSessionSummary; answers: AnswerRecord[] }) => void
}

export interface UseAttemptHistorySaverResult {
  saveStatus: AttemptSaveStatus
  saveError: string | null
  mistakeSync: MistakeSyncSummary | null
  retrySave: () => void
}

interface SettledSaveState {
  attemptId: string
  status: Exclude<AttemptSaveStatus, 'idle'>
  error: string | null
  mistakeSync: MistakeSyncSummary | null
}

const DEFAULT_SAVE_ERROR = 'Không thể lưu lịch sử làm bài. Vui lòng thử lại.'

function buildOrderedAnswers(
  questions: readonly PracticeQuestion[],
  answersByQuestionId: Readonly<Record<string, AnswerRecord>>,
): AnswerRecord[] {
  return questions
    .map((question) => answersByQuestionId[question.id])
    .filter((item): item is AnswerRecord => Boolean(item))
}

export function useAttemptHistorySaver({
  phase,
  attemptId,
  quizSetId,
  sourceType,
  sourceTitle,
  questions,
  answersByQuestionId,
  summary,
  onSessionCompleted,
}: UseAttemptHistorySaverParams): UseAttemptHistorySaverResult {
  const [settledState, setSettledState] = useState<SettledSaveState | null>(null)

  const submittedAttemptIdsRef = useRef<Set<string>>(new Set())
  const notifiedAttemptIdsRef = useRef<Set<string>>(new Set())
  const inFlightAttemptIdRef = useRef<string | null>(null)
  const activeAttemptIdRef = useRef<string | null>(null)
  const isMountedRef = useRef(true)
  const payloadCacheRef = useRef<{ attemptId: string; input: SaveQuizAttemptInput } | null>(null)
  const onSessionCompletedRef = useRef(onSessionCompleted)

  useEffect(() => {
    onSessionCompletedRef.current = onSessionCompleted
  }, [onSessionCompleted])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const submitAttempt = useCallback(async (input: SaveQuizAttemptInput) => {
    const targetAttemptId = input.attemptId
    if (
      submittedAttemptIdsRef.current.has(targetAttemptId) ||
      inFlightAttemptIdRef.current === targetAttemptId
    ) {
      return
    }

    inFlightAttemptIdRef.current = targetAttemptId

    try {
      const result = await saveQuizAttemptAction(input)

      if (inFlightAttemptIdRef.current === targetAttemptId) {
        inFlightAttemptIdRef.current = null
      }

      if (result.ok) {
        submittedAttemptIdsRef.current.add(targetAttemptId)
        if (isMountedRef.current && activeAttemptIdRef.current === targetAttemptId) {
          setSettledState({
            attemptId: targetAttemptId,
            status: 'saved',
            error: null,
            mistakeSync: result.data.mistakeSync,
          })
        }
        return
      }

      if (isMountedRef.current && activeAttemptIdRef.current === targetAttemptId) {
        setSettledState({
          attemptId: targetAttemptId,
          status: 'error',
          error: result.error || DEFAULT_SAVE_ERROR,
          mistakeSync: null,
        })
      }
    } catch {
      if (inFlightAttemptIdRef.current === targetAttemptId) {
        inFlightAttemptIdRef.current = null
      }
      if (isMountedRef.current && activeAttemptIdRef.current === targetAttemptId) {
        setSettledState({
          attemptId: targetAttemptId,
          status: 'error',
          error: DEFAULT_SAVE_ERROR,
          mistakeSync: null,
        })
      }
    }
  }, [])

  useEffect(() => {
    if (phase !== 'completed' || !attemptId) {
      activeAttemptIdRef.current = null
      payloadCacheRef.current = null
      return
    }

    activeAttemptIdRef.current = attemptId

    const answers = buildOrderedAnswers(questions, answersByQuestionId)

    if (!notifiedAttemptIdsRef.current.has(attemptId)) {
      notifiedAttemptIdsRef.current.add(attemptId)
      onSessionCompletedRef.current?.({ summary, answers })
    }

    if (answers.length === 0 || submittedAttemptIdsRef.current.has(attemptId)) {
      return
    }

    let cachedPayload = payloadCacheRef.current
    if (!cachedPayload || cachedPayload.attemptId !== attemptId) {
      const formattedAnswers: AttemptAnswerInput[] = answers.map((answer) => ({
        questionId: answer.questionId,
        selectedOptionIds: answer.selectedOptionIds,
        submittedText: answer.submittedText,
        isCorrect: answer.isCorrect,
        usedHint: answer.usedHint,
        answeredAtIso: answer.answeredAtIso,
      }))

      cachedPayload = {
        attemptId,
        input: {
          attemptId,
          quizSetId,
          sourceType,
          sourceTitle: sourceTitle.trim().slice(0, 200) || 'Phiên luyện tập',
          completedAtIso: new Date().toISOString(),
          answers: formattedAnswers,
        },
      }
      payloadCacheRef.current = cachedPayload
    }

    void submitAttempt(cachedPayload.input)
  }, [
    answersByQuestionId,
    attemptId,
    phase,
    questions,
    quizSetId,
    sourceTitle,
    sourceType,
    submitAttempt,
    summary,
  ])

  const retrySave = useCallback(() => {
    const cached = payloadCacheRef.current
    if (!cached || activeAttemptIdRef.current !== cached.attemptId) {
      return
    }
    if (
      submittedAttemptIdsRef.current.has(cached.attemptId) ||
      inFlightAttemptIdRef.current === cached.attemptId
    ) {
      return
    }
    setSettledState({
      attemptId: cached.attemptId,
      status: 'saving',
      error: null,
      mistakeSync: null,
    })
    void submitAttempt(cached.input)
  }, [submitAttempt])

  if (phase !== 'completed' || !attemptId) {
    return { saveStatus: 'idle', saveError: null, mistakeSync: null, retrySave }
  }

  const hasAnswers = questions.some((question) => Boolean(answersByQuestionId[question.id]))
  if (!hasAnswers) {
    return { saveStatus: 'idle', saveError: null, mistakeSync: null, retrySave }
  }

  if (settledState?.attemptId === attemptId) {
    return {
      saveStatus: settledState.status,
      saveError: settledState.error,
      mistakeSync: settledState.mistakeSync,
      retrySave,
    }
  }

  return { saveStatus: 'saving', saveError: null, mistakeSync: null, retrySave }
}
