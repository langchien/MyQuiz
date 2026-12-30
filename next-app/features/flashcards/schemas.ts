import { z } from 'zod'
import {
  isValidFolderUuid,
  uuidSchema,
  type FolderBreadcrumbItem,
} from '@/features/folders/schemas'
import { newTagNamesArraySchema, tagIdsArraySchema, type TagSummary } from '@/features/tags/schemas'
import {
  CARD_HINT_MAX_LENGTH,
  CARD_TEXT_MAX_LENGTH,
  DECK_DESCRIPTION_MAX_LENGTH,
  DECK_TITLE_MAX_LENGTH,
  MAX_CARDS_PER_DECK,
  SUPPORTED_FLASHCARD_STATUSES,
  type FlashcardImportIssue,
  type SupportedFlashcardStatus,
} from '@/lib/flashcard-json-schema'
import { isValidImageUrl } from '@/lib/quiz-json-schema'

export {
  CARD_HINT_MAX_LENGTH,
  CARD_TEXT_MAX_LENGTH,
  DECK_DESCRIPTION_MAX_LENGTH,
  DECK_TITLE_MAX_LENGTH,
  MAX_CARDS_PER_DECK,
  SUPPORTED_FLASHCARD_STATUSES,
  type SupportedFlashcardStatus,
}

export const MAX_FLASHCARD_IMPORT_BYTES = 2 * 1024 * 1024 // 2 MB

export const FLASHCARD_RATINGS = ['AGAIN', 'HARD', 'GOOD'] as const
export type FlashcardRating = (typeof FLASHCARD_RATINGS)[number]
export const flashcardRatingSchema = z.enum(FLASHCARD_RATINGS)

export const FLASHCARD_STUDY_MODES = ['due', 'free'] as const
export type FlashcardStudyMode = (typeof FLASHCARD_STUDY_MODES)[number]
export const flashcardStudyModeSchema = z.enum(FLASHCARD_STUDY_MODES)

export const FLASHCARD_CARD_KINDS = ['standalone', 'quiz_question'] as const
export type FlashcardCardKind = (typeof FLASHCARD_CARD_KINDS)[number]
export const flashcardCardKindSchema = z.enum(FLASHCARD_CARD_KINDS)

export const FLASHCARD_DECK_SOURCE_KINDS = ['standalone', 'quiz_set'] as const
export type FlashcardDeckSourceKind = (typeof FLASHCARD_DECK_SOURCE_KINDS)[number]

export function isValidFlashcardUuid(value: string): boolean {
  return isValidFolderUuid(value)
}

const optionalImageUrlSchema = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional()
  .transform((value) => value ?? null)
  .refine(
    (value) => value === null || isValidImageUrl(value),
    'Đường dẫn hình ảnh không hợp lệ (chỉ chấp nhận http(s):// hoặc /api/uploads/...).',
  )

const optionalDescriptionSchema = z
  .string()
  .trim()
  .max(DECK_DESCRIPTION_MAX_LENGTH, `Mô tả bộ thẻ tối đa ${DECK_DESCRIPTION_MAX_LENGTH} ký tự.`)
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional()
  .transform((value) => value ?? null)

const optionalHintSchema = z
  .string()
  .trim()
  .max(CARD_HINT_MAX_LENGTH, `Gợi ý tối đa ${CARD_HINT_MAX_LENGTH} ký tự.`)
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional()
  .transform((value) => value ?? null)

export const deckTitleSchema = z
  .string()
  .trim()
  .min(1, 'Tên bộ thẻ không được để trống.')
  .max(DECK_TITLE_MAX_LENGTH, `Tên bộ thẻ tối đa ${DECK_TITLE_MAX_LENGTH} ký tự.`)

export const cardFrontSchema = z
  .string()
  .trim()
  .min(1, 'Nội dung mặt trước không được để trống.')
  .max(CARD_TEXT_MAX_LENGTH, `Nội dung mặt trước tối đa ${CARD_TEXT_MAX_LENGTH} ký tự.`)

export const cardBackSchema = z
  .string()
  .trim()
  .min(1, 'Nội dung mặt sau không được để trống.')
  .max(CARD_TEXT_MAX_LENGTH, `Nội dung mặt sau tối đa ${CARD_TEXT_MAX_LENGTH} ký tự.`)

export const createFlashcardDeckSchema = z.object({
  folderId: uuidSchema,
  title: deckTitleSchema,
  description: optionalDescriptionSchema,
  tagIds: tagIdsArraySchema.default([]),
  newTagNames: newTagNamesArraySchema.default([]),
})

export const updateFlashcardDeckMetadataSchema = z.object({
  deckId: uuidSchema,
  title: deckTitleSchema,
  description: optionalDescriptionSchema,
  folderId: uuidSchema.optional(),
})

export const moveFlashcardDeckSchema = z.object({
  deckId: uuidSchema,
  targetFolderId: uuidSchema,
})

export const deleteFlashcardDeckSchema = z.object({
  deckId: uuidSchema,
})

export const setFlashcardDeckTagsSchema = z.object({
  deckId: uuidSchema,
  tagIds: tagIdsArraySchema.default([]),
  newTagNames: newTagNamesArraySchema.default([]),
})

export const createFlashcardSchema = z.object({
  deckId: uuidSchema,
  front: cardFrontSchema,
  back: cardBackSchema,
  hint: optionalHintSchema,
  frontImageUrl: optionalImageUrlSchema,
  backImageUrl: optionalImageUrlSchema,
})

export const updateFlashcardSchema = z.object({
  cardId: uuidSchema,
  front: cardFrontSchema,
  back: cardBackSchema,
  hint: optionalHintSchema,
  frontImageUrl: optionalImageUrlSchema,
  backImageUrl: optionalImageUrlSchema,
})

export const deleteFlashcardSchema = z.object({
  cardId: uuidSchema,
})

export const reorderFlashcardsSchema = z.object({
  deckId: uuidSchema,
  orderedCardIds: z.array(uuidSchema).min(1, 'Danh sách thẻ sắp xếp không được rỗng.'),
})

export const recordFlashcardReviewSchema = z.object({
  cardId: uuidSchema,
  cardKind: flashcardCardKindSchema.default('standalone'),
  rating: flashcardRatingSchema,
  hadAgainInSession: z.boolean().default(false),
})

export const resetDeckProgressSchema = z.object({
  deckId: uuidSchema,
})

export const setQuizSetFlashcardEnabledSchema = z.object({
  quizSetId: uuidSchema,
  enabled: z.boolean(),
})

export const resetQuizSetFlashcardProgressSchema = z.object({
  quizSetId: uuidSchema,
})

export const importFlashcardDeckInputSchema = z.object({
  folderId: uuidSchema,
  rawJson: z.string().trim().min(1, 'Nội dung JSON bộ thẻ đang trống.'),
  titleOverride: deckTitleSchema.optional(),
  descriptionOverride: optionalDescriptionSchema,
  tagIds: tagIdsArraySchema.default([]),
  newTagNames: newTagNamesArraySchema.default([]),
})

export type CreateFlashcardDeckInput = z.input<typeof createFlashcardDeckSchema>
export type UpdateFlashcardDeckMetadataInput = z.input<typeof updateFlashcardDeckMetadataSchema>
export type MoveFlashcardDeckInput = z.input<typeof moveFlashcardDeckSchema>
export type DeleteFlashcardDeckInput = z.input<typeof deleteFlashcardDeckSchema>
export type SetFlashcardDeckTagsInput = z.input<typeof setFlashcardDeckTagsSchema>
export type CreateFlashcardInput = z.input<typeof createFlashcardSchema>
export type UpdateFlashcardInput = z.input<typeof updateFlashcardSchema>
export type DeleteFlashcardInput = z.input<typeof deleteFlashcardSchema>
export type ReorderFlashcardsInput = z.input<typeof reorderFlashcardsSchema>
export type RecordFlashcardReviewInput = z.input<typeof recordFlashcardReviewSchema>
export type ResetDeckProgressInput = z.input<typeof resetDeckProgressSchema>
export type SetQuizSetFlashcardEnabledInput = z.input<typeof setQuizSetFlashcardEnabledSchema>
export type ResetQuizSetFlashcardProgressInput = z.input<
  typeof resetQuizSetFlashcardProgressSchema
>
export type ImportFlashcardDeckInput = z.input<typeof importFlashcardDeckInputSchema>

export type FlashcardErrorCode =
  | 'VALIDATION_ERROR'
  | 'FOLDER_NOT_FOUND'
  | 'DECK_NOT_FOUND'
  | 'QUIZ_SET_NOT_FOUND'
  | 'DECK_EMPTY'
  | 'CARD_NOT_FOUND'
  | 'CARD_LIMIT_EXCEEDED'
  | 'INVALID_JSON'
  | 'PAYLOAD_TOO_LARGE'
  | 'TAG_ERROR'
  | 'INTERNAL_ERROR'

export type FlashcardActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false
      code: FlashcardErrorCode
      error: string
      issues?: FlashcardImportIssue[]
    }

export interface FlashcardProgressView {
  status: SupportedFlashcardStatus
  intervalDays: number
  streak: number
  reviewCount: number
  lapseCount: number
  dueAt: string | null
  lastReviewedAt: string | null
  isDue: boolean
}

export interface FlashcardItemData {
  id: string
  deckId: string
  front: string
  back: string
  hint: string | null
  frontImageUrl: string | null
  backImageUrl: string | null
  position: number
  createdAt: string
  updatedAt: string
  progress: FlashcardProgressView
}

export interface FlashcardDeckStats {
  totalCards: number
  dueCards: number
  newCards: number
  learningCards: number
  masteredCards: number
  nextDueAt: string | null
}

export interface FlashcardDeckSummary {
  id: string
  sourceKind: FlashcardDeckSourceKind
  href: string
  folderId: string
  folderPath?: string
  title: string
  description: string | null
  cardCount: number
  dueCount: number
  masteredCount: number
  updatedAt: string
  tags: TagSummary[]
}

export interface FlashcardDeckDetailData {
  deck: {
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
  stats: FlashcardDeckStats
  cards: FlashcardItemData[]
}

export interface FlashcardFolderChildSummary {
  id: string
  name: string
  parentId: string | null
  position: number
  directSubfolderCount: number
  directDeckCount: number
  totalSubfolderCount: number
  totalDeckCount: number
  totalDueCount: number
}

export interface FlashcardFolderDetailData {
  folder: {
    id: string
    name: string
    parentId: string | null
    position: number
    createdAt: string
    updatedAt: string
  }
  ancestors: FolderBreadcrumbItem[]
  children: FlashcardFolderChildSummary[]
  decks: FlashcardDeckSummary[]
  subtreeDueCount: number
  subtreeDeckCount: number
  subtreeCardCount: number
}

export interface FlashcardTagDetailData {
  tag: {
    id: string
    name: string
    normalizedName: string
    deckCount: number
    dueCount: number
    createdAt: string
    updatedAt: string
  }
  decks: FlashcardDeckSummary[]
}

export interface FlashcardRootFolderCard {
  id: string
  name: string
  subfolderCount: number
  deckCount: number
  dueCount: number
}

export interface FlashcardOverviewData {
  ok: boolean
  totalDecks: number
  totalCards: number
  dueCards: number
  masteredCards: number
  rootFolders: FlashcardRootFolderCard[]
  recentDueDecks: FlashcardDeckSummary[]
  error?: string
}

export interface FlashcardStudyCard {
  id: string
  cardKind?: FlashcardCardKind
  deckId: string
  deckTitle: string
  front: string
  back: string
  hint: string | null
  frontImageUrl: string | null
  backImageUrl: string | null
  choiceOptions?: string[]
  shuffleChoiceOptions?: boolean
  editHref?: string
  position: number
  progress: FlashcardProgressView
}

export interface FlashcardStudySessionData {
  sourceKind: 'deck' | 'all_due' | 'folder_due' | 'tag_due'
  deckId: string | null
  freeStudyHref?: string | null
  title: string
  subtitle: string | null
  backHref: string
  backLabel: string
  mode: FlashcardStudyMode
  totalDeckCards: number
  dueCardsCount: number
  nextDueAt: string | null
  cards: FlashcardStudyCard[]
}

export interface QuizSetFlashcardSummaryForQuizPage {
  flashcardEnabled: boolean
  eligibleCardCount: number
  dueCount: number
}

export interface QuizFlashcardItemData {
  id: string
  quizSetId: string
  questionType: string
  front: string
  back: string
  hint: string | null
  frontImageUrl: string | null
  backImageUrl: string | null
  choiceCount: number
  position: number
  progress: FlashcardProgressView
}

export interface QuizFlashcardDetailData {
  quizSet: {
    id: string
    folderId: string
    title: string
    description: string | null
    flashcardEnabled: boolean
    createdAt: string
    updatedAt: string
  }
  folder: {
    id: string
    name: string
  }
  ancestors: FolderBreadcrumbItem[]
  tags: TagSummary[]
  stats: FlashcardDeckStats
  cards: QuizFlashcardItemData[]
  skippedInvalidQuestionCount: number
}

export interface SetQuizSetFlashcardEnabledResult {
  quizSetId: string
  flashcardEnabled: boolean
  title: string
}

export interface ResetQuizSetFlashcardProgressResult {
  quizSetId: string
  resetCount: number
}

export interface FlashcardDeckMutationData {
  id: string
  folderId: string
  title: string
  description: string | null
}

export interface ImportFlashcardDeckData {
  deckId: string
  folderId: string
  folderName: string
  title: string
  cardCount: number
  tagCount: number
  regeneratedDuplicateIdCount: number
  warningCount: number
}

export interface RecordReviewResult {
  cardId: string
  progress: FlashcardProgressView
}

export interface ResetDeckProgressResult {
  deckId: string
  resetCount: number
}

export interface DueFlashcardCountResult {
  ok: boolean
  dueCount: number
}
