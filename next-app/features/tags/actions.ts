'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/prisma'
import {
  addTagToQuizSetSchema,
  createAndAttachTagSchema,
  createTagSchema,
  deleteTagSchema,
  removeTagFromQuizSetSchema,
  renameTagSchema,
  setQuizSetTagsSchema,
  type AddTagToQuizSetInput,
  type AttachTagResult,
  type CreateAndAttachTagInput,
  type CreateAndAttachTagResult,
  type CreateTagInput,
  type DeleteTagInput,
  type DeleteTagResult,
  type DetachTagResult,
  type RemoveTagFromQuizSetInput,
  type RenameTagInput,
  type SetQuizSetTagsInput,
  type SetQuizSetTagsResult,
  type SidebarTagItem,
  type TagActionResult,
  type TagSummary,
} from './schemas'
import {
  TagServiceError,
  addTagToQuizSet,
  createAndAttachTag,
  createTag,
  deleteTag,
  removeTagFromQuizSet,
  renameTag,
  setQuizSetTags,
} from './service'

async function runTagAction<TOutput, TResult>(
  schema: z.ZodType<TOutput, unknown>,
  rawInput: unknown,
  handler: (validated: TOutput) => Promise<TResult>,
): Promise<TagActionResult<TResult>> {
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
    if (error instanceof TagServiceError) {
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
      error: 'Đã xảy ra lỗi khi cập nhật dữ liệu Tag. Vui lòng thử lại.',
    }
  }
}

export async function createTagAction(
  input: CreateTagInput,
): Promise<TagActionResult<SidebarTagItem>> {
  return runTagAction(createTagSchema, input, (validated) => createTag(db, validated))
}

export async function renameTagAction(input: RenameTagInput): Promise<TagActionResult<TagSummary>> {
  return runTagAction(renameTagSchema, input, (validated) => renameTag(db, validated))
}

export async function deleteTagAction(
  input: DeleteTagInput,
): Promise<TagActionResult<DeleteTagResult>> {
  return runTagAction(deleteTagSchema, input, (validated) => deleteTag(db, validated))
}

export async function addTagToQuizSetAction(
  input: AddTagToQuizSetInput,
): Promise<TagActionResult<AttachTagResult>> {
  return runTagAction(addTagToQuizSetSchema, input, (validated) => addTagToQuizSet(db, validated))
}

export async function removeTagFromQuizSetAction(
  input: RemoveTagFromQuizSetInput,
): Promise<TagActionResult<DetachTagResult>> {
  return runTagAction(removeTagFromQuizSetSchema, input, (validated) =>
    removeTagFromQuizSet(db, validated),
  )
}

export async function createAndAttachTagAction(
  input: CreateAndAttachTagInput,
): Promise<TagActionResult<CreateAndAttachTagResult>> {
  return runTagAction(createAndAttachTagSchema, input, (validated) =>
    createAndAttachTag(db, validated),
  )
}

export async function setQuizSetTagsAction(
  input: SetQuizSetTagsInput,
): Promise<TagActionResult<SetQuizSetTagsResult>> {
  return runTagAction(setQuizSetTagsSchema, input, (validated) => setQuizSetTags(db, validated))
}
