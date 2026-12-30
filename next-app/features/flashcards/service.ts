import crypto from 'node:crypto'
import { TagServiceError, resolveAndAttachDeckTagsInTx } from '@/features/tags/service'
import type { SetQuizSetTagsResult } from '@/features/tags/schemas'
import {
  EXPORT_SCHEMA_VERSION,
  buildExportFilename,
  isValidExportUuid,
  type ExportFilenamePair,
  type ExportFlashcardPayload,
  type FlashcardDeckExportPayload,
} from '@/lib/export-json-schema'
import {
  MAX_CARDS_PER_DECK,
  validateFlashcardImportJson,
  type FlashcardImportIssue,
} from '@/lib/flashcard-json-schema'
import { cleanupUnreferencedUploads } from '@/lib/image-cleanup'
import type { PrismaDb } from '@/lib/prisma'
import { compareTags } from '@/lib/tag-utils'
import {
  MAX_FLASHCARD_IMPORT_BYTES,
  createFlashcardDeckSchema,
  createFlashcardSchema,
  deleteFlashcardDeckSchema,
  deleteFlashcardSchema,
  importFlashcardDeckInputSchema,
  moveFlashcardDeckSchema,
  recordFlashcardReviewSchema,
  reorderFlashcardsSchema,
  resetDeckProgressSchema,
  resetQuizSetFlashcardProgressSchema,
  setFlashcardDeckTagsSchema,
  setQuizSetFlashcardEnabledSchema,
  updateFlashcardDeckMetadataSchema,
  updateFlashcardSchema,
  type CreateFlashcardDeckInput,
  type CreateFlashcardInput,
  type DeleteFlashcardDeckInput,
  type DeleteFlashcardInput,
  type FlashcardDeckMutationData,
  type FlashcardErrorCode,
  type FlashcardItemData,
  type ImportFlashcardDeckData,
  type ImportFlashcardDeckInput,
  type MoveFlashcardDeckInput,
  type RecordFlashcardReviewInput,
  type RecordReviewResult,
  type ReorderFlashcardsInput,
  type ResetDeckProgressInput,
  type ResetDeckProgressResult,
  type ResetQuizSetFlashcardProgressInput,
  type ResetQuizSetFlashcardProgressResult,
  type SetFlashcardDeckTagsInput,
  type SetQuizSetFlashcardEnabledInput,
  type SetQuizSetFlashcardEnabledResult,
  type UpdateFlashcardDeckMetadataInput,
  type UpdateFlashcardInput,
} from './schemas'
import { computeNextSrsState, toProgressView } from './srs'

const INSERT_CHUNK_SIZE = 500
const IN_QUERY_CHUNK_SIZE = 500

export class FlashcardServiceError extends Error {
  readonly code: FlashcardErrorCode
  readonly issues?: FlashcardImportIssue[]

  constructor(code: FlashcardErrorCode, message: string, issues?: FlashcardImportIssue[]) {
    super(message)
    this.name = 'FlashcardServiceError'
    this.code = code
    this.issues = issues
  }
}

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  if (items.length === 0) return []
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size))
  }
  return chunks
}

export async function createFlashcardDeck(
  dbClient: PrismaDb,
  rawInput: CreateFlashcardDeckInput,
): Promise<FlashcardDeckMutationData> {
  const parsed = createFlashcardDeckSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu tạo bộ thẻ không hợp lệ.',
    )
  }

  const { folderId, title, description, tagIds, newTagNames } = parsed.data

  try {
    return await dbClient.transaction(async (tx) => {
      const folder = await tx.orm.public.Folder.select('id').first({ id: folderId })
      if (!folder) {
        throw new FlashcardServiceError(
          'FOLDER_NOT_FOUND',
          'Thư mục đích không tồn tại hoặc đã bị xóa.',
        )
      }

      const created = await tx.orm.public.FlashcardDeck.select(
        'id',
        'folderId',
        'title',
        'description',
      ).create({
        folderId,
        title,
        description,
      })

      if (tagIds.length > 0 || newTagNames.length > 0) {
        await resolveAndAttachDeckTagsInTx(tx, created.id, { tagIds, newTagNames })
      }

      return created
    })
  } catch (error) {
    if (error instanceof FlashcardServiceError) throw error
    if (error instanceof TagServiceError) {
      throw new FlashcardServiceError('TAG_ERROR', error.message)
    }
    throw error
  }
}

export async function updateFlashcardDeckMetadata(
  dbClient: PrismaDb,
  rawInput: UpdateFlashcardDeckMetadataInput,
): Promise<FlashcardDeckMutationData> {
  const parsed = updateFlashcardDeckMetadataSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu cập nhật bộ thẻ không hợp lệ.',
    )
  }

  const { deckId, title, description, folderId } = parsed.data

  return dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.FlashcardDeck.select('id', 'folderId').first({
      id: deckId,
    })
    if (!existing) {
      throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ Flashcard không tồn tại.')
    }

    const nextFolderId = folderId ?? existing.folderId
    if (folderId && folderId !== existing.folderId) {
      const targetFolder = await tx.orm.public.Folder.select('id').first({ id: folderId })
      if (!targetFolder) {
        throw new FlashcardServiceError('FOLDER_NOT_FOUND', 'Thư mục đích không tồn tại.')
      }
    }

    const updated = await tx.orm.public.FlashcardDeck.where({ id: deckId })
      .select('id', 'folderId', 'title', 'description')
      .updateFirst({
        title,
        description,
        folderId: nextFolderId,
        updatedAt: new Date(),
      })

    if (!updated) {
      throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ Flashcard không tồn tại.')
    }

    return updated
  })
}

export async function moveFlashcardDeck(
  dbClient: PrismaDb,
  rawInput: MoveFlashcardDeckInput,
): Promise<FlashcardDeckMutationData> {
  const parsed = moveFlashcardDeckSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu di chuyển bộ thẻ không hợp lệ.',
    )
  }

  const { deckId, targetFolderId } = parsed.data

  return dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.FlashcardDeck.select(
      'id',
      'folderId',
      'title',
      'description',
    ).first({ id: deckId })
    if (!existing) {
      throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ Flashcard không tồn tại.')
    }

    if (existing.folderId === targetFolderId) {
      return existing
    }

    const targetFolder = await tx.orm.public.Folder.select('id').first({ id: targetFolderId })
    if (!targetFolder) {
      throw new FlashcardServiceError('FOLDER_NOT_FOUND', 'Thư mục đích không tồn tại.')
    }

    const updated = await tx.orm.public.FlashcardDeck.where({ id: deckId })
      .select('id', 'folderId', 'title', 'description')
      .updateFirst({
        folderId: targetFolderId,
        updatedAt: new Date(),
      })

    if (!updated) {
      throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ Flashcard không tồn tại.')
    }

    return updated
  })
}

export async function deleteFlashcardDeck(
  dbClient: PrismaDb,
  rawInput: DeleteFlashcardDeckInput,
  options: { uploadDir?: string } = {},
): Promise<FlashcardDeckMutationData> {
  const parsed = deleteFlashcardDeckSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu xóa bộ thẻ không hợp lệ.',
    )
  }

  const { deckId } = parsed.data
  const candidateImageUrls: string[] = []

  const existing = await dbClient.transaction(async (tx) => {
    const found = await tx.orm.public.FlashcardDeck.select(
      'id',
      'folderId',
      'title',
      'description',
    ).first({ id: deckId })
    if (!found) {
      throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ cần xóa không tồn tại.')
    }

    const cardImages = await tx.orm.public.Flashcard.where({ deckId })
      .select('frontImageUrl', 'backImageUrl')
      .all()
    for (const c of cardImages) {
      if (c.frontImageUrl) candidateImageUrls.push(c.frontImageUrl)
      if (c.backImageUrl) candidateImageUrls.push(c.backImageUrl)
    }

    await tx.orm.public.FlashcardDeck.where({ id: deckId }).deleteFirst()
    return found
  })

  if (candidateImageUrls.length > 0) {
    await cleanupUnreferencedUploads(dbClient, candidateImageUrls, {
      uploadDir: options.uploadDir,
    })
  }

  return existing
}

export async function setFlashcardDeckTags(
  dbClient: PrismaDb,
  rawInput: SetFlashcardDeckTagsInput,
): Promise<Omit<SetQuizSetTagsResult, 'quizSetId'> & { deckId: string }> {
  const parsed = setFlashcardDeckTagsSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu cập nhật Tag bộ thẻ không hợp lệ.',
    )
  }

  const { deckId, tagIds, newTagNames } = parsed.data

  try {
    return await dbClient.transaction(async (tx) => {
      const deck = await tx.orm.public.FlashcardDeck.select('id').first({ id: deckId })
      if (!deck) {
        throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ Flashcard không tồn tại.')
      }

      const { tags, createdTags } = await resolveAndAttachDeckTagsInTx(tx, deckId, {
        tagIds,
        newTagNames,
      })

      await tx.orm.public.FlashcardDeck.where({ id: deckId }).updateFirst({
        updatedAt: new Date(),
      })

      return { deckId, tags, createdTags }
    })
  } catch (error) {
    if (error instanceof FlashcardServiceError) throw error
    if (error instanceof TagServiceError) {
      throw new FlashcardServiceError('TAG_ERROR', error.message)
    }
    throw error
  }
}

export async function createFlashcard(
  dbClient: PrismaDb,
  rawInput: CreateFlashcardInput,
): Promise<FlashcardItemData> {
  const parsed = createFlashcardSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu tạo thẻ Flashcard không hợp lệ.',
    )
  }

  const { deckId, front, back, hint, frontImageUrl, backImageUrl } = parsed.data
  const now = new Date()

  return dbClient.transaction(async (tx) => {
    const deck = await tx.orm.public.FlashcardDeck.select('id').first({ id: deckId })
    if (!deck) {
      throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ Flashcard không tồn tại.')
    }

    const agg = await tx.orm.public.Flashcard.where({ deckId }).aggregate((a) => ({
      count: a.count(),
      maxPosition: a.max('position'),
    }))

    if (agg.count >= MAX_CARDS_PER_DECK) {
      throw new FlashcardServiceError(
        'CARD_LIMIT_EXCEEDED',
        `Mỗi bộ thẻ chỉ chứa tối đa ${MAX_CARDS_PER_DECK} thẻ.`,
      )
    }

    const nextPosition = (agg.maxPosition ?? -1) + 1

    const created = await tx.orm.public.Flashcard.select(
      'id',
      'deckId',
      'front',
      'back',
      'hint',
      'frontImageUrl',
      'backImageUrl',
      'position',
      'createdAt',
      'updatedAt',
    ).create({
      deckId,
      front,
      back,
      hint,
      frontImageUrl,
      backImageUrl,
      position: nextPosition,
    })

    await tx.orm.public.FlashcardDeck.where({ id: deckId }).updateFirst({ updatedAt: now })

    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
      progress: toProgressView(null, now),
    }
  })
}

/**
 * Updates a Flashcard in place, strictly preserving `card.id` and its `FlashcardProgress`.
 */
export async function updateFlashcard(
  dbClient: PrismaDb,
  rawInput: UpdateFlashcardInput,
  options: { uploadDir?: string } = {},
): Promise<FlashcardItemData> {
  const parsed = updateFlashcardSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu cập nhật thẻ Flashcard không hợp lệ.',
    )
  }

  const { cardId, front, back, hint, frontImageUrl, backImageUrl } = parsed.data
  const now = new Date()
  const removedImageUrls: string[] = []

  const updatedItem = await dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.Flashcard.select(
      'id',
      'deckId',
      'frontImageUrl',
      'backImageUrl',
    )
      .include('progress', (p) =>
        p.select(
          'status',
          'intervalDays',
          'streak',
          'reviewCount',
          'lapseCount',
          'dueAt',
          'lastReviewedAt',
        ),
      )
      .first({ id: cardId })

    if (!existing) {
      throw new FlashcardServiceError('CARD_NOT_FOUND', 'Thẻ Flashcard không tồn tại.')
    }

    if (existing.frontImageUrl && existing.frontImageUrl !== frontImageUrl) {
      removedImageUrls.push(existing.frontImageUrl)
    }
    if (existing.backImageUrl && existing.backImageUrl !== backImageUrl) {
      removedImageUrls.push(existing.backImageUrl)
    }

    const updated = await tx.orm.public.Flashcard.where({ id: cardId })
      .select(
        'id',
        'deckId',
        'front',
        'back',
        'hint',
        'frontImageUrl',
        'backImageUrl',
        'position',
        'createdAt',
        'updatedAt',
      )
      .updateFirst({
        front,
        back,
        hint,
        frontImageUrl,
        backImageUrl,
        updatedAt: now,
      })

    if (!updated) {
      throw new FlashcardServiceError('CARD_NOT_FOUND', 'Thẻ Flashcard không tồn tại.')
    }

    await tx.orm.public.FlashcardDeck.where({ id: existing.deckId }).updateFirst({
      updatedAt: now,
    })

    return {
      ...updated,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      progress: toProgressView(existing.progress, now),
    }
  })

  if (removedImageUrls.length > 0) {
    await cleanupUnreferencedUploads(dbClient, removedImageUrls, {
      uploadDir: options.uploadDir,
    })
  }

  return updatedItem
}

export async function deleteFlashcard(
  dbClient: PrismaDb,
  rawInput: DeleteFlashcardInput,
  options: { uploadDir?: string } = {},
): Promise<{ id: string; deckId: string }> {
  const parsed = deleteFlashcardSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu xóa thẻ không hợp lệ.',
    )
  }

  const { cardId } = parsed.data
  const candidateImageUrls: string[] = []
  const now = new Date()

  const deleted = await dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.Flashcard.select(
      'id',
      'deckId',
      'frontImageUrl',
      'backImageUrl',
    ).first({ id: cardId })

    if (!existing) {
      throw new FlashcardServiceError('CARD_NOT_FOUND', 'Thẻ Flashcard cần xóa không tồn tại.')
    }

    if (existing.frontImageUrl) candidateImageUrls.push(existing.frontImageUrl)
    if (existing.backImageUrl) candidateImageUrls.push(existing.backImageUrl)

    await tx.orm.public.Flashcard.where({ id: cardId }).deleteFirst()

    // Re-pack remaining positions cleanly
    const remaining = await tx.orm.public.Flashcard.where({ deckId: existing.deckId })
      .select('id', 'position')
      .orderBy([(c) => c.position.asc(), (c) => c.id.asc()])
      .all()

    for (let i = 0; i < remaining.length; i += 1) {
      const card = remaining[i]!
      if (card.position !== i) {
        await tx.orm.public.Flashcard.where({ id: card.id }).updateFirst({ position: i })
      }
    }

    await tx.orm.public.FlashcardDeck.where({ id: existing.deckId }).updateFirst({
      updatedAt: now,
    })

    return { id: existing.id, deckId: existing.deckId }
  })

  if (candidateImageUrls.length > 0) {
    await cleanupUnreferencedUploads(dbClient, candidateImageUrls, {
      uploadDir: options.uploadDir,
    })
  }

  return deleted
}

export async function reorderFlashcards(
  dbClient: PrismaDb,
  rawInput: ReorderFlashcardsInput,
): Promise<{ deckId: string; orderedCardIds: string[] }> {
  const parsed = reorderFlashcardsSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Danh sách sắp xếp thẻ không hợp lệ.',
    )
  }

  const { deckId, orderedCardIds } = parsed.data
  const uniqueIds = new Set(orderedCardIds)
  if (uniqueIds.size !== orderedCardIds.length) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      'Danh sách sắp xếp chứa mã thẻ bị trùng lặp.',
    )
  }

  return dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.Flashcard.where({ deckId }).select('id', 'position').all()
    if (existing.length !== orderedCardIds.length) {
      throw new FlashcardServiceError(
        'VALIDATION_ERROR',
        'Danh sách sắp xếp không khớp toàn bộ số thẻ hiện có trong bộ thẻ.',
      )
    }

    const existingMap = new Map(existing.map((c) => [c.id, c.position]))
    for (const id of orderedCardIds) {
      if (!existingMap.has(id)) {
        throw new FlashcardServiceError(
          'CARD_NOT_FOUND',
          'Một hoặc nhiều thẻ trong danh sách sắp xếp không thuộc bộ thẻ này.',
        )
      }
    }

    for (let i = 0; i < orderedCardIds.length; i += 1) {
      const id = orderedCardIds[i]!
      if (existingMap.get(id) !== i) {
        await tx.orm.public.Flashcard.where({ id }).updateFirst({ position: i })
      }
    }

    await tx.orm.public.FlashcardDeck.where({ id: deckId }).updateFirst({
      updatedAt: new Date(),
    })

    return { deckId, orderedCardIds }
  })
}

export async function recordFlashcardReview(
  dbClient: PrismaDb,
  rawInput: RecordFlashcardReviewInput,
  options: { now?: Date } = {},
): Promise<RecordReviewResult> {
  const parsed = recordFlashcardReviewSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu ghi nhận lượt ôn thẻ không hợp lệ.',
    )
  }

  const { cardId, cardKind, rating, hadAgainInSession } = parsed.data
  const now = options.now ?? new Date()

  return dbClient.transaction(async (tx) => {
    if (cardKind === 'quiz_question') {
      const question = await tx.orm.public.Question.select('id')
        .include('flashcardProgress', (p) =>
          p.select(
            'id',
            'status',
            'intervalDays',
            'streak',
            'reviewCount',
            'lapseCount',
            'dueAt',
            'lastReviewedAt',
          ),
        )
        .first({ id: cardId })

      if (!question) {
        throw new FlashcardServiceError(
          'CARD_NOT_FOUND',
          'Câu hỏi tương ứng không tồn tại hoặc đã bị xóa.',
        )
      }

      const nextState = computeNextSrsState(question.flashcardProgress, rating, {
        now,
        hadAgainInSession,
      })

      if (question.flashcardProgress) {
        await tx.orm.public.QuestionFlashcardProgress.where({
          id: question.flashcardProgress.id,
        }).updateFirst({
          status: nextState.status,
          intervalDays: nextState.intervalDays,
          streak: nextState.streak,
          reviewCount: nextState.reviewCount,
          lapseCount: nextState.lapseCount,
          dueAt: nextState.dueAt,
          lastReviewedAt: nextState.lastReviewedAt,
          updatedAt: now,
        })
      } else {
        await tx.orm.public.QuestionFlashcardProgress.create({
          questionId: cardId,
          status: nextState.status,
          intervalDays: nextState.intervalDays,
          streak: nextState.streak,
          reviewCount: nextState.reviewCount,
          lapseCount: nextState.lapseCount,
          dueAt: nextState.dueAt,
          lastReviewedAt: nextState.lastReviewedAt,
        })
      }

      return {
        cardId,
        progress: toProgressView(nextState, now),
      }
    }

    const card = await tx.orm.public.Flashcard.select('id')
      .include('progress', (p) =>
        p.select(
          'id',
          'status',
          'intervalDays',
          'streak',
          'reviewCount',
          'lapseCount',
          'dueAt',
          'lastReviewedAt',
        ),
      )
      .first({ id: cardId })

    if (!card) {
      throw new FlashcardServiceError('CARD_NOT_FOUND', 'Thẻ Flashcard không tồn tại.')
    }

    const nextState = computeNextSrsState(card.progress, rating, {
      now,
      hadAgainInSession,
    })

    if (card.progress) {
      await tx.orm.public.FlashcardProgress.where({ id: card.progress.id }).updateFirst({
        status: nextState.status,
        intervalDays: nextState.intervalDays,
        streak: nextState.streak,
        reviewCount: nextState.reviewCount,
        lapseCount: nextState.lapseCount,
        dueAt: nextState.dueAt,
        lastReviewedAt: nextState.lastReviewedAt,
        updatedAt: now,
      })
    } else {
      await tx.orm.public.FlashcardProgress.create({
        flashcardId: cardId,
        status: nextState.status,
        intervalDays: nextState.intervalDays,
        streak: nextState.streak,
        reviewCount: nextState.reviewCount,
        lapseCount: nextState.lapseCount,
        dueAt: nextState.dueAt,
        lastReviewedAt: nextState.lastReviewedAt,
      })
    }

    return {
      cardId,
      progress: toProgressView(nextState, now),
    }
  })
}

export async function resetDeckProgress(
  dbClient: PrismaDb,
  rawInput: ResetDeckProgressInput,
): Promise<ResetDeckProgressResult> {
  const parsed = resetDeckProgressSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Mã bộ thẻ cần đặt lại tiến độ không hợp lệ.',
    )
  }

  const { deckId } = parsed.data

  return dbClient.transaction(async (tx) => {
    const deck = await tx.orm.public.FlashcardDeck.select('id').first({ id: deckId })
    if (!deck) {
      throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ Flashcard không tồn tại.')
    }

    const cards = await tx.orm.public.Flashcard.where({ deckId }).select('id').all()
    if (cards.length === 0) {
      return { deckId, resetCount: 0 }
    }

    let resetCount = 0
    for (const idChunk of chunkArray(
      cards.map((c) => c.id),
      IN_QUERY_CHUNK_SIZE,
    )) {
      resetCount += await tx.orm.public.FlashcardProgress.where((p) =>
        p.flashcardId.in(idChunk),
      ).deleteAndCount()
    }

    return { deckId, resetCount }
  })
}

export async function setQuizSetFlashcardEnabled(
  dbClient: PrismaDb,
  rawInput: SetQuizSetFlashcardEnabledInput,
): Promise<SetQuizSetFlashcardEnabledResult> {
  const parsed = setQuizSetFlashcardEnabledSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu bật/tắt Flashcard cho bộ đề không hợp lệ.',
    )
  }

  const { quizSetId, enabled } = parsed.data
  const existing = await dbClient.orm.public.QuizSet.select('id', 'title').first({ id: quizSetId })
  if (!existing) {
    throw new FlashcardServiceError(
      'QUIZ_SET_NOT_FOUND',
      'Bộ đề trắc nghiệm không tồn tại hoặc đã bị xóa.',
    )
  }

  // Keep existing QuestionFlashcardProgress rows intact when disabling so re-enabling resumes SRS.
  await dbClient.orm.public.QuizSet.where({ id: quizSetId }).updateFirst({
    flashcardEnabled: enabled,
  })

  return {
    quizSetId: existing.id,
    flashcardEnabled: enabled,
    title: existing.title,
  }
}

export async function resetQuizSetFlashcardProgress(
  dbClient: PrismaDb,
  rawInput: ResetQuizSetFlashcardProgressInput,
): Promise<ResetQuizSetFlashcardProgressResult> {
  const parsed = resetQuizSetFlashcardProgressSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Mã bộ đề cần đặt lại tiến độ SRS không hợp lệ.',
    )
  }

  const { quizSetId } = parsed.data

  return dbClient.transaction(async (tx) => {
    const quizSet = await tx.orm.public.QuizSet.select('id').first({ id: quizSetId })
    if (!quizSet) {
      throw new FlashcardServiceError(
        'QUIZ_SET_NOT_FOUND',
        'Bộ đề trắc nghiệm không tồn tại hoặc đã bị xóa.',
      )
    }

    const questions = await tx.orm.public.Question.where({ quizSetId }).select('id').all()
    if (questions.length === 0) {
      return { quizSetId, resetCount: 0 }
    }

    let resetCount = 0
    for (const idChunk of chunkArray(
      questions.map((q) => q.id),
      IN_QUERY_CHUNK_SIZE,
    )) {
      resetCount += await tx.orm.public.QuestionFlashcardProgress.where((p) =>
        p.questionId.in(idChunk),
      ).deleteAndCount()
    }

    return { quizSetId, resetCount }
  })
}

export async function importFlashcardDeck(
  dbClient: PrismaDb,
  rawInput: ImportFlashcardDeckInput,
): Promise<ImportFlashcardDeckData> {
  const parsed = importFlashcardDeckInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FlashcardServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu Import bộ thẻ không hợp lệ.',
    )
  }

  const { folderId, rawJson, titleOverride, descriptionOverride, tagIds, newTagNames } = parsed.data

  if (Buffer.byteLength(rawJson, 'utf8') > MAX_FLASHCARD_IMPORT_BYTES) {
    throw new FlashcardServiceError(
      'PAYLOAD_TOO_LARGE',
      `Nội dung JSON bộ thẻ vượt quá giới hạn tối đa ${(MAX_FLASHCARD_IMPORT_BYTES / (1024 * 1024)).toFixed(0)} MB.`,
    )
  }

  const validation = validateFlashcardImportJson(rawJson)
  if (!validation.valid || !validation.data) {
    throw new FlashcardServiceError(
      'INVALID_JSON',
      validation.errors[0]?.message ?? 'Nội dung JSON bộ thẻ không hợp lệ.',
      validation.errors,
    )
  }

  const normalized = validation.data
  const finalTitle = titleOverride ?? normalized.title
  const finalDescription =
    descriptionOverride !== undefined ? descriptionOverride : normalized.description

  try {
    return await dbClient.transaction(async (tx) => {
      const folder = await tx.orm.public.Folder.select('id', 'name').first({ id: folderId })
      if (!folder) {
        throw new FlashcardServiceError(
          'FOLDER_NOT_FOUND',
          'Thư mục đích không tồn tại hoặc đã bị xóa.',
        )
      }

      const createdDeck = await tx.orm.public.FlashcardDeck.select('id', 'title').create({
        folderId: folder.id,
        title: finalTitle,
        description: finalDescription,
      })

      const effectiveNewTagNames =
        tagIds.length === 0 && newTagNames.length === 0 ? normalized.tags : newTagNames

      let attachedTagCount = 0
      if (tagIds.length > 0 || effectiveNewTagNames.length > 0) {
        const attached = await resolveAndAttachDeckTagsInTx(tx, createdDeck.id, {
          tagIds,
          newTagNames: effectiveNewTagNames,
        })
        attachedTagCount = attached.tags.length
      }

      // Preserve non-colliding UUIDs from JSON; regenerate if already used in DB
      const candidateIds = normalized.cards
        .map((c) => c.id)
        .filter((id): id is string => id !== null)

      const existingCardIds = new Set<string>()
      for (const idChunk of chunkArray(candidateIds, IN_QUERY_CHUNK_SIZE)) {
        const rows = await tx.orm.public.Flashcard.where((c) => c.id.in(idChunk))
          .select('id')
          .all()
        for (const row of rows) {
          existingCardIds.add(row.id.toLowerCase())
        }
      }

      let regeneratedDuplicateIdCount = 0
      const cardRows = normalized.cards.map((card, position) => {
        let assignedId: string
        if (card.id !== null && !existingCardIds.has(card.id.toLowerCase())) {
          assignedId = card.id.toLowerCase()
          existingCardIds.add(assignedId)
        } else {
          assignedId = crypto.randomUUID()
          existingCardIds.add(assignedId)
          if (card.id !== null) {
            regeneratedDuplicateIdCount += 1
          }
        }

        return {
          id: assignedId,
          deckId: createdDeck.id,
          front: card.front,
          back: card.back,
          hint: card.hint,
          frontImageUrl: card.frontImageUrl,
          backImageUrl: card.backImageUrl,
          position,
        }
      })

      for (const chunk of chunkArray(cardRows, INSERT_CHUNK_SIZE)) {
        await tx.orm.public.Flashcard.createAndCount(chunk)
      }

      return {
        deckId: createdDeck.id,
        folderId: folder.id,
        folderName: folder.name,
        title: createdDeck.title,
        cardCount: cardRows.length,
        tagCount: attachedTagCount,
        regeneratedDuplicateIdCount,
        warningCount: validation.warnings.length,
      }
    })
  } catch (error) {
    if (error instanceof FlashcardServiceError) throw error
    if (error instanceof TagServiceError) {
      throw new FlashcardServiceError('TAG_ERROR', error.message)
    }
    throw error
  }
}

export interface FlashcardDeckExportResult {
  filenames: ExportFilenamePair
  payload: FlashcardDeckExportPayload
}

/**
 * Level 1 Export: Single clean FlashcardDeck (no SRS progress / review history).
 */
export async function exportFlashcardDeck(
  dbClient: PrismaDb,
  deckId: string,
): Promise<FlashcardDeckExportResult> {
  if (!isValidExportUuid(deckId)) {
    throw new FlashcardServiceError('VALIDATION_ERROR', 'Mã định danh bộ thẻ không đúng chuẩn UUID.')
  }

  const deck = await dbClient.orm.public.FlashcardDeck.select('id', 'title', 'description')
    .include('flashcardDeckTags', (dt) =>
      dt.select('tagId').include('tag', (t) => t.select('id', 'name')),
    )
    .include('cards', (c) =>
      c
        .select('id', 'front', 'back', 'hint', 'frontImageUrl', 'backImageUrl', 'position')
        .orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
    )
    .first({ id: deckId })

  if (!deck) {
    throw new FlashcardServiceError('DECK_NOT_FOUND', 'Bộ thẻ Flashcard không tồn tại hoặc đã bị xóa.')
  }

  if (deck.cards.length === 0) {
    throw new FlashcardServiceError(
      'DECK_EMPTY',
      'Bộ thẻ chưa có thẻ nào nên chưa thể xuất JSON lẻ. Hãy thêm ít nhất 1 thẻ, hoặc dùng Xuất nhánh thư mục / Sao lưu toàn bộ.',
    )
  }

  const tags = deck.flashcardDeckTags
    .map((link) => link.tag)
    .filter((tag): tag is { id: string; name: string } => Boolean(tag))
    .sort(compareTags)
    .map((tag) => tag.name)

  const cards: ExportFlashcardPayload[] = deck.cards.map((card) => ({
    id: card.id,
    front: card.front,
    back: card.back,
    hint: card.hint,
    frontImageUrl: card.frontImageUrl,
    backImageUrl: card.backImageUrl,
  }))

  const exportedAt = new Date()
  const payload: FlashcardDeckExportPayload = {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportType: 'flashcard_deck',
    exportedAt: exportedAt.toISOString(),
    title: deck.title,
    description: deck.description,
    tags,
    cards,
  }

  return {
    filenames: buildExportFilename('flashcard-deck', deck.title, exportedAt),
    payload,
  }
}
