import { z } from 'zod'
import type { FolderTreeNode } from '@/features/folders/schemas'
import type { PracticeOption, PracticeQuizData } from '@/features/quiz/schemas'
import type { TagMatchMode } from '@/features/search/schemas'
import type { SidebarTagItem } from '@/features/tags/schemas'
import type { SupportedQuestionType } from '@/lib/question-types'

export const MAX_MISTAKE_SESSION_QUESTIONS = 500
export const MAX_BULK_MISTAKE_IDS = 500
export const MAX_SELECTED_PRACTICE_IDS = 50
export const MAX_MISTAKE_FILTER_TAGS = 20
export const MISTAKE_LIMIT_PRESETS = [10, 20, 30] as const

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const mistakeUuidSchema = z.string().regex(UUID_REGEX, 'Mã định danh UUID không hợp lệ.')

export function isValidMistakeUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

export const mistakeStatusSchema = z.enum(['ACTIVE', 'RESOLVED'])
export type MistakeStatus = z.infer<typeof mistakeStatusSchema>

export const mistakeResolveReasonSchema = z.enum(['AUTO_CORRECT', 'MANUAL'])
export type MistakeResolveReason = z.infer<typeof mistakeResolveReasonSchema>

export const mistakeSortFieldSchema = z.enum(['lastWrongAt', 'wrongCount', 'quizSetTitle'])
export type MistakeSortField = z.infer<typeof mistakeSortFieldSchema>

export const mistakeSortDirectionSchema = z.enum(['desc', 'asc'])
export type MistakeSortDirection = z.infer<typeof mistakeSortDirectionSchema>

export const mistakeTagMatchModeSchema = z.enum(['any', 'all'])

export interface MistakeSyncSummary {
  addedCount: number
  reopenedCount: number
  incrementedCount: number
  autoResolvedCount: number
  keptWithHintCount: number
}

export interface MistakeQuestionDetail {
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
  options: PracticeOption[]
}

export interface MistakeItemTag {
  id: string
  name: string
}

export interface MistakeItem {
  id: string
  questionId: string
  status: MistakeStatus
  wrongCount: number
  firstWrongAtIso: string
  lastWrongAtIso: string
  resolvedAtIso: string | null
  resolvedReason: MistakeResolveReason | null
  question: MistakeQuestionDetail
  quizSetId: string
  quizSetTitle: string
  folderId: string
  folderName: string
  folderPath: string
  /** Danh sách ID thư mục từ gốc tới thư mục chứa bộ đề (phục vụ lọc đệ quy tức thì). */
  folderAncestorIds: string[]
  tags: MistakeItemTag[]
  isValidForPractice: boolean
}

export interface MistakeFilter {
  status: MistakeStatus
  folderId: string | null
  tagIds: string[]
  tagMatchMode: TagMatchMode
  query: string
}

export interface MistakeCountSummary {
  ok: boolean
  activeCount: number
  resolvedCount: number
  error?: string
}

export interface MistakeWorkspaceData {
  ok: boolean
  items: MistakeItem[]
  activeCount: number
  resolvedCount: number
  folderTree: FolderTreeNode[]
  tags: SidebarTagItem[]
  error?: string
}

export const bulkMistakeQuestionIdsSchema = z.object({
  questionIds: z
    .array(mistakeUuidSchema)
    .min(1, 'Cần chọn ít nhất một câu hỏi.')
    .max(MAX_BULK_MISTAKE_IDS, `Chỉ hỗ trợ thao tác tối đa ${MAX_BULK_MISTAKE_IDS} câu mỗi lần.`),
})

export type BulkMistakeQuestionIdsInput = z.infer<typeof bulkMistakeQuestionIdsSchema>

export interface MistakeMutationData {
  updatedCount: number
  questionIds: string[]
}

export type MistakeErrorCode = 'VALIDATION_ERROR' | 'INTERNAL_ERROR'

export type MistakeActionResult<T> =
  { ok: true; data: T } | { ok: false; code: MistakeErrorCode; error: string }

export const mistakePracticeInputSchema = z.object({
  folderId: mistakeUuidSchema.nullable().default(null),
  tagIds: z.array(mistakeUuidSchema).max(MAX_MISTAKE_FILTER_TAGS).default([]),
  tagMatchMode: mistakeTagMatchModeSchema.default('any'),
  query: z.string().trim().max(200).default(''),
  sortField: mistakeSortFieldSchema.default('lastWrongAt'),
  sortDirection: mistakeSortDirectionSchema.default('desc'),
  limit: z.number().int().min(1).max(MAX_MISTAKE_SESSION_QUESTIONS).nullable().default(null),
  shuffleQuestions: z.boolean().default(false),
  selectedQuestionIds: z.array(mistakeUuidSchema).max(MAX_SELECTED_PRACTICE_IDS).default([]),
})

export type MistakePracticeRawInput = z.input<typeof mistakePracticeInputSchema>
export type MistakePracticeInput = z.infer<typeof mistakePracticeInputSchema>

export type MistakePracticeQuizErrorCode =
  'VALIDATION_ERROR' | 'FOLDER_NOT_FOUND' | 'NO_MATCHING_MISTAKES'

export type MistakePracticeQuizResult =
  | {
      ok: true
      data: PracticeQuizData
      poolQuestionCount: number
      initialAttemptId: string
      shuffleQuestions: boolean
    }
  | {
      ok: false
      code: MistakePracticeQuizErrorCode
      message: string
      backHref: string
    }
