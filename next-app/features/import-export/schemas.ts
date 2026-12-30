import { z } from 'zod'
import { uuidSchema } from '@/features/folders/schemas'
import { newTagNamesArraySchema, tagIdsArraySchema } from '@/features/tags/schemas'
import type {
  JsonExtractionResult,
  QuizImportIssue,
  QuizImportValidationResult,
} from '@/lib/quiz-json-schema'

export const QUIZ_TITLE_MAX_LENGTH = 200
export const QUIZ_DESCRIPTION_MAX_LENGTH = 1000
export const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024 // 2 MB
export const MAX_QUESTIONS_PER_IMPORT = 500

export const quizTitleSchema = z
  .string()
  .trim()
  .min(1, 'Tên bộ đề không được để trống.')
  .max(QUIZ_TITLE_MAX_LENGTH, `Tên bộ đề tối đa ${QUIZ_TITLE_MAX_LENGTH} ký tự.`)

export const quizDescriptionSchema = z
  .string()
  .trim()
  .max(QUIZ_DESCRIPTION_MAX_LENGTH, `Mô tả bộ đề tối đa ${QUIZ_DESCRIPTION_MAX_LENGTH} ký tự.`)
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()

export const importQuizSetInputSchema = z.object({
  folderId: uuidSchema,
  rawJson: z.string().trim().min(1, 'Nội dung JSON đang trống.'),
  titleOverride: quizTitleSchema.optional(),
  descriptionOverride: quizDescriptionSchema.optional(),
  tagIds: tagIdsArraySchema.optional().default([]),
  newTagNames: newTagNamesArraySchema.optional().default([]),
})

export type ImportQuizSetInput = z.input<typeof importQuizSetInputSchema>
export type ValidatedImportQuizSetInput = z.infer<typeof importQuizSetInputSchema>

export type ImportErrorCode =
  | 'VALIDATION_ERROR'
  | 'PAYLOAD_TOO_LARGE'
  | 'TOO_MANY_QUESTIONS'
  | 'INVALID_QUIZ_JSON'
  | 'FOLDER_NOT_FOUND'
  | 'TAG_NOT_FOUND'
  | 'TAG_LIMIT_EXCEEDED'
  | 'INTERNAL_ERROR'

export interface ImportQuizSetData {
  quizSetId: string
  folderId: string
  folderName: string
  title: string
  description: string | null
  questionCount: number
  optionCount: number
  tagCount: number
  preservedQuestionIdCount: number
  generatedQuestionIdCount: number
  regeneratedDuplicateIdCount: number
  warningCount: number
}

export type ImportActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ImportErrorCode; error: string; issues?: QuizImportIssue[] }

export type PreviewQuestionStatus = 'valid' | 'warning' | 'error'

export interface PreviewOptionItem {
  optionNumber: number
  text: string
  isCorrect: boolean | null
  explanation: string | null
}

export interface PreviewQuestionItem {
  questionNumber: number
  id: string | null
  type: string
  content: string
  hint: string | null
  explanation: string | null
  imageUrl: string | null
  explanationImageUrl: string | null
  caseSensitive: boolean
  acceptedAnswers: string[]
  options: PreviewOptionItem[]
  status: PreviewQuestionStatus
  errors: QuizImportIssue[]
  warnings: QuizImportIssue[]
}

export interface QuizImportPreviewReport {
  validation: QuizImportValidationResult
  extraction: JsonExtractionResult
  suggestedTitle: string
  suggestedDescription: string
  suggestedTags: string[]
  rootErrors: QuizImportIssue[]
  rootWarnings: QuizImportIssue[]
  questions: PreviewQuestionItem[]
}
