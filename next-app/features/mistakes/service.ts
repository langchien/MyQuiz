import { and } from '@prisma/orm-postgres/orm-client'
import { dedupeIds } from '@/features/search/custom-practice'
import type { PrismaDb } from '@/lib/prisma'
import {
  bulkMistakeQuestionIdsSchema,
  type BulkMistakeQuestionIdsInput,
  type MistakeErrorCode,
  type MistakeMutationData,
  type MistakeResolveReason,
  type MistakeStatus,
  type MistakeSyncSummary,
} from './schemas'
import {
  applyAnswerToMistakeState,
  createEmptyMistakeSyncSummary,
  recordTransitionInSummary,
  type MistakeStateSnapshot,
} from './sync-logic'

const QUERY_CHUNK_SIZE = 500

export class MistakeServiceError extends Error {
  readonly code: MistakeErrorCode

  constructor(code: MistakeErrorCode, message: string) {
    super(message)
    this.name = 'MistakeServiceError'
    this.code = code
  }
}

type PrismaTx = Parameters<Parameters<PrismaDb['transaction']>[0]>[0]

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  if (items.length === 0) return []
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size))
  }
  return chunks
}

export interface AttemptAnswerForMistakeSync {
  questionId: string | null
  isCorrect: boolean
  usedHint: boolean
  answeredAt: Date
}

/**
 * Đồng bộ bảng `mistake_records` ngay trong transaction lưu `QuizAttempt`.
 * Chỉ gọi cho phiên mới (không bị deduplicate theo `attemptId`).
 */
export async function syncMistakesForAttemptInTx(
  tx: PrismaTx,
  answers: readonly AttemptAnswerForMistakeSync[],
  now: Date = new Date(),
): Promise<MistakeSyncSummary> {
  const summary = createEmptyMistakeSyncSummary()
  const validAnswers = answers.filter(
    (answer): answer is AttemptAnswerForMistakeSync & { questionId: string } =>
      answer.questionId !== null,
  )

  if (validAnswers.length === 0) {
    return summary
  }

  const uniqueQuestionIds = dedupeIds(validAnswers.map((answer) => answer.questionId))

  const existingRecords: Array<{
    id: string
    questionId: string
    status: MistakeStatus
    wrongCount: number
    firstWrongAt: Date
    lastWrongAt: Date
    resolvedAt: Date | null
    resolvedReason: MistakeResolveReason | null
  }> = []

  for (const idChunk of chunkArray(uniqueQuestionIds, QUERY_CHUNK_SIZE)) {
    const rows = await tx.orm.public.MistakeRecord.where((m) => m.questionId.in(idChunk))
      .select(
        'id',
        'questionId',
        'status',
        'wrongCount',
        'firstWrongAt',
        'lastWrongAt',
        'resolvedAt',
        'resolvedReason',
      )
      .all()
    existingRecords.push(...rows)
  }

  const existingByKey = new Map<
    string,
    {
      id: string
      questionId: string
      snapshot: MistakeStateSnapshot
    }
  >()
  for (const row of existingRecords) {
    existingByKey.set(row.questionId.toLowerCase(), {
      id: row.id,
      questionId: row.questionId,
      snapshot: {
        status: row.status,
        wrongCount: row.wrongCount,
        firstWrongAt: row.firstWrongAt,
        lastWrongAt: row.lastWrongAt,
        resolvedAt: row.resolvedAt,
        resolvedReason: row.resolvedReason,
      },
    })
  }

  const toCreate: Array<{
    questionId: string
    status: MistakeStatus
    wrongCount: number
    firstWrongAt: Date
    lastWrongAt: Date
    resolvedAt: Date | null
    resolvedReason: MistakeResolveReason | null
    updatedAt: Date
  }> = []

  const toUpdate: Array<{
    id: string
    status: MistakeStatus
    wrongCount: number
    firstWrongAt: Date
    lastWrongAt: Date
    resolvedAt: Date | null
    resolvedReason: MistakeResolveReason | null
    updatedAt: Date
  }> = []

  for (const answer of validAnswers) {
    const key = answer.questionId.toLowerCase()
    const currentEntry = existingByKey.get(key) ?? null
    const transition = applyAnswerToMistakeState(currentEntry?.snapshot ?? null, {
      isCorrect: answer.isCorrect,
      usedHint: answer.usedHint,
      answeredAt: answer.answeredAt,
    })

    if (!transition) {
      continue
    }

    recordTransitionInSummary(summary, transition.effect)

    if (!transition.shouldPersist) {
      continue
    }

    const next = transition.nextState
    if (!currentEntry) {
      toCreate.push({
        questionId: answer.questionId,
        status: next.status,
        wrongCount: next.wrongCount,
        firstWrongAt: next.firstWrongAt,
        lastWrongAt: next.lastWrongAt,
        resolvedAt: next.resolvedAt,
        resolvedReason: next.resolvedReason,
        updatedAt: now,
      })
    } else {
      toUpdate.push({
        id: currentEntry.id,
        status: next.status,
        wrongCount: next.wrongCount,
        firstWrongAt: next.firstWrongAt,
        lastWrongAt: next.lastWrongAt,
        resolvedAt: next.resolvedAt,
        resolvedReason: next.resolvedReason,
        updatedAt: now,
      })
    }
  }

  for (const chunk of chunkArray(toCreate, QUERY_CHUNK_SIZE)) {
    await tx.orm.public.MistakeRecord.createAndCount(chunk)
  }

  for (const row of toUpdate) {
    await tx.orm.public.MistakeRecord.where({ id: row.id }).updateFirst({
      status: row.status,
      wrongCount: row.wrongCount,
      firstWrongAt: row.firstWrongAt,
      lastWrongAt: row.lastWrongAt,
      resolvedAt: row.resolvedAt,
      resolvedReason: row.resolvedReason,
      updatedAt: row.updatedAt,
    })
  }

  return summary
}

export async function markMistakesResolved(
  dbClient: PrismaDb,
  rawInput: BulkMistakeQuestionIdsInput,
): Promise<MistakeMutationData> {
  const parsed = bulkMistakeQuestionIdsSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new MistakeServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Danh sách câu hỏi cần đánh dấu đã thuộc không hợp lệ.',
    )
  }

  const questionIds = dedupeIds(parsed.data.questionIds)
  const now = new Date()

  return dbClient.transaction(async (tx) => {
    const activeRows = await tx.orm.public.MistakeRecord.where((m) =>
      and(m.questionId.in(questionIds), m.status.eq('ACTIVE')),
    )
      .select('id', 'questionId')
      .all()

    if (activeRows.length === 0) {
      return { updatedCount: 0, questionIds: [] }
    }

    const activeIds = activeRows.map((row) => row.id)
    const updatedCount = await tx.orm.public.MistakeRecord.where((m) =>
      m.id.in(activeIds),
    ).updateAndCount({
      status: 'RESOLVED',
      resolvedAt: now,
      resolvedReason: 'MANUAL',
      updatedAt: now,
    })

    return {
      updatedCount,
      questionIds: activeRows.map((row) => row.questionId),
    }
  })
}

export async function reopenMistakes(
  dbClient: PrismaDb,
  rawInput: BulkMistakeQuestionIdsInput,
): Promise<MistakeMutationData> {
  const parsed = bulkMistakeQuestionIdsSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new MistakeServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Danh sách câu hỏi cần đưa lại vào kho không hợp lệ.',
    )
  }

  const questionIds = dedupeIds(parsed.data.questionIds)
  const now = new Date()

  return dbClient.transaction(async (tx) => {
    const resolvedRows = await tx.orm.public.MistakeRecord.where((m) =>
      and(m.questionId.in(questionIds), m.status.eq('RESOLVED')),
    )
      .select('id', 'questionId')
      .all()

    if (resolvedRows.length === 0) {
      return { updatedCount: 0, questionIds: [] }
    }

    const resolvedIds = resolvedRows.map((row) => row.id)
    const updatedCount = await tx.orm.public.MistakeRecord.where((m) =>
      m.id.in(resolvedIds),
    ).updateAndCount({
      status: 'ACTIVE',
      resolvedAt: null,
      resolvedReason: null,
      updatedAt: now,
    })

    return {
      updatedCount,
      questionIds: resolvedRows.map((row) => row.questionId),
    }
  })
}
