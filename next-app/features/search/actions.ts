'use server'

import { z } from 'zod'
import { db } from '@/lib/prisma'
import { fetchCustomPracticePreview } from './queries'
import {
  customPracticeFilterSchema,
  type CustomPracticeActionResult,
  type CustomPracticePreviewData,
} from './schemas'

const previewInputSchema = z.object({ filter: customPracticeFilterSchema })

export async function previewCustomPracticeAction(
  input: unknown,
): Promise<CustomPracticeActionResult<CustomPracticePreviewData>> {
  const parsed = previewInputSchema.safeParse({ filter: input })
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Bộ lọc làm bài tổng hợp không hợp lệ.',
    }
  }

  try {
    const data = await fetchCustomPracticePreview(db, parsed.data.filter)
    return { ok: true, data }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Không thể tính số câu khớp từ PostgreSQL.',
    }
  }
}
