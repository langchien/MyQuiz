import { z } from 'zod'
import { isValidFolderUuid, uuidSchema } from '@/features/folders/schemas'
import { MAX_TAGS_PER_QUIZ_SET, TAG_NAME_MAX_LENGTH, validateTagName } from '@/lib/tag-utils'

export { MAX_TAGS_PER_QUIZ_SET, TAG_NAME_MAX_LENGTH }

export function isValidTagUuid(value: string): boolean {
  return isValidFolderUuid(value)
}

export const tagNameSchema = z
  .string()
  .superRefine((raw, ctx) => {
    const checked = validateTagName(raw)
    if (!checked.ok) {
      ctx.addIssue({
        code: 'custom',
        message: checked.error,
      })
    }
  })
  .transform((raw) => {
    const checked = validateTagName(raw)
    return checked.ok ? checked.name : raw.trim()
  })

export const tagIdsArraySchema = z
  .array(uuidSchema)
  .max(MAX_TAGS_PER_QUIZ_SET, `Mỗi bộ đề chỉ được gắn tối đa ${MAX_TAGS_PER_QUIZ_SET} Tag.`)

export const newTagNamesArraySchema = z
  .array(tagNameSchema)
  .max(MAX_TAGS_PER_QUIZ_SET, `Mỗi bộ đề chỉ được gắn tối đa ${MAX_TAGS_PER_QUIZ_SET} Tag.`)

export const createTagSchema = z.object({
  name: tagNameSchema,
})

export const renameTagSchema = z.object({
  id: uuidSchema,
  name: tagNameSchema,
})

export const deleteTagSchema = z.object({
  id: uuidSchema,
})

export const addTagToQuizSetSchema = z.object({
  quizSetId: uuidSchema,
  tagId: uuidSchema,
})

export const removeTagFromQuizSetSchema = z.object({
  quizSetId: uuidSchema,
  tagId: uuidSchema,
})

export const createAndAttachTagSchema = z.object({
  quizSetId: uuidSchema,
  name: tagNameSchema,
})

export const setQuizSetTagsSchema = z.object({
  quizSetId: uuidSchema,
  tagIds: tagIdsArraySchema.default([]),
  newTagNames: newTagNamesArraySchema.default([]),
})

export type CreateTagInput = z.input<typeof createTagSchema>
export type RenameTagInput = z.input<typeof renameTagSchema>
export type DeleteTagInput = z.input<typeof deleteTagSchema>
export type AddTagToQuizSetInput = z.input<typeof addTagToQuizSetSchema>
export type RemoveTagFromQuizSetInput = z.input<typeof removeTagFromQuizSetSchema>
export type CreateAndAttachTagInput = z.input<typeof createAndAttachTagSchema>
export type SetQuizSetTagsInput = z.input<typeof setQuizSetTagsSchema>

export type TagErrorCode =
  | 'VALIDATION_ERROR'
  | 'TAG_NOT_FOUND'
  | 'QUIZ_SET_NOT_FOUND'
  | 'DUPLICATE_NAME'
  | 'TAG_LIMIT_EXCEEDED'
  | 'INTERNAL_ERROR'

export type TagActionResult<T> =
  { ok: true; data: T } | { ok: false; code: TagErrorCode; error: string }

export interface TagSummary {
  id: string
  name: string
  normalizedName: string
}

export interface SidebarTagItem extends TagSummary {
  quizSetCount: number
  flashcardDeckCount: number
}

export interface SidebarTagData {
  ok: boolean
  tags: SidebarTagItem[]
  totalTags: number
  error?: string
}

export interface DeleteTagResult {
  id: string
  name: string
  detachedQuizSetCount: number
  detachedFlashcardDeckCount: number
}

export interface AttachTagResult {
  quizSetId: string
  tag: TagSummary
  attached: boolean
}

export interface DetachTagResult {
  quizSetId: string
  tagId: string
  detached: boolean
}

export interface CreateAndAttachTagResult {
  quizSetId: string
  tag: TagSummary
  created: boolean
  attached: boolean
}

export interface SetQuizSetTagsResult {
  quizSetId: string
  tags: TagSummary[]
  createdTags: TagSummary[]
}

export interface TaggedQuizSetItem {
  id: string
  folderId: string
  folderPath: string
  title: string
  description: string | null
  questionCount: number
  updatedAt: string
  tags: TagSummary[]
}

export interface TagDetailData {
  tag: {
    id: string
    name: string
    normalizedName: string
    quizSetCount: number
    createdAt: string
    updatedAt: string
  }
  quizSets: TaggedQuizSetItem[]
}
