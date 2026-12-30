import type { MistakeSyncSummary } from '@/features/mistakes/schemas'
import { syncMistakesForAttemptInTx } from '@/features/mistakes/service'
import type { PrismaDb } from '@/lib/prisma'
import {
  saveQuizAttemptInputSchema,
  type AttemptAnswerInput,
  type HistoryErrorCode,
  type SaveQuizAttemptData,
  type SaveQuizAttemptInput,
} from './schemas'

export class HistoryServiceError extends Error {
  readonly code: HistoryErrorCode

  constructor(code: HistoryErrorCode, message: string) {
    super(message)
    this.name = 'HistoryServiceError'
    this.code = code
  }
}

export interface AttemptCounts {
  totalQuestions: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
}

export function computeAttemptCounts(
  answers: readonly Pick<AttemptAnswerInput, 'isCorrect' | 'usedHint'>[],
): AttemptCounts {
  let correctWithoutHintCount = 0
  let correctWithHintCount = 0
  let wrongCount = 0

  for (const answer of answers) {
    if (!answer.isCorrect) {
      wrongCount += 1
    } else if (answer.usedHint) {
      correctWithHintCount += 1
    } else {
      correctWithoutHintCount += 1
    }
  }

  return {
    totalQuestions: answers.length,
    correctWithoutHintCount,
    correctWithHintCount,
    wrongCount,
  }
}

interface QuizAttemptSummaryRow {
  id: string
  completedAt: Date
  totalQuestions: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
}

function toSaveQuizAttemptData(
  row: QuizAttemptSummaryRow,
  deduplicated: boolean,
  mistakeSync: MistakeSyncSummary | null,
): SaveQuizAttemptData {
  return {
    attemptId: row.id,
    completedAtIso: row.completedAt.toISOString(),
    totalQuestions: row.totalQuestions,
    correctWithoutHintCount: row.correctWithoutHintCount,
    correctWithHintCount: row.correctWithHintCount,
    wrongCount: row.wrongCount,
    deduplicated,
    mistakeSync,
  }
}

function isUniqueViolationError(error: unknown): boolean {
  const visited = new Set<object>()
  let current: unknown = error
  while (current && typeof current === 'object' && !visited.has(current)) {
    visited.add(current)
    const record = current as { code?: unknown; cause?: unknown }
    if (record.code === '23505') {
      return true
    }
    current = record.cause
  }
  return false
}

export async function saveQuizAttempt(
  dbClient: PrismaDb,
  rawInput: SaveQuizAttemptInput,
): Promise<SaveQuizAttemptData> {
  const parsed = saveQuizAttemptInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new HistoryServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu lịch sử làm bài không hợp lệ.',
    )
  }

  const input = parsed.data
  const counts = computeAttemptCounts(input.answers)
  const completedAt = input.completedAtIso ? new Date(input.completedAtIso) : new Date()

  try {
    return await dbClient.transaction(async (tx) => {
      const existing = await tx.orm.public.QuizAttempt.select(
        'id',
        'completedAt',
        'totalQuestions',
        'correctWithoutHintCount',
        'correctWithHintCount',
        'wrongCount',
      ).first({ id: input.attemptId })

      if (existing) {
        return toSaveQuizAttemptData(existing, true, null)
      }

      let resolvedQuizSetId: string | null = input.quizSetId
      if (resolvedQuizSetId !== null) {
        const quizSet = await tx.orm.public.QuizSet.select('id').first({ id: resolvedQuizSetId })
        if (!quizSet) {
          resolvedQuizSetId = null
        }
      }

      const questionIds = input.answers.map((answer) => answer.questionId)
      const existingQuestions = await tx.orm.public.Question.where((q) => q.id.in(questionIds))
        .select('id')
        .all()
      const existingQuestionIdSet = new Set(existingQuestions.map((q) => q.id.toLowerCase()))

      const createdAttempt = await tx.orm.public.QuizAttempt.select(
        'id',
        'completedAt',
        'totalQuestions',
        'correctWithoutHintCount',
        'correctWithHintCount',
        'wrongCount',
      ).create({
        id: input.attemptId,
        quizSetId: resolvedQuizSetId,
        sourceType: input.sourceType,
        sourceTitle: input.sourceTitle,
        totalQuestions: counts.totalQuestions,
        correctWithoutHintCount: counts.correctWithoutHintCount,
        correctWithHintCount: counts.correctWithHintCount,
        wrongCount: counts.wrongCount,
        completedAt,
      })

      const answerRows = input.answers.map((answer) => ({
        attemptId: createdAttempt.id,
        questionId: existingQuestionIdSet.has(answer.questionId.toLowerCase())
          ? answer.questionId
          : null,
        selectedOptionIds: answer.selectedOptionIds,
        submittedText: answer.submittedText ?? null,
        isCorrect: answer.isCorrect,
        usedHint: answer.usedHint,
        answeredAt: new Date(answer.answeredAtIso),
      }))

      await tx.orm.public.AttemptAnswer.createAll(answerRows)

      const mistakeSync = await syncMistakesForAttemptInTx(
        tx,
        answerRows.map((row) => ({
          questionId: row.questionId,
          isCorrect: row.isCorrect,
          usedHint: row.usedHint,
          answeredAt: row.answeredAt,
        })),
        completedAt,
      )

      return toSaveQuizAttemptData(createdAttempt, false, mistakeSync)
    })
  } catch (error) {
    if (isUniqueViolationError(error)) {
      const existing = await dbClient.orm.public.QuizAttempt.select(
        'id',
        'completedAt',
        'totalQuestions',
        'correctWithoutHintCount',
        'correctWithHintCount',
        'wrongCount',
      ).first({ id: input.attemptId })

      if (existing) {
        return toSaveQuizAttemptData(existing, true, null)
      }
    }
    throw error
  }
}
