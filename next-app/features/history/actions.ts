'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/prisma'
import {
  saveQuizAttemptInputSchema,
  type HistoryActionResult,
  type SaveQuizAttemptData,
  type SaveQuizAttemptInput,
} from './schemas'
import { HistoryServiceError, saveQuizAttempt } from './service'

export async function saveQuizAttemptAction(
  input: SaveQuizAttemptInput,
): Promise<HistoryActionResult<SaveQuizAttemptData>> {
  const parsed = saveQuizAttemptInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: parsed.error.issues[0]?.message ?? 'Dữ liệu lịch sử làm bài không hợp lệ.',
    }
  }

  try {
    const data = await saveQuizAttempt(db, parsed.data)
    if (!data.deduplicated) {
      revalidatePath('/mistakes')
      revalidatePath('/stats')
      revalidatePath('/', 'layout')
    }
    return { ok: true, data }
  } catch (error) {
    if (error instanceof HistoryServiceError) {
      return {
        ok: false,
        code: error.code,
        error: error.message,
      }
    }
    if (error instanceof z.ZodError) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        error: error.issues[0]?.message ?? 'Dữ liệu lịch sử làm bài không hợp lệ.',
      }
    }
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Đã xảy ra lỗi khi lưu lịch sử làm bài. Vui lòng thử lại.',
    }
  }
}
