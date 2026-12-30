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

export const attemptAnswerInputSchema: z.ZodType<AttemptAnswerInput> = z.object({
  questionId: uuidSchema,
  selectedOptionIds: z
    .array(uuidSchema)
    .min(1, 'Mỗi câu trả lời phải có ít nhất một phương án được chọn.'),
  submittedText: z.string().nullable().optional(),
  isCorrect: z.boolean(),
  usedHint: z.boolean(),
  answeredAtIso: isoDatetimeSchema,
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
