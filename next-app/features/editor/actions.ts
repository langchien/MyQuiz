'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/prisma'
import {
  createQuestionInputSchema,
  createQuizSetInputSchema,
  deleteQuestionInputSchema,
  reorderQuestionsInputSchema,
  updateQuestionInputSchema,
  updateQuizSetMetaInputSchema,
  type CreateQuestionInput,
  type CreateQuizSetData,
  type CreateQuizSetInput,
  type DeleteQuestionData,
  type DeleteQuestionInput,
  type EditableQuestion,
  type EditorActionResult,
  type ReorderQuestionsData,
  type ReorderQuestionsInput,
  type UpdateQuestionInput,
  type UpdateQuizSetMetaData,
  type UpdateQuizSetMetaInput,
} from './schemas'
import {
  EditorServiceError,
  createQuestion,
  createQuizSet,
  deleteQuestion,
  reorderQuestions,
  updateQuestion,
  updateQuizSetMeta,
} from './service'

async function runEditorAction<TOutput, TResult>(
  schema: z.ZodType<TOutput, unknown>,
  rawInput: unknown,
  handler: (validated: TOutput) => Promise<TResult>,
): Promise<EditorActionResult<TResult>> {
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
    if (error instanceof EditorServiceError) {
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
        error: error.issues[0]?.message ?? 'Dữ liệu đầu vào không hợp lệ.',
      }
    }
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Đã xảy ra lỗi khi cập nhật cơ sở dữ liệu. Vui lòng thử lại.',
    }
  }
}

export async function createQuizSetAction(
  input: CreateQuizSetInput,
): Promise<EditorActionResult<CreateQuizSetData>> {
  return runEditorAction(createQuizSetInputSchema, input, (validated) =>
    createQuizSet(db, validated),
  )
}

export async function updateQuizSetMetaAction(
  input: UpdateQuizSetMetaInput,
): Promise<EditorActionResult<UpdateQuizSetMetaData>> {
  return runEditorAction(updateQuizSetMetaInputSchema, input, (validated) =>
    updateQuizSetMeta(db, validated),
  )
}

export async function createQuestionAction(
  input: CreateQuestionInput,
): Promise<EditorActionResult<EditableQuestion>> {
  return runEditorAction(createQuestionInputSchema, input, (validated) =>
    createQuestion(db, validated),
  )
}

export async function updateQuestionAction(
  input: UpdateQuestionInput,
): Promise<EditorActionResult<EditableQuestion>> {
  return runEditorAction(updateQuestionInputSchema, input, (validated) =>
    updateQuestion(db, validated),
  )
}

export async function deleteQuestionAction(
  input: DeleteQuestionInput,
): Promise<EditorActionResult<DeleteQuestionData>> {
  return runEditorAction(deleteQuestionInputSchema, input, (validated) =>
    deleteQuestion(db, validated),
  )
}

export async function reorderQuestionsAction(
  input: ReorderQuestionsInput,
): Promise<EditorActionResult<ReorderQuestionsData>> {
  return runEditorAction(reorderQuestionsInputSchema, input, (validated) =>
    reorderQuestions(db, validated),
  )
}
