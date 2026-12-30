import { z } from 'zod'
import type { MistakeSyncSummary } from '@/features/mistakes/schemas'

export const MAX_ANSWERS_PER_ATTEMPT = 500
export const SOURCE_TITLE_MAX_LENGTH = 200

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const uuidSchema = z.string().regex(UUID_REGEX, 'Mã định danh UUID không hợp lệ.')

export const isoDatetimeSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Thời gian ISO không hợp lệ.')

export const attemptSourceTypeSchema = z.enum(['QUIZ_SET', 'CUSTOM_PRACTICE', 'MISTAKE_REVIEW'])

export type AttemptSourceType = 'QUIZ_SET' | 'CUSTOM_PRACTICE' | 'MISTAKE_REVIEW'

export interface AttemptAnswerInput {
  questionId: string
  selectedOptionIds: string[]
  submittedText?: string | null
  isCorrect: boolean
  usedHint: boolean
  answeredAtIso: string
}

export interface SaveQuizAttemptInput {
  attemptId: string
  quizSetId: string | null
  sourceType: AttemptSourceType
  sourceTitle: string
  completedAtIso?: string
  answers: AttemptAnswerInput[]
}

export type HistoryErrorCode = 'VALIDATION_ERROR' | 'INTERNAL_ERROR'

export interface SaveQuizAttemptData {
  attemptId: string
  completedAtIso: string
  totalQuestions: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
  deduplicated: boolean
  mistakeSync: MistakeSyncSummary | null
}

export type HistoryActionResult<T> =
  { ok: true; data: T } | { ok: false; code: HistoryErrorCode; error: string }

export const STATS_TIME_RANGES = ['all', '30d', '7d'] as const
export type StatsTimeRange = (typeof STATS_TIME_RANGES)[number]

export const statsTimeRangeSchema = z.enum(STATS_TIME_RANGES)

export const STATS_SOURCE_FILTERS = [
  'ALL',
  'QUIZ_SET',
  'CUSTOM_PRACTICE',
  'MISTAKE_REVIEW',
] as const
export type StatsSourceFilter = (typeof STATS_SOURCE_FILTERS)[number]

export const DEFAULT_STATS_TIMEZONE = 'Asia/Ho_Chi_Minh'
export const DEFAULT_RECENT_ATTEMPTS_LIMIT = 100
export const DEFAULT_WEAKNESS_DISPLAY_LIMIT = 10
export const MAX_STATS_QUERY_LENGTH = 200

export interface OutcomeBreakdown {
  accuracyPercent: number
  independentAccuracyPercent: number
  hintRatePercent: number
  wrongRatePercent: number
  struggleRatePercent: number
}

export interface AttemptsBySource {
  QUIZ_SET: number
  CUSTOM_PRACTICE: number
  MISTAKE_REVIEW: number
}

export interface StatsOverviewSummary extends OutcomeBreakdown {
  totalAttempts: number
  attemptsBySource: AttemptsBySource
  totalQuestionsAnswered: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
  activeMistakeCount: number
  resolvedMistakeCount: number
  activeStudyDays: number
  lastPracticedAtIso: string | null
}

export interface DailyActivityPoint {
  dateKey: string
  label: string
  attemptCount: number
  totalQuestions: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
}

export interface WeakQuizSetStat extends OutcomeBreakdown {
  quizSetId: string
  title: string
  folderId: string
  folderPath: string
  totalAnswered: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
  activeMistakeCount: number
  lastPracticedAtIso: string | null
}

export interface WeakTagStat extends OutcomeBreakdown {
  tagId: string
  name: string
  quizSetCount: number
  totalAnswered: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
  activeMistakeCount: number
  lastPracticedAtIso: string | null
}

export interface RecentAttemptItem {
  id: string
  quizSetId: string | null
  quizSetExists: boolean
  quizSetTitleCurrent: string | null
  sourceType: AttemptSourceType
  sourceTitle: string
  totalQuestions: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
  accuracyPercent: number
  independentAccuracyPercent: number
  completedAtIso: string
}

export interface LearningStatsData {
  ok: boolean
  range: StatsTimeRange
  hasAnyHistoryEver: boolean
  overview: StatsOverviewSummary
  dailyActivity: DailyActivityPoint[]
  weakQuizSets: WeakQuizSetStat[]
  weakTags: WeakTagStat[]
  recentAttempts: RecentAttemptItem[]
  recentAttemptsTruncated: boolean
  error?: string
}

export const attemptAnswerInputSchema: z.ZodType<AttemptAnswerInput> = z
  .object({
    questionId: uuidSchema,
    selectedOptionIds: z.array(uuidSchema),
    submittedText: z
      .string()
      .max(2_000, 'Câu trả lời điền từ tối đa 2000 ký tự.')
      .nullable()
      .optional(),
    isCorrect: z.boolean(),
    usedHint: z.boolean(),
    answeredAtIso: isoDatetimeSchema,
  })
  .superRefine((data, ctx) => {
    const hasSelectedOptions = data.selectedOptionIds.length > 0
    const hasSubmittedText =
      typeof data.submittedText === 'string' && data.submittedText.trim().length > 0
    if (!hasSelectedOptions && !hasSubmittedText) {
      ctx.addIssue({
        code: 'custom',
        path: ['selectedOptionIds'],
        message: 'Mỗi câu trả lời phải có ít nhất một phương án được chọn hoặc nội dung điền từ.',
      })
    }
  })

export const saveQuizAttemptInputSchema: z.ZodType<SaveQuizAttemptInput> = z
  .object({
    attemptId: uuidSchema,
    quizSetId: uuidSchema.nullable(),
    sourceType: attemptSourceTypeSchema,
    sourceTitle: z
      .string()
      .trim()
      .min(1, 'Tên nguồn đề không được để trống.')
      .max(SOURCE_TITLE_MAX_LENGTH, `Tên nguồn đề tối đa ${SOURCE_TITLE_MAX_LENGTH} ký tự.`),
    completedAtIso: isoDatetimeSchema.optional(),
    answers: z
      .array(attemptAnswerInputSchema)
      .min(1, 'Phiên làm bài phải có ít nhất một câu trả lời.')
      .max(
        MAX_ANSWERS_PER_ATTEMPT,
        `Mỗi phiên làm bài hỗ trợ tối đa ${MAX_ANSWERS_PER_ATTEMPT} câu trả lời.`,
      ),
  })
  .superRefine((data, ctx) => {
    const seenQuestionIds = new Set<string>()
    for (let i = 0; i < data.answers.length; i += 1) {
      const answer = data.answers[i]!
      const normalizedId = answer.questionId.toLowerCase()
      if (seenQuestionIds.has(normalizedId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['answers', i, 'questionId'],
          message: `Câu hỏi ${answer.questionId} bị trùng lặp trong cùng một phiên làm bài.`,
        })
      } else {
        seenQuestionIds.add(normalizedId)
      }
    }
  })
