'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getLocalUploadStorageStats, sweepOrphanUploads } from '@/lib/image-cleanup'
import { db } from '@/lib/prisma'
import {
  cleanupOrphanUploadsInputSchema,
  type CleanupOrphanUploadsData,
  type CleanupOrphanUploadsInput,
} from './export-schemas'
import {
  importQuizSetInputSchema,
  type ImportActionResult,
  type ImportQuizSetData,
  type ImportQuizSetInput,
} from './schemas'
import { ImportServiceError, importQuizSet } from './service'

async function runImportAction<TInput, TResult>(
  schema: z.ZodType<TInput>,
  rawInput: unknown,
  handler: (validated: TInput) => Promise<TResult>,
): Promise<ImportActionResult<TResult>> {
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
    revalidatePath('/', 'layout')
    return { ok: true, data }
  } catch (error) {
    if (error instanceof ImportServiceError) {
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
      error: 'Đã xảy ra lỗi khi lưu bộ đề vào cơ sở dữ liệu. Vui lòng thử lại.',
    }
  }
}

export async function importQuizSetAction(
  input: ImportQuizSetInput,
): Promise<ImportActionResult<ImportQuizSetData>> {
  return runImportAction(importQuizSetInputSchema, input, (validated) =>
    importQuizSet(db, validated),
  )
}

export async function cleanupOrphanUploadsAction(
  input: CleanupOrphanUploadsInput = {},
): Promise<ImportActionResult<CleanupOrphanUploadsData>> {
  return runImportAction(cleanupOrphanUploadsInputSchema, input, async (validated) => {
    const sweep = await sweepOrphanUploads(db, { minAgeMs: validated.minAgeMs })
    const remainingStats = await getLocalUploadStorageStats(db)
    return {
      deletedCount: sweep.deletedCount,
      freedBytes: sweep.freedBytes,
      skippedRecentCount: sweep.skippedRecentCount,
      failedCount: sweep.failedCount,
      remainingStats,
    }
  })
}
