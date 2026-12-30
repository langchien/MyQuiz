'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { SetQuizSetTagsResult } from '@/features/tags/schemas'
import { db } from '@/lib/prisma'
import {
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
  type FlashcardActionResult,
  type FlashcardDeckMutationData,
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
import {
  FlashcardServiceError,
  createFlashcard,
  createFlashcardDeck,
  deleteFlashcard,
  deleteFlashcardDeck,
  importFlashcardDeck,
  moveFlashcardDeck,
  recordFlashcardReview,
  reorderFlashcards,
  resetDeckProgress,
  resetQuizSetFlashcardProgress,
  setFlashcardDeckTags,
  setQuizSetFlashcardEnabled,
  updateFlashcard,
  updateFlashcardDeckMetadata,
} from './service'

async function runFlashcardAction<TInput, TResult>(
  schema: z.ZodType<TInput>,
  rawInput: unknown,
  handler: (validated: TInput) => Promise<TResult>,
  options: { revalidate?: boolean } = {},
): Promise<FlashcardActionResult<TResult>> {
  const parsed = schema.safeParse(rawInput)
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues[0]?.message ?? 'Dữ liệu đầu vào không hợp lệ.',
    }
  }

  try {
    const data = await handler(parsed.data)
    if (options.revalidate !== false) {
      revalidatePath('/', 'layout')
    }
    return { ok: true, data }
  } catch (error) {
    if (error instanceof FlashcardServiceError) {
      return {
        ok: false,
        code: error.code,
        error: error.message,
        issues: error.issues,
      }
    }
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Đã xảy ra lỗi khi cập nhật dữ liệu Flashcard. Vui lòng thử lại.',
    }
  }
}

export async function createFlashcardDeckAction(
  input: CreateFlashcardDeckInput,
): Promise<FlashcardActionResult<FlashcardDeckMutationData>> {
  return runFlashcardAction(createFlashcardDeckSchema, input, (validated) =>
    createFlashcardDeck(db, validated),
  )
}

export async function updateFlashcardDeckMetadataAction(
  input: UpdateFlashcardDeckMetadataInput,
): Promise<FlashcardActionResult<FlashcardDeckMutationData>> {
  return runFlashcardAction(updateFlashcardDeckMetadataSchema, input, (validated) =>
    updateFlashcardDeckMetadata(db, validated),
  )
}

export async function moveFlashcardDeckAction(
  input: MoveFlashcardDeckInput,
): Promise<FlashcardActionResult<FlashcardDeckMutationData>> {
  return runFlashcardAction(moveFlashcardDeckSchema, input, (validated) =>
    moveFlashcardDeck(db, validated),
  )
}

export async function deleteFlashcardDeckAction(
  input: DeleteFlashcardDeckInput,
): Promise<FlashcardActionResult<FlashcardDeckMutationData>> {
  return runFlashcardAction(deleteFlashcardDeckSchema, input, (validated) =>
    deleteFlashcardDeck(db, validated),
  )
}

export async function setFlashcardDeckTagsAction(
  input: SetFlashcardDeckTagsInput,
): Promise<FlashcardActionResult<Omit<SetQuizSetTagsResult, 'quizSetId'> & { deckId: string }>> {
  return runFlashcardAction(setFlashcardDeckTagsSchema, input, (validated) =>
    setFlashcardDeckTags(db, validated),
  )
}

export async function createFlashcardAction(
  input: CreateFlashcardInput,
): Promise<FlashcardActionResult<FlashcardItemData>> {
  return runFlashcardAction(createFlashcardSchema, input, (validated) =>
    createFlashcard(db, validated),
  )
}

export async function updateFlashcardAction(
  input: UpdateFlashcardInput,
): Promise<FlashcardActionResult<FlashcardItemData>> {
  return runFlashcardAction(updateFlashcardSchema, input, (validated) =>
    updateFlashcard(db, validated),
  )
}

export async function deleteFlashcardAction(
  input: DeleteFlashcardInput,
): Promise<FlashcardActionResult<{ id: string; deckId: string }>> {
  return runFlashcardAction(deleteFlashcardSchema, input, (validated) =>
    deleteFlashcard(db, validated),
  )
}

export async function reorderFlashcardsAction(
  input: ReorderFlashcardsInput,
): Promise<FlashcardActionResult<{ deckId: string; orderedCardIds: string[] }>> {
  return runFlashcardAction(reorderFlashcardsSchema, input, (validated) =>
    reorderFlashcards(db, validated),
  )
}

export async function recordFlashcardReviewAction(
  input: RecordFlashcardReviewInput,
): Promise<FlashcardActionResult<RecordReviewResult>> {
  return runFlashcardAction(
    recordFlashcardReviewSchema,
    input,
    (validated) => recordFlashcardReview(db, validated),
    { revalidate: true },
  )
}

export async function resetDeckProgressAction(
  input: ResetDeckProgressInput,
): Promise<FlashcardActionResult<ResetDeckProgressResult>> {
  return runFlashcardAction(resetDeckProgressSchema, input, (validated) =>
    resetDeckProgress(db, validated),
  )
}

export async function setQuizSetFlashcardEnabledAction(
  input: SetQuizSetFlashcardEnabledInput,
): Promise<FlashcardActionResult<SetQuizSetFlashcardEnabledResult>> {
  return runFlashcardAction(setQuizSetFlashcardEnabledSchema, input, (validated) =>
    setQuizSetFlashcardEnabled(db, validated),
  )
}

export async function resetQuizSetFlashcardProgressAction(
  input: ResetQuizSetFlashcardProgressInput,
): Promise<FlashcardActionResult<ResetQuizSetFlashcardProgressResult>> {
  return runFlashcardAction(resetQuizSetFlashcardProgressSchema, input, (validated) =>
    resetQuizSetFlashcardProgress(db, validated),
  )
}

export async function importFlashcardDeckAction(
  input: ImportFlashcardDeckInput,
): Promise<FlashcardActionResult<ImportFlashcardDeckData>> {
  return runFlashcardAction(importFlashcardDeckInputSchema, input, (validated) =>
    importFlashcardDeck(db, validated),
  )
}
