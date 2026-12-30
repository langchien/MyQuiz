import { z } from 'zod'
import {
  isValidFolderUuid,
  uuidSchema,
  type FolderBreadcrumbItem,
} from '@/features/folders/schemas'
import {
  QUIZ_DESCRIPTION_MAX_LENGTH,
  QUIZ_TITLE_MAX_LENGTH,
  quizDescriptionSchema,
  quizTitleSchema,
} from '@/features/import-export/schemas'
import { newTagNamesArraySchema, tagIdsArraySchema, type TagSummary } from '@/features/tags/schemas'
import {
  FILL_BLANK_ANSWER_MAX_LENGTH,
  MAX_FILL_BLANK_ANSWERS,
  MAX_OPTIONS_PER_QUESTION,
  MIN_FILL_BLANK_ANSWERS,
  MIN_MULTIPLE_CHOICE_CORRECT,
  MIN_OPTIONS_PER_QUESTION,
  SUPPORTED_QUESTION_TYPES,
  TRUE_FALSE_OPTION_COUNT,
  normalizeFillBlankAnswer,
  type SupportedQuestionType,
} from '@/lib/question-types'
import { isValidImageUrl } from '@/lib/quiz-json-schema'

export {
  FILL_BLANK_ANSWER_MAX_LENGTH,
  MAX_FILL_BLANK_ANSWERS,
  MAX_OPTIONS_PER_QUESTION,
  MIN_FILL_BLANK_ANSWERS,
  MIN_MULTIPLE_CHOICE_CORRECT,
  MIN_OPTIONS_PER_QUESTION,
  QUIZ_DESCRIPTION_MAX_LENGTH,
  QUIZ_TITLE_MAX_LENGTH,
  SUPPORTED_QUESTION_TYPES,
  TRUE_FALSE_OPTION_COUNT,
  type SupportedQuestionType,
}

export const QUESTION_CONTENT_MAX_LENGTH = 10_000
export const QUESTION_HINT_MAX_LENGTH = 4_000
export const QUESTION_EXPLANATION_MAX_LENGTH = 10_000
export const OPTION_TEXT_MAX_LENGTH = 2_000
export const OPTION_EXPLANATION_MAX_LENGTH = 4_000
export const IMAGE_URL_MAX_LENGTH = 2_048

export function isValidEditorUuid(value: string): boolean {
  return isValidFolderUuid(value)
}

function optionalTrimmedText(maxLen: number, label: string) {
  return z
    .string()
    .trim()
    .max(maxLen, `${label} tối đa ${maxLen} ký tự.`)
    .transform((value) => (value.length > 0 ? value : null))
    .nullable()
    .optional()
    .transform((value) => value ?? null)
}

function optionalImageUrl(label: string) {
  return z
    .union([z.string(), z.null()])
    .optional()
    .superRefine((value, ctx) => {
      if (value === undefined || value === null) return
      const trimmed = value.trim()
      if (trimmed.length === 0) return
      if (trimmed.length > IMAGE_URL_MAX_LENGTH) {
        ctx.addIssue({
          code: 'custom',
          message: `${label} tối đa ${IMAGE_URL_MAX_LENGTH} ký tự.`,
        })
        return
      }
      if (!isValidImageUrl(trimmed)) {
        ctx.addIssue({
          code: 'custom',
          message: `${label} không hợp lệ (chỉ chấp nhận ảnh tải lên /api/uploads/... hoặc đường dẫn http(s)://).`,
        })
      }
    })
    .transform((value): string | null | undefined => {
      if (value === undefined) return undefined
      if (value === null) return null
      const trimmed = value.trim()
      return trimmed.length > 0 ? trimmed : null
    })
}

export const editorQuestionTypeSchema = z.enum(SUPPORTED_QUESTION_TYPES)

export const editorOptionInputSchema = z.object({
  id: uuidSchema
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  text: z
    .string()
    .trim()
    .min(1, 'Nội dung phương án không được để trống.')
    .max(OPTION_TEXT_MAX_LENGTH, `Nội dung phương án tối đa ${OPTION_TEXT_MAX_LENGTH} ký tự.`),
  isCorrect: z.boolean(),
  explanation: optionalTrimmedText(OPTION_EXPLANATION_MAX_LENGTH, 'Giải thích phương án'),
})

export const createQuizSetInputSchema = z.object({
  folderId: uuidSchema,
  title: quizTitleSchema,
  description: quizDescriptionSchema.optional().transform((value) => value ?? null),
  tagIds: tagIdsArraySchema.optional().default([]),
  newTagNames: newTagNamesArraySchema.optional().default([]),
})

export const updateQuizSetMetaInputSchema = z.object({
  quizSetId: uuidSchema,
  title: quizTitleSchema,
  description: quizDescriptionSchema.optional().transform((value) => value ?? null),
})

const questionPayloadShape = {
  type: editorQuestionTypeSchema.optional().default('SINGLE_CHOICE'),
  caseSensitive: z.boolean().optional().default(false),
  content: z
    .string()
    .trim()
    .min(1, 'Nội dung câu hỏi không được để trống.')
    .max(
      QUESTION_CONTENT_MAX_LENGTH,
      `Nội dung câu hỏi tối đa ${QUESTION_CONTENT_MAX_LENGTH} ký tự.`,
    ),
  hint: optionalTrimmedText(QUESTION_HINT_MAX_LENGTH, 'Gợi ý'),
  explanation: optionalTrimmedText(QUESTION_EXPLANATION_MAX_LENGTH, 'Giải thích chung'),
  imageUrl: optionalImageUrl('Đường dẫn ảnh câu hỏi'),
  explanationImageUrl: optionalImageUrl('Đường dẫn ảnh giải thích'),
  options: z
    .array(editorOptionInputSchema)
    .min(1, 'Cần ít nhất 1 đáp án hoặc phương án.')
    .max(MAX_FILL_BLANK_ANSWERS, `Tối đa ${MAX_FILL_BLANK_ANSWERS} mục.`),
}

function refineQuestionPayload(
  data: {
    type: SupportedQuestionType
    caseSensitive: boolean
    options: ReadonlyArray<{ id: string | null; text: string; isCorrect: boolean }>
  },
  ctx: z.RefinementCtx,
): void {
  const correctCount = data.options.filter((opt) => opt.isCorrect).length
  const optionCount = data.options.length

  if (data.type === 'SINGLE_CHOICE') {
    if (optionCount < MIN_OPTIONS_PER_QUESTION) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: `Mỗi câu hỏi cần tối thiểu ${MIN_OPTIONS_PER_QUESTION} phương án.`,
      })
    } else if (optionCount > MAX_OPTIONS_PER_QUESTION) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: `Mỗi câu hỏi tối đa ${MAX_OPTIONS_PER_QUESTION} phương án.`,
      })
    } else if (correctCount !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Câu hỏi trắc nghiệm 1 đáp án phải chọn đúng 1 đáp án đúng.',
      })
    }
  } else if (data.type === 'MULTIPLE_CHOICE') {
    if (optionCount < MIN_OPTIONS_PER_QUESTION) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: `Mỗi câu hỏi cần tối thiểu ${MIN_OPTIONS_PER_QUESTION} phương án.`,
      })
    } else if (optionCount > MAX_OPTIONS_PER_QUESTION) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: `Mỗi câu hỏi tối đa ${MAX_OPTIONS_PER_QUESTION} phương án.`,
      })
    } else if (correctCount < MIN_MULTIPLE_CHOICE_CORRECT) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: `Câu hỏi nhiều đáp án phải chọn ít nhất ${MIN_MULTIPLE_CHOICE_CORRECT} đáp án đúng.`,
      })
    }
  } else if (data.type === 'TRUE_FALSE') {
    if (optionCount !== TRUE_FALSE_OPTION_COUNT) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: `Câu hỏi Đúng / Sai phải có đúng ${TRUE_FALSE_OPTION_COUNT} phương án.`,
      })
    } else if (correctCount !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Câu hỏi Đúng / Sai phải chọn đúng 1 đáp án đúng.',
      })
    }
  } else if (data.type === 'FILL_BLANK') {
    if (optionCount < MIN_FILL_BLANK_ANSWERS) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: `Câu hỏi điền từ cần ít nhất ${MIN_FILL_BLANK_ANSWERS} đáp án được chấp nhận.`,
      })
    } else if (optionCount > MAX_FILL_BLANK_ANSWERS) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: `Câu hỏi điền từ hỗ trợ tối đa ${MAX_FILL_BLANK_ANSWERS} đáp án được chấp nhận.`,
      })
    } else if (correctCount !== optionCount) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Mọi đáp án của câu hỏi điền từ phải được đánh dấu là đáp án đúng.',
      })
    }

    const seenNormalized = new Set<string>()
    for (let i = 0; i < data.options.length; i += 1) {
      const opt = data.options[i]!
      if (opt.text.length > FILL_BLANK_ANSWER_MAX_LENGTH) {
        ctx.addIssue({
          code: 'custom',
          path: ['options', i, 'text'],
          message: `Đáp án điền từ tối đa ${FILL_BLANK_ANSWER_MAX_LENGTH} ký tự.`,
        })
        continue
      }
      const key = normalizeFillBlankAnswer(opt.text, data.caseSensitive)
      if (seenNormalized.has(key)) {
        ctx.addIssue({
          code: 'custom',
          path: ['options', i, 'text'],
          message: 'Đáp án này bị trùng với một đáp án chấp nhận khác sau khi chuẩn hóa.',
        })
      } else {
        seenNormalized.add(key)
      }
    }
  }

  const seenOptionIds = new Set<string>()
  for (let i = 0; i < data.options.length; i += 1) {
    const optId = data.options[i]?.id?.toLowerCase()
    if (optId) {
      if (seenOptionIds.has(optId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['options', i, 'id'],
          message: 'Phát hiện mã phương án bị trùng lặp trong cùng câu hỏi.',
        })
      } else {
        seenOptionIds.add(optId)
      }
    }
  }
}

export const questionPayloadSchema = z
  .object(questionPayloadShape)
  .superRefine(refineQuestionPayload)

export const createQuestionInputSchema = z
  .object({
    ...questionPayloadShape,
    quizSetId: uuidSchema,
  })
  .superRefine(refineQuestionPayload)

export const updateQuestionInputSchema = z
  .object({
    ...questionPayloadShape,
    questionId: uuidSchema,
  })
  .superRefine(refineQuestionPayload)

export const deleteQuestionInputSchema = z.object({
  questionId: uuidSchema,
})

export const reorderQuestionsInputSchema = z
  .object({
    quizSetId: uuidSchema,
    orderedQuestionIds: z.array(uuidSchema).min(1, 'Danh sách thứ tự câu hỏi không được rỗng.'),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>()
    for (let i = 0; i < data.orderedQuestionIds.length; i += 1) {
      const id = data.orderedQuestionIds[i]!.toLowerCase()
      if (seen.has(id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['orderedQuestionIds', i],
          message: 'Danh sách sắp xếp chứa mã câu hỏi bị trùng lặp.',
        })
      } else {
        seen.add(id)
      }
    }
  })

export type EditorOptionInput = z.input<typeof editorOptionInputSchema>
export type ValidatedEditorOptionInput = z.output<typeof editorOptionInputSchema>
export type CreateQuizSetInput = z.input<typeof createQuizSetInputSchema>
export type UpdateQuizSetMetaInput = z.input<typeof updateQuizSetMetaInputSchema>
export type QuestionPayloadInput = z.input<typeof questionPayloadSchema>
export type CreateQuestionInput = z.input<typeof createQuestionInputSchema>
export type UpdateQuestionInput = z.input<typeof updateQuestionInputSchema>
export type DeleteQuestionInput = z.input<typeof deleteQuestionInputSchema>
export type ReorderQuestionsInput = z.input<typeof reorderQuestionsInputSchema>

export interface EditableOption {
  id: string
  text: string
  isCorrect: boolean
  explanation: string | null
  position: number
}

export interface EditableQuestion {
  id: string
  quizSetId: string
  type: SupportedQuestionType
  content: string
  hint: string | null
  explanation: string | null
  imageUrl: string | null
  explanationImageUrl: string | null
  caseSensitive: boolean
  position: number
  attemptAnswerCount: number
  options: EditableOption[]
}

export interface EditableQuizSetData {
  quizSet: {
    id: string
    folderId: string
    title: string
    description: string | null
    createdAt: string
    updatedAt: string
  }
  folder: {
    id: string
    name: string
  }
  ancestors: FolderBreadcrumbItem[]
  tags: TagSummary[]
  questions: EditableQuestion[]
}

export type EditorErrorCode =
  | 'VALIDATION_ERROR'
  | 'FOLDER_NOT_FOUND'
  | 'QUIZ_SET_NOT_FOUND'
  | 'QUESTION_NOT_FOUND'
  | 'TAG_NOT_FOUND'
  | 'TAG_LIMIT_EXCEEDED'
  | 'REORDER_MISMATCH'
  | 'INTERNAL_ERROR'

export type EditorActionResult<T> =
  { ok: true; data: T } | { ok: false; code: EditorErrorCode; error: string }

export interface CreateQuizSetData {
  id: string
  folderId: string
  title: string
  description: string | null
  tags: TagSummary[]
  createdAt: string
  updatedAt: string
}

export interface UpdateQuizSetMetaData {
  id: string
  folderId: string
  title: string
  description: string | null
  updatedAt: string
}

export interface DeleteQuestionData {
  deletedQuestionId: string
  quizSetId: string
  detachedHistoryCount: number
  remainingQuestionCount: number
}

export interface ReorderQuestionsData {
  quizSetId: string
  positions: Array<{ id: string; position: number }>
}
