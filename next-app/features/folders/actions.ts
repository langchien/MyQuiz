'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/prisma'
import {
  createFolderSchema,
  deleteFolderSchema,
  deleteQuizSetSchema,
  moveFolderSchema,
  moveQuizSetSchema,
  renameFolderSchema,
  type CreateFolderInput,
  type DeleteFolderInput,
  type DeleteFolderResult,
  type DeleteQuizSetInput,
  type FolderActionResult,
  type FolderMutationData,
  type MoveFolderInput,
  type MoveQuizSetInput,
  type QuizSetMutationData,
  type RenameFolderInput,
} from './schemas'
import {
  FolderServiceError,
  createFolder,
  deleteFolder,
  deleteQuizSet,
  moveFolder,
  moveQuizSet,
  renameFolder,
} from './service'

async function runFolderAction<TInput, TResult>(
  schema: z.ZodType<TInput>,
  rawInput: unknown,
  handler: (validated: TInput) => Promise<TResult>,
): Promise<FolderActionResult<TResult>> {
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
    if (error instanceof FolderServiceError) {
      return {
        ok: false,
        code: error.code,
        error: error.message,
      }
    }
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Đã xảy ra lỗi khi cập nhật cơ sở dữ liệu. Vui lòng thử lại.',
    }
  }
}

export async function createFolderAction(
  input: CreateFolderInput,
): Promise<FolderActionResult<FolderMutationData>> {
  return runFolderAction(createFolderSchema, input, (validated) => createFolder(db, validated))
}

export async function renameFolderAction(
  input: RenameFolderInput,
): Promise<FolderActionResult<FolderMutationData>> {
  return runFolderAction(renameFolderSchema, input, (validated) => renameFolder(db, validated))
}

export async function moveFolderAction(
  input: MoveFolderInput,
): Promise<FolderActionResult<FolderMutationData>> {
  return runFolderAction(moveFolderSchema, input, (validated) => moveFolder(db, validated))
}

export async function deleteFolderAction(
  input: DeleteFolderInput,
): Promise<FolderActionResult<DeleteFolderResult>> {
  return runFolderAction(deleteFolderSchema, input, (validated) => deleteFolder(db, validated))
}

export async function moveQuizSetAction(
  input: MoveQuizSetInput,
): Promise<FolderActionResult<QuizSetMutationData>> {
  return runFolderAction(moveQuizSetSchema, input, (validated) => moveQuizSet(db, validated))
}

export async function deleteQuizSetAction(
  input: DeleteQuizSetInput,
): Promise<FolderActionResult<QuizSetMutationData>> {
  return runFolderAction(deleteQuizSetSchema, input, (validated) => deleteQuizSet(db, validated))
}
