'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/prisma'
import {
  bulkMistakeQuestionIdsSchema,
  type BulkMistakeQuestionIdsInput,
  type MistakeActionResult,
  type MistakeMutationData,
} from './schemas'
import { MistakeServiceError, markMistakesResolved, reopenMistakes } from './service'

function toMistakeActionError(error: unknown, fallbackMessage: string): MistakeActionResult<never> {
  if (error instanceof MistakeServiceError) {
    return { ok: false, code: error.code, error: error.message }
  }
  if (error instanceof z.ZodError) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: error.issues[0]?.message ?? fallbackMessage,
    }
  }
  return { ok: false, code: 'INTERNAL_ERROR', error: fallbackMessage }
}

export async function markMistakesResolvedAction(
  input: BulkMistakeQuestionIdsInput,
): Promise<MistakeActionResult<MistakeMutationData>> {
  const parsed = bulkMistakeQuestionIdsSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues[0]?.message ?? 'Danh sách câu hỏi không hợp lệ.',
    }
  }

  try {
    const data = await markMistakesResolved(db, parsed.data)
    revalidatePath('/mistakes')
    revalidatePath('/stats')
    revalidatePath('/', 'layout')
    return { ok: true, data }
  } catch (error) {
    return toMistakeActionError(error, 'Không thể đánh dấu đã thuộc. Vui lòng thử lại.')
  }
}

export async function reopenMistakesAction(
  input: BulkMistakeQuestionIdsInput,
): Promise<MistakeActionResult<MistakeMutationData>> {
  const parsed = bulkMistakeQuestionIdsSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues[0]?.message ?? 'Danh sách câu hỏi không hợp lệ.',
    }
  }

  try {
    const data = await reopenMistakes(db, parsed.data)
    revalidatePath('/mistakes')
    revalidatePath('/stats')
    revalidatePath('/', 'layout')
    return { ok: true, data }
  } catch (error) {
    return toMistakeActionError(
      error,
      'Không thể đưa câu hỏi lại vào Kho câu sai. Vui lòng thử lại.',
    )
  }
}
