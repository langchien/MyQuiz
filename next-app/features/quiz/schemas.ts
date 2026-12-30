import { z } from 'zod'
import type { SupportedQuestionType } from '@/lib/question-types'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidQuizUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

export const quizSessionConfigSchema = z.object({
  shuffleQuestions: z.boolean(),
})

export type QuizSessionConfig = z.infer<typeof quizSessionConfigSchema>

export type PracticeSourceType = 'QUIZ_SET' | 'CUSTOM_PRACTICE' | 'MISTAKE_REVIEW'

export interface PracticeOption {
  id: string
  text: string
  isCorrect: boolean
  explanation: string | null
  position: number
}

export interface PracticeQuestion {
  id: string
  type: SupportedQuestionType
  content: string
  hint: string | null
  explanation: string | null
  imageUrl: string | null
  explanationImageUrl: string | null
  caseSensitive: boolean
  position: number
  options: PracticeOption[]
  /** Tên bộ đề gốc — chỉ có ở phiên làm bài tổng hợp (nhiều bộ đề trộn chung). */
  sourceQuizSetTitle?: string | null
}

export interface PracticeQuizData {
  sourceType: PracticeSourceType
  quizSetId: string | null
  title: string
  description: string | null
  folderId: string | null
  folderName: string | null
  backHref: string
  /** Nhãn nút quay lại; mặc định "Quay về bộ đề". */
  backLabel?: string
  questions: PracticeQuestion[]
  skippedInvalidQuestionCount: number
  /** Tổng số câu hợp lệ trong nguồn trước khi lấy mẫu (phiên tổng hợp). */
  poolQuestionCount?: number
}

export const DEFAULT_BACK_LABEL = 'Quay về bộ đề'

export type QuestionOutcome = 'unanswered' | 'correct' | 'correct_with_hint' | 'wrong'

export interface AnswerRecord {
  questionId: string
  selectedOptionIds: string[]
  submittedText: string | null
  isCorrect: boolean
  usedHint: boolean
  answeredAtIso: string
}

export type PracticePhase = 'setup' | 'in_progress' | 'completed'

export type QuizSessionMode = 'full' | 'wrong_only' | 'wrong_and_hint'

export type SummaryReviewFilter = 'all' | 'wrong' | 'correct_with_hint' | 'correct'

export interface QuizSummaryReviewItem {
  question: PracticeQuestion
  questionNumber: number
  answer: AnswerRecord
  outcome: Exclude<QuestionOutcome, 'unanswered'>
}

export interface QuizSessionSummary {
  totalQuestions: number
  answeredCount: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
  accuracyPercent: number
  independentAccuracyPercent: number
}
