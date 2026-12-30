import { z } from 'zod'
import { uuidSchema } from '@/features/folders/schemas'
import type { PracticeQuizData } from '@/features/quiz/schemas'

/** Khớp `MAX_ANSWERS_PER_ATTEMPT` của `features/history` để luôn lưu được lịch sử phiên. */
export const MAX_CUSTOM_PRACTICE_QUESTIONS = 500
export const MAX_FILTER_TAGS = 50
export const CUSTOM_PRACTICE_LIMIT_PRESETS = [10, 20, 30, 50] as const

export const tagMatchModeSchema = z.enum(['any', 'all'])
export type TagMatchMode = z.infer<typeof tagMatchModeSchema>

export const customPracticeFilterSchema = z.object({
  folderId: uuidSchema.nullable().default(null),
  tagIds: z.array(uuidSchema).max(MAX_FILTER_TAGS).default([]),
  tagMatchMode: tagMatchModeSchema.default('any'),
})

export const customPracticeSessionInputSchema = customPracticeFilterSchema.extend({
  limit: z.number().int().min(1).max(MAX_CUSTOM_PRACTICE_QUESTIONS).nullable().default(null),
  shuffleQuestions: z.boolean().default(true),
})

export type CustomPracticeFilter = z.infer<typeof customPracticeFilterSchema>
export type CustomPracticeFilterInput = z.input<typeof customPracticeFilterSchema>
export type CustomPracticeSessionInput = z.infer<typeof customPracticeSessionInputSchema>
export type CustomPracticeSessionRawInput = z.input<typeof customPracticeSessionInputSchema>

export interface SearchableQuizSetItem {
  id: string
  title: string
  folderId: string
  folderPath: string
}

export interface SearchableFlashcardDeckItem {
  id: string
  title: string
  folderId: string
  folderPath: string
  sourceKind?: 'standalone' | 'quiz_set'
}

export interface SearchableFolderItem {
  id: string
  name: string
  pathLabel: string
  totalQuizSetCount: number
  totalFlashcardDeckCount: number
}

export interface SearchableTagItem {
  id: string
  name: string
  quizSetCount: number
  flashcardDeckCount: number
}

export interface SearchableItems {
  quizSets: SearchableQuizSetItem[]
  flashcardDecks: SearchableFlashcardDeckItem[]
  folders: SearchableFolderItem[]
  tags: SearchableTagItem[]
}

export interface CustomPracticeMatchedSet {
  id: string
  title: string
  folderId: string
  folderPath: string
  validQuestionCount: number
}

export interface CustomPracticePreviewData {
  folderMissing: boolean
  missingTagIds: string[]
  sourceTitle: string
  matchingQuizSetCount: number
  totalValidQuestionCount: number
  skippedInvalidQuestionCount: number
  /** Số câu tối đa có thể đưa vào một phiên: `min(totalValidQuestionCount, 500)`. */
  maxSessionQuestions: number
  matchingQuizSets: CustomPracticeMatchedSet[]
}

export type CustomPracticeActionResult<T> = { ok: true; data: T } | { ok: false; error: string }

export type CustomPracticeQuizErrorCode =
  'VALIDATION_ERROR' | 'FOLDER_NOT_FOUND' | 'NO_MATCHING_QUESTIONS'

export type CustomPracticeQuizResult =
  | {
      ok: true
      data: PracticeQuizData
      poolQuestionCount: number
      initialAttemptId: string
      shuffleQuestions: boolean
    }
  | {
      ok: false
      code: CustomPracticeQuizErrorCode
      message: string
      backHref: string
    }
