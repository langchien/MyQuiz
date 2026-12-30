import { z } from 'zod'
import {
  CARD_HINT_MAX_LENGTH,
  CARD_TEXT_MAX_LENGTH,
  DECK_DESCRIPTION_MAX_LENGTH,
  DECK_TITLE_MAX_LENGTH,
  SUPPORTED_FLASHCARD_STATUSES,
  validateParsedFlashcardObject,
  type NormalizedFlashcardDeckImport,
} from './flashcard-json-schema'
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_EMBEDDED_BACKUP_ASSETS_BYTES,
  MAX_IMAGE_UPLOAD_BYTES,
  extractManagedUploadFilename,
  getExtensionFromFilename,
  getMimeTypeForExtension,
  isSafeUploadFilename,
  normalizeUploadFilename,
  type AllowedImageMimeType,
} from './image-upload-config'
import {
  MAX_FILL_BLANK_ANSWERS,
  MAX_OPTIONS_PER_QUESTION,
  MIN_FILL_BLANK_ANSWERS,
  MIN_MULTIPLE_CHOICE_CORRECT,
  MIN_OPTIONS_PER_QUESTION,
  SUPPORTED_QUESTION_TYPES,
  TRUE_FALSE_OPTION_COUNT,
  extractJsonPayload,
  formatJsonSyntaxErrorVi,
  isValidImageUrl,
  isValidUuid,
  validateParsedQuizObject,
  type JsonExtractionResult,
  type JsonSyntaxErrorDetail,
  type NormalizedQuizImport,
} from './quiz-json-schema'
import { normalizeTagNameForCompare, validateTagName } from './tag-utils'

export const EXPORT_SCHEMA_VERSION = 6 as const
export const SUPPORTED_EXPORT_SCHEMA_VERSIONS = [1, 2, 3, 4, 5, 6] as const
export type SupportedExportSchemaVersion = (typeof SUPPORTED_EXPORT_SCHEMA_VERSIONS)[number]

export const EXPORT_TYPES = [
  'quiz_set',
  'flashcard_deck',
  'folder_branch',
  'full_backup',
] as const
export type ExportType = (typeof EXPORT_TYPES)[number]

export const MAX_FOLDER_BRANCH_DEPTH = 32
export const MAX_FOLDERS_PER_BRANCH = 500
export const MAX_QUIZ_SETS_PER_BRANCH = 500
export const MAX_QUESTIONS_PER_BRANCH = 5_000
export const MAX_FLASHCARD_DECKS_PER_BRANCH = 500
export const MAX_FLASHCARDS_PER_BRANCH = 5_000

const FOLDER_NAME_MAX_LENGTH = 100
const QUIZ_TITLE_MAX_LENGTH = 200
const QUIZ_DESCRIPTION_MAX_LENGTH = 1_000
const SOURCE_TITLE_MAX_LENGTH = 200
const MAX_REPORTED_ISSUES = 60

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const uuidStringSchema = z
  .string()
  .regex(UUID_REGEX, 'Mã định danh không đúng chuẩn UUID.')
  .transform((value) => value.toLowerCase())

const isoDateStringSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Thời gian ISO-8601 không hợp lệ.')

const attemptSourceTypeSchema = z.enum(['QUIZ_SET', 'CUSTOM_PRACTICE', 'MISTAKE_REVIEW'])
export type ExportAttemptSourceType = z.infer<typeof attemptSourceTypeSchema>

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeFolderNameKey(name: string): string {
  return name.trim().toLocaleLowerCase('vi')
}

// ============================================================================
// Level 1: Single Quiz Set Export (clean, history-free, M3-compatible)
// ============================================================================

export interface ExportQuestionOptionPayload {
  text: string
  isCorrect: boolean
  explanation: string | null
}

export interface ExportChoiceQuestionPayload {
  id: string
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE'
  question: string
  hint: string | null
  explanation: string | null
  imageUrl: string | null
  explanationImageUrl: string | null
  options: ExportQuestionOptionPayload[]
}

export interface ExportFillBlankQuestionPayload {
  id: string
  type: 'FILL_BLANK'
  question: string
  hint: string | null
  explanation: string | null
  imageUrl: string | null
  explanationImageUrl: string | null
  acceptedAnswers: string[]
  caseSensitive: boolean
}

export type ExportQuestionPayload = ExportChoiceQuestionPayload | ExportFillBlankQuestionPayload

export interface QuizSetExportPayload {
  schemaVersion: typeof EXPORT_SCHEMA_VERSION
  exportType: 'quiz_set'
  exportedAt: string
  title: string
  description: string | null
  tags: string[]
  questions: ExportQuestionPayload[]
}

export interface ExportFlashcardPayload {
  id: string
  front: string
  back: string
  hint: string | null
  frontImageUrl: string | null
  backImageUrl: string | null
}

export interface FlashcardDeckExportPayload {
  schemaVersion: typeof EXPORT_SCHEMA_VERSION
  exportType: 'flashcard_deck'
  exportedAt: string
  title: string
  description: string | null
  tags: string[]
  cards: ExportFlashcardPayload[]
}

// ============================================================================
// Level 2: Folder Branch Export (recursive tree, history-free)
// ============================================================================

export interface ExportBranchQuizSetPayload {
  title: string
  description: string | null
  flashcardEnabled?: boolean
  tags: string[]
  questions: ExportQuestionPayload[]
}

export interface ExportBranchFlashcardDeckPayload {
  title: string
  description: string | null
  tags: string[]
  cards: ExportFlashcardPayload[]
}

export interface ExportFolderNodePayload {
  name: string
  position: number
  quizSets: ExportBranchQuizSetPayload[]
  flashcardDecks?: ExportBranchFlashcardDeckPayload[]
  children: ExportFolderNodePayload[]
}

export interface FolderBranchExportPayload {
  schemaVersion: typeof EXPORT_SCHEMA_VERSION
  exportType: 'folder_branch'
  exportedAt: string
  rootFolder: ExportFolderNodePayload
}

export interface NormalizedBranchQuizSetImport extends NormalizedQuizImport {
  flashcardEnabled: boolean
}

export interface NormalizedFolderBranchNode {
  name: string
  position: number
  quizSets: NormalizedBranchQuizSetImport[]
  flashcardDecks: NormalizedFlashcardDeckImport[]
  children: NormalizedFolderBranchNode[]
}

export interface NormalizedFolderBranchImport {
  schemaVersion: number
  exportedAt: string | null
  rootFolder: NormalizedFolderBranchNode
}

export interface FolderBranchIssue {
  severity: 'error' | 'warning'
  code: string
  message: string
  path?: string
  location?: JsonSyntaxErrorDetail
}

export interface FolderBranchValidationSummary {
  folderCount: number
  quizSetCount: number
  emptyQuizSetCount: number
  questionCount: number
  flashcardDeckCount: number
  emptyFlashcardDeckCount: number
  flashcardCount: number
  uniqueTagNames: string[]
  errorCount: number
  warningCount: number
}

export interface FolderBranchValidationResult {
  valid: boolean
  errors: FolderBranchIssue[]
  warnings: FolderBranchIssue[]
  data: NormalizedFolderBranchImport | null
  summary: FolderBranchValidationSummary
  extraction: JsonExtractionResult
}

// ============================================================================
// Level 3: Full Backup Export (normalized 8 tables + schemaVersion)
// ============================================================================

export const backupFolderRowSchema = z.object({
  id: uuidStringSchema,
  name: z
    .string()
    .trim()
    .min(1, 'Tên thư mục không được để trống.')
    .max(FOLDER_NAME_MAX_LENGTH, `Tên thư mục tối đa ${FOLDER_NAME_MAX_LENGTH} ký tự.`),
  parentId: uuidStringSchema.nullable(),
  position: z.number().int().min(0),
  createdAt: isoDateStringSchema,
  updatedAt: isoDateStringSchema,
})

export const backupTagRowSchema = z
  .object({
    id: uuidStringSchema,
    name: z.string().trim().min(1),
    normalizedName: z.string().trim().min(1).optional(),
    createdAt: isoDateStringSchema,
    updatedAt: isoDateStringSchema,
  })
  .superRefine((row, ctx) => {
    const checked = validateTagName(row.name)
    if (!checked.ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['name'],
        message: checked.error,
      })
      return
    }
    if (
      row.normalizedName !== undefined &&
      normalizeTagNameForCompare(row.normalizedName) !== checked.normalizedName
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['normalizedName'],
        message: `normalizedName ("${row.normalizedName}") không khớp với tên Tag "${row.name}".`,
      })
    }
  })
  .transform((row) => {
    const checked = validateTagName(row.name)
    return {
      id: row.id,
      name: checked.ok ? checked.name : row.name,
      normalizedName: checked.ok ? checked.normalizedName : normalizeTagNameForCompare(row.name),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  })

export const backupQuizSetRowSchema = z.object({
  id: uuidStringSchema,
  folderId: uuidStringSchema,
  title: z
    .string()
    .trim()
    .min(1, 'Tên bộ đề không được để trống.')
    .max(QUIZ_TITLE_MAX_LENGTH, `Tên bộ đề tối đa ${QUIZ_TITLE_MAX_LENGTH} ký tự.`),
  description: z
    .string()
    .trim()
    .max(QUIZ_DESCRIPTION_MAX_LENGTH, `Mô tả bộ đề tối đa ${QUIZ_DESCRIPTION_MAX_LENGTH} ký tự.`)
    .transform((v) => (v.length > 0 ? v : null))
    .nullable(),
  flashcardEnabled: z.boolean().default(false),
  createdAt: isoDateStringSchema,
  updatedAt: isoDateStringSchema,
})

export const backupQuizSetTagRowSchema = z.object({
  quizSetId: uuidStringSchema,
  tagId: uuidStringSchema,
  createdAt: isoDateStringSchema,
})

export const backupQuestionRowSchema = z
  .object({
    id: uuidStringSchema,
    quizSetId: uuidStringSchema,
    type: z.enum(SUPPORTED_QUESTION_TYPES),
    content: z.string().trim().min(1, 'Nội dung câu hỏi không được để trống.'),
    hint: z
      .string()
      .trim()
      .transform((v) => (v.length > 0 ? v : null))
      .nullable(),
    explanation: z
      .string()
      .trim()
      .transform((v) => (v.length > 0 ? v : null))
      .nullable(),
    imageUrl: z
      .string()
      .trim()
      .transform((v) => (v.length > 0 ? v : null))
      .nullable(),
    explanationImageUrl: z
      .string()
      .trim()
      .transform((v) => (v.length > 0 ? v : null))
      .nullable(),
    caseSensitive: z.boolean().default(false),
    position: z.number().int().min(0),
    createdAt: isoDateStringSchema,
    updatedAt: isoDateStringSchema,
  })
  .superRefine((row, ctx) => {
    if (row.imageUrl !== null && !isValidImageUrl(row.imageUrl)) {
      ctx.addIssue({
        code: 'custom',
        path: ['imageUrl'],
        message:
          'Đường dẫn imageUrl không hợp lệ (chỉ chấp nhận http(s):// hoặc /api/uploads/...).',
      })
    }
    if (row.explanationImageUrl !== null && !isValidImageUrl(row.explanationImageUrl)) {
      ctx.addIssue({
        code: 'custom',
        path: ['explanationImageUrl'],
        message:
          'Đường dẫn explanationImageUrl không hợp lệ (chỉ chấp nhận http(s):// hoặc /api/uploads/...).',
      })
    }
  })

export const backupQuestionOptionRowSchema = z.object({
  id: uuidStringSchema,
  questionId: uuidStringSchema,
  text: z.string().trim().min(1, 'Nội dung phương án không được để trống.'),
  isCorrect: z.boolean(),
  explanation: z
    .string()
    .trim()
    .transform((v) => (v.length > 0 ? v : null))
    .nullable(),
  position: z.number().int().min(0),
})

export const backupQuizAttemptRowSchema = z
  .object({
    id: uuidStringSchema,
    quizSetId: uuidStringSchema.nullable(),
    sourceType: attemptSourceTypeSchema,
    sourceTitle: z
      .string()
      .trim()
      .min(1, 'Tên nguồn đề lịch sử không được để trống.')
      .max(SOURCE_TITLE_MAX_LENGTH),
    totalQuestions: z.number().int().min(0),
    correctWithoutHintCount: z.number().int().min(0),
    correctWithHintCount: z.number().int().min(0),
    wrongCount: z.number().int().min(0),
    completedAt: isoDateStringSchema,
    createdAt: isoDateStringSchema,
  })
  .superRefine((row, ctx) => {
    const sum = row.correctWithoutHintCount + row.correctWithHintCount + row.wrongCount
    if (sum !== row.totalQuestions) {
      ctx.addIssue({
        code: 'custom',
        path: ['totalQuestions'],
        message: `Tổng 3 nhóm kết quả (${sum}) không khớp totalQuestions (${row.totalQuestions}).`,
      })
    }
  })

export const backupAttemptAnswerRowSchema = z.object({
  id: uuidStringSchema,
  attemptId: uuidStringSchema,
  questionId: uuidStringSchema.nullable(),
  selectedOptionIds: z.array(uuidStringSchema),
  submittedText: z.string().nullable(),
  isCorrect: z.boolean(),
  usedHint: z.boolean(),
  answeredAt: isoDateStringSchema,
})

const mistakeStatusRowSchema = z.enum(['ACTIVE', 'RESOLVED'])
const mistakeResolveReasonRowSchema = z.enum(['AUTO_CORRECT', 'MANUAL'])

export const backupMistakeRecordRowSchema = z
  .object({
    id: uuidStringSchema,
    questionId: uuidStringSchema,
    status: mistakeStatusRowSchema,
    wrongCount: z.number().int().min(1, 'Số lần sai (wrongCount) phải >= 1.'),
    firstWrongAt: isoDateStringSchema,
    lastWrongAt: isoDateStringSchema,
    resolvedAt: isoDateStringSchema.nullable(),
    resolvedReason: mistakeResolveReasonRowSchema.nullable(),
    createdAt: isoDateStringSchema,
    updatedAt: isoDateStringSchema,
  })
  .superRefine((row, ctx) => {
    if (row.status === 'ACTIVE') {
      if (row.resolvedAt !== null || row.resolvedReason !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['status'],
          message: 'Bản ghi Kho câu sai trạng thái ACTIVE không được có resolvedAt/resolvedReason.',
        })
      }
    } else if (row.resolvedAt === null || row.resolvedReason === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['status'],
        message:
          'Bản ghi Kho câu sai trạng thái RESOLVED bắt buộc có đủ resolvedAt và resolvedReason.',
      })
    }
  })

const flashcardStatusRowSchema = z.enum(SUPPORTED_FLASHCARD_STATUSES)

export const backupFlashcardDeckRowSchema = z.object({
  id: uuidStringSchema,
  folderId: uuidStringSchema,
  title: z
    .string()
    .trim()
    .min(1, 'Tên bộ thẻ Flashcard không được để trống.')
    .max(DECK_TITLE_MAX_LENGTH, `Tên bộ thẻ tối đa ${DECK_TITLE_MAX_LENGTH} ký tự.`),
  description: z
    .string()
    .trim()
    .max(DECK_DESCRIPTION_MAX_LENGTH, `Mô tả bộ thẻ tối đa ${DECK_DESCRIPTION_MAX_LENGTH} ký tự.`)
    .transform((v) => (v.length > 0 ? v : null))
    .nullable(),
  createdAt: isoDateStringSchema,
  updatedAt: isoDateStringSchema,
})

export const backupFlashcardDeckTagRowSchema = z.object({
  deckId: uuidStringSchema,
  tagId: uuidStringSchema,
  createdAt: isoDateStringSchema,
})

export const backupFlashcardRowSchema = z
  .object({
    id: uuidStringSchema,
    deckId: uuidStringSchema,
    front: z
      .string()
      .trim()
      .min(1, 'Nội dung mặt trước thẻ Flashcard không được để trống.')
      .max(CARD_TEXT_MAX_LENGTH),
    back: z
      .string()
      .trim()
      .min(1, 'Nội dung mặt sau thẻ Flashcard không được để trống.')
      .max(CARD_TEXT_MAX_LENGTH),
    hint: z
      .string()
      .trim()
      .max(CARD_HINT_MAX_LENGTH)
      .transform((v) => (v.length > 0 ? v : null))
      .nullable(),
    frontImageUrl: z
      .string()
      .trim()
      .transform((v) => (v.length > 0 ? v : null))
      .nullable(),
    backImageUrl: z
      .string()
      .trim()
      .transform((v) => (v.length > 0 ? v : null))
      .nullable(),
    position: z.number().int().min(0),
    createdAt: isoDateStringSchema,
    updatedAt: isoDateStringSchema,
  })
  .superRefine((row, ctx) => {
    if (row.frontImageUrl !== null && !isValidImageUrl(row.frontImageUrl)) {
      ctx.addIssue({
        code: 'custom',
        path: ['frontImageUrl'],
        message:
          'Đường dẫn frontImageUrl không hợp lệ (chỉ chấp nhận http(s):// hoặc /api/uploads/...).',
      })
    }
    if (row.backImageUrl !== null && !isValidImageUrl(row.backImageUrl)) {
      ctx.addIssue({
        code: 'custom',
        path: ['backImageUrl'],
        message:
          'Đường dẫn backImageUrl không hợp lệ (chỉ chấp nhận http(s):// hoặc /api/uploads/...).',
      })
    }
  })

export const backupFlashcardProgressRowSchema = z.object({
  id: uuidStringSchema,
  flashcardId: uuidStringSchema,
  status: flashcardStatusRowSchema,
  intervalDays: z.number().int().min(0, 'intervalDays phải >= 0.'),
  streak: z.number().int().min(0, 'streak phải >= 0.'),
  reviewCount: z.number().int().min(0, 'reviewCount phải >= 0.'),
  lapseCount: z.number().int().min(0, 'lapseCount phải >= 0.'),
  dueAt: isoDateStringSchema.nullable(),
  lastReviewedAt: isoDateStringSchema.nullable(),
  createdAt: isoDateStringSchema,
  updatedAt: isoDateStringSchema,
})

export const backupQuestionFlashcardProgressRowSchema = z.object({
  id: uuidStringSchema,
  questionId: uuidStringSchema,
  status: flashcardStatusRowSchema,
  intervalDays: z.number().int().min(0, 'intervalDays phải >= 0.'),
  streak: z.number().int().min(0, 'streak phải >= 0.'),
  reviewCount: z.number().int().min(0, 'reviewCount phải >= 0.'),
  lapseCount: z.number().int().min(0, 'lapseCount phải >= 0.'),
  dueAt: isoDateStringSchema.nullable(),
  lastReviewedAt: isoDateStringSchema.nullable(),
  createdAt: isoDateStringSchema,
  updatedAt: isoDateStringSchema,
})

export const backupAssetEntrySchema = z.object({
  mimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES),
  base64: z
    .string()
    .min(1, 'Dữ liệu ảnh base64 không được để trống.')
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Chuỗi base64 của ảnh nhúng không hợp lệ.'),
  size: z
    .number()
    .int()
    .min(1, 'Kích thước ảnh nhúng phải lớn hơn 0 byte.')
    .max(
      MAX_IMAGE_UPLOAD_BYTES,
      `Ảnh nhúng vượt quá giới hạn tối đa ${(MAX_IMAGE_UPLOAD_BYTES / (1024 * 1024)).toFixed(0)} MB.`,
    ),
})

export type FullBackupAssetEntry = {
  mimeType: AllowedImageMimeType
  base64: string
  size: number
}

export type FullBackupAssets = Record<string, FullBackupAssetEntry>

export interface FullBackupAssetSummary {
  referencedLocalImages: number
  embeddedAssets: number
  embeddedBytes: number
  missingEmbeddedAssets: number
}

export type FullBackupFolderRow = z.infer<typeof backupFolderRowSchema>
export type FullBackupTagRow = z.infer<typeof backupTagRowSchema>
export type FullBackupQuizSetRow = z.infer<typeof backupQuizSetRowSchema>
export type FullBackupQuizSetTagRow = z.infer<typeof backupQuizSetTagRowSchema>
export type FullBackupQuestionRow = z.infer<typeof backupQuestionRowSchema>
export type FullBackupQuestionOptionRow = z.infer<typeof backupQuestionOptionRowSchema>
export type FullBackupQuizAttemptRow = z.infer<typeof backupQuizAttemptRowSchema>
export type FullBackupAttemptAnswerRow = z.infer<typeof backupAttemptAnswerRowSchema>
export type FullBackupMistakeRecordRow = z.infer<typeof backupMistakeRecordRowSchema>
export type FullBackupFlashcardDeckRow = z.infer<typeof backupFlashcardDeckRowSchema>
export type FullBackupFlashcardDeckTagRow = z.infer<typeof backupFlashcardDeckTagRowSchema>
export type FullBackupFlashcardRow = z.infer<typeof backupFlashcardRowSchema>
export type FullBackupFlashcardProgressRow = z.infer<typeof backupFlashcardProgressRowSchema>
export type FullBackupQuestionFlashcardProgressRow = z.infer<
  typeof backupQuestionFlashcardProgressRowSchema
>

export interface FullBackupData {
  folders: FullBackupFolderRow[]
  tags: FullBackupTagRow[]
  quizSets: FullBackupQuizSetRow[]
  quizSetTags: FullBackupQuizSetTagRow[]
  questions: FullBackupQuestionRow[]
  questionOptions: FullBackupQuestionOptionRow[]
  quizAttempts: FullBackupQuizAttemptRow[]
  attemptAnswers: FullBackupAttemptAnswerRow[]
  mistakeRecords: FullBackupMistakeRecordRow[]
  flashcardDecks: FullBackupFlashcardDeckRow[]
  flashcardDeckTags: FullBackupFlashcardDeckTagRow[]
  flashcards: FullBackupFlashcardRow[]
  flashcardProgresses: FullBackupFlashcardProgressRow[]
  questionFlashcardProgresses: FullBackupQuestionFlashcardProgressRow[]
}

export interface FullBackupStats {
  folders: number
  tags: number
  quizSets: number
  quizSetTags: number
  questions: number
  questionOptions: number
  quizAttempts: number
  attemptAnswers: number
  mistakeRecords: number
  flashcardDecks: number
  flashcardDeckTags: number
  flashcards: number
  flashcardProgresses: number
  questionFlashcardProgresses: number
}

export interface FullBackupExportPayload {
  schemaVersion: SupportedExportSchemaVersion
  exportType: 'full_backup'
  exportedAt: string
  app: 'GeminiQuiz'
  stats: FullBackupStats
  data: FullBackupData
  assets?: FullBackupAssets
}

export interface FullBackupValidationIssue {
  code: string
  message: string
  path?: string
  location?: JsonSyntaxErrorDetail
}

export interface FullBackupValidationResult {
  valid: boolean
  schemaVersion: number | null
  exportedAt: string | null
  errors: FullBackupValidationIssue[]
  totalErrorCount: number
  stats: FullBackupStats | null
  assetSummary: FullBackupAssetSummary | null
  data: FullBackupExportPayload | null
}

// ============================================================================
// Auto-detection for Import / Restore entrypoints
// ============================================================================

export type DetectedPackageResult =
  | { kind: 'empty'; extraction: JsonExtractionResult }
  | {
      kind: 'invalid_json'
      extraction: JsonExtractionResult
      message: string
      location: JsonSyntaxErrorDetail
    }
  | { kind: 'invalid_root'; extraction: JsonExtractionResult; message: string }
  | {
      kind: 'quiz_set'
      explicitExportType: boolean
      schemaVersion: number | null
      extraction: JsonExtractionResult
    }
  | {
      kind: 'flashcard_deck'
      explicitExportType: boolean
      schemaVersion: number | null
      extraction: JsonExtractionResult
    }
  | {
      kind: 'folder_branch'
      schemaVersion: number | null
      extraction: JsonExtractionResult
    }
  | {
      kind: 'full_backup'
      schemaVersion: number | null
      extraction: JsonExtractionResult
    }
  | {
      kind: 'unsupported_type'
      exportType: string
      schemaVersion: number | null
      extraction: JsonExtractionResult
      message: string
    }

export function detectExportPackageKind(rawInput: string): DetectedPackageResult {
  const extraction = extractJsonPayload(rawInput)
  if (extraction.jsonText.length === 0) {
    return { kind: 'empty', extraction }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(extraction.jsonText)
  } catch (error) {
    const formatted = formatJsonSyntaxErrorVi(extraction.jsonText, error)
    return {
      kind: 'invalid_json',
      extraction,
      message: formatted.message,
      location: formatted.location,
    }
  }

  if (!isPlainObject(parsed)) {
    return {
      kind: 'invalid_root',
      extraction,
      message: 'Dữ liệu gốc phải là một JSON Object hợp lệ.',
    }
  }

  const schemaVersion =
    typeof parsed.schemaVersion === 'number' && Number.isInteger(parsed.schemaVersion)
      ? parsed.schemaVersion
      : null

  if (parsed.exportType === undefined || parsed.exportType === null) {
    if (!Array.isArray(parsed.questions) && Array.isArray(parsed.cards)) {
      return {
        kind: 'flashcard_deck',
        explicitExportType: false,
        schemaVersion,
        extraction,
      }
    }
    return {
      kind: 'quiz_set',
      explicitExportType: false,
      schemaVersion,
      extraction,
    }
  }

  if (typeof parsed.exportType !== 'string') {
    return {
      kind: 'unsupported_type',
      exportType: String(parsed.exportType),
      schemaVersion,
      extraction,
      message:
        'Trường "exportType" phải là chuỗi ("quiz_set", "flashcard_deck", "folder_branch" hoặc "full_backup").',
    }
  }

  if (parsed.exportType === 'quiz_set') {
    return { kind: 'quiz_set', explicitExportType: true, schemaVersion, extraction }
  }
  if (parsed.exportType === 'flashcard_deck') {
    return { kind: 'flashcard_deck', explicitExportType: true, schemaVersion, extraction }
  }
  if (parsed.exportType === 'folder_branch') {
    return { kind: 'folder_branch', schemaVersion, extraction }
  }
  if (parsed.exportType === 'full_backup') {
    return { kind: 'full_backup', schemaVersion, extraction }
  }

  return {
    kind: 'unsupported_type',
    exportType: parsed.exportType,
    schemaVersion,
    extraction,
    message: `Loại gói dữ liệu exportType="${parsed.exportType}" không được hỗ trợ.`,
  }
}

export function isSupportedSchemaVersion(
  version: unknown,
): version is SupportedExportSchemaVersion {
  return (
    typeof version === 'number' &&
    Number.isInteger(version) &&
    (SUPPORTED_EXPORT_SCHEMA_VERSIONS as readonly number[]).includes(version)
  )
}

// ============================================================================
// Level 2 Validator: validateFolderBranchJson
// ============================================================================

export function validateFolderBranchJson(rawInput: string): FolderBranchValidationResult {
  const extraction = extractJsonPayload(rawInput)
  const errors: FolderBranchIssue[] = []
  const warnings: FolderBranchIssue[] = []

  const emptySummary = (): FolderBranchValidationSummary => ({
    folderCount: 0,
    quizSetCount: 0,
    emptyQuizSetCount: 0,
    questionCount: 0,
    flashcardDeckCount: 0,
    emptyFlashcardDeckCount: 0,
    flashcardCount: 0,
    uniqueTagNames: [],
    errorCount: errors.length,
    warningCount: warnings.length,
  })

  if (extraction.jsonText.length === 0) {
    errors.push({
      severity: 'error',
      code: 'EMPTY_INPUT',
      message: 'Nội dung JSON đang trống.',
    })
    return { valid: false, errors, warnings, data: null, summary: emptySummary(), extraction }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(extraction.jsonText)
  } catch (error) {
    const formatted = formatJsonSyntaxErrorVi(extraction.jsonText, error)
    errors.push({
      severity: 'error',
      code: 'INVALID_JSON',
      message: formatted.message,
      location: formatted.location,
    })
    return { valid: false, errors, warnings, data: null, summary: emptySummary(), extraction }
  }

  if (!isPlainObject(parsed)) {
    errors.push({
      severity: 'error',
      code: 'INVALID_ROOT_TYPE',
      message: 'Tệp nhánh thư mục phải là một JSON Object hợp lệ.',
    })
    return { valid: false, errors, warnings, data: null, summary: emptySummary(), extraction }
  }

  if (parsed.exportType !== 'folder_branch') {
    errors.push({
      severity: 'error',
      code: 'INVALID_EXPORT_TYPE',
      message: `Tệp không phải định dạng nhánh thư mục (cần exportType="folder_branch").`,
    })
    return { valid: false, errors, warnings, data: null, summary: emptySummary(), extraction }
  }

  if (!isSupportedSchemaVersion(parsed.schemaVersion)) {
    errors.push({
      severity: 'error',
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Phiên bản gói dữ liệu (schemaVersion=${String(parsed.schemaVersion)}) không được hỗ trợ. Ứng dụng hiện hỗ trợ phiên bản ${EXPORT_SCHEMA_VERSION}.`,
    })
    return { valid: false, errors, warnings, data: null, summary: emptySummary(), extraction }
  }

  let exportedAt: string | null = null
  if (parsed.exportedAt !== undefined && parsed.exportedAt !== null) {
    if (typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))) {
      exportedAt = parsed.exportedAt
    } else {
      warnings.push({
        severity: 'warning',
        code: 'INVALID_EXPORTED_AT',
        message: 'Trường thời gian "exportedAt" không đúng chuẩn ISO-8601 và sẽ được bỏ qua.',
      })
    }
  }

  if (!isPlainObject(parsed.rootFolder)) {
    errors.push({
      severity: 'error',
      code: 'MISSING_ROOT_FOLDER',
      message: 'Thiếu trường bắt buộc "rootFolder" mô tả thư mục gốc của nhánh.',
    })
    return { valid: false, errors, warnings, data: null, summary: emptySummary(), extraction }
  }

  let folderCount = 0
  let quizSetCount = 0
  let emptyQuizSetCount = 0
  let questionCount = 0
  let flashcardDeckCount = 0
  let emptyFlashcardDeckCount = 0
  let flashcardCount = 0
  const uniqueTagMap = new Map<string, string>()
  const seenQuestionIdsAcrossBranch = new Map<string, string>()
  const seenCardIdsAcrossBranch = new Map<string, string>()

  const pushError = (issue: Omit<FolderBranchIssue, 'severity'>) => {
    if (errors.length < MAX_REPORTED_ISSUES) {
      errors.push({ severity: 'error', ...issue })
    }
  }

  const pushWarning = (issue: Omit<FolderBranchIssue, 'severity'>) => {
    if (warnings.length < MAX_REPORTED_ISSUES) {
      warnings.push({ severity: 'warning', ...issue })
    }
  }

  const validateNode = (
    rawNode: unknown,
    parentPath: string,
    depth: number,
    fallbackPosition: number,
  ): NormalizedFolderBranchNode | null => {
    if (depth > MAX_FOLDER_BRANCH_DEPTH) {
      pushError({
        code: 'MAX_DEPTH_EXCEEDED',
        path: parentPath || 'rootFolder',
        message: `Cấu trúc thư mục lồng quá sâu (tối đa ${MAX_FOLDER_BRANCH_DEPTH} cấp).`,
      })
      return null
    }

    if (!isPlainObject(rawNode)) {
      pushError({
        code: 'INVALID_FOLDER_NODE',
        path: parentPath || 'rootFolder',
        message: 'Mỗi nút thư mục phải là một JSON Object.',
      })
      return null
    }

    let folderName = ''
    if (typeof rawNode.name !== 'string' || rawNode.name.trim().length === 0) {
      pushError({
        code: 'MISSING_FOLDER_NAME',
        path: parentPath || 'rootFolder',
        message: 'Thiếu tên thư mục ("name") hoặc tên thư mục đang để trống.',
      })
    } else {
      folderName = rawNode.name.trim()
      if (folderName.length > FOLDER_NAME_MAX_LENGTH) {
        pushError({
          code: 'FOLDER_NAME_TOO_LONG',
          path: parentPath ? `${parentPath} / ${folderName}` : folderName,
          message: `Tên thư mục "${folderName}" vượt quá ${FOLDER_NAME_MAX_LENGTH} ký tự.`,
        })
      }
    }

    const currentPath = parentPath
      ? `${parentPath} / ${folderName || '(chưa đặt tên)'}`
      : folderName || 'Thư mục gốc'

    folderCount += 1
    if (folderCount > MAX_FOLDERS_PER_BRANCH) {
      pushError({
        code: 'TOO_MANY_FOLDERS',
        path: currentPath,
        message: `Nhánh thư mục vượt quá giới hạn ${MAX_FOLDERS_PER_BRANCH} thư mục.`,
      })
      return null
    }

    let position = fallbackPosition
    if (rawNode.position !== undefined && rawNode.position !== null) {
      if (
        typeof rawNode.position !== 'number' ||
        !Number.isInteger(rawNode.position) ||
        rawNode.position < 0
      ) {
        pushError({
          code: 'INVALID_FOLDER_POSITION',
          path: currentPath,
          message: `Thư mục "${currentPath}": trường "position" phải là số nguyên không âm.`,
        })
      } else {
        position = rawNode.position
      }
    }

    // Validate quizSets
    const normalizedQuizSets: NormalizedBranchQuizSetImport[] = []
    const rawQuizSets = rawNode.quizSets ?? []
    if (!Array.isArray(rawQuizSets)) {
      pushError({
        code: 'INVALID_QUIZ_SETS',
        path: currentPath,
        message: `Thư mục "${currentPath}": trường "quizSets" phải là mảng danh sách bộ đề.`,
      })
    } else {
      for (let i = 0; i < rawQuizSets.length; i += 1) {
        quizSetCount += 1
        if (quizSetCount > MAX_QUIZ_SETS_PER_BRANCH) {
          pushError({
            code: 'TOO_MANY_QUIZ_SETS',
            path: currentPath,
            message: `Nhánh thư mục vượt quá giới hạn ${MAX_QUIZ_SETS_PER_BRANCH} bộ đề.`,
          })
          break
        }

        const rawQuizSet = rawQuizSets[i]
        const quizRes = validateParsedQuizObject(rawQuizSet, { allowEmptyQuestions: true })
        const rawTitle =
          isPlainObject(rawQuizSet) &&
          typeof rawQuizSet.title === 'string' &&
          rawQuizSet.title.trim()
            ? rawQuizSet.title.trim()
            : `Bộ đề #${i + 1}`
        const quizPath = `${currentPath} · ${rawTitle}`

        for (const err of quizRes.errors) {
          pushError({
            code: err.code,
            path: quizPath,
            message: `[${quizPath}] ${err.message}`,
          })
        }
        for (const warn of quizRes.warnings) {
          pushWarning({
            code: warn.code,
            path: quizPath,
            message: `[${quizPath}] ${warn.message}`,
          })
        }

        if (quizRes.valid && quizRes.data) {
          if (quizRes.data.title.length > QUIZ_TITLE_MAX_LENGTH) {
            pushError({
              code: 'QUIZ_TITLE_TOO_LONG',
              path: quizPath,
              message: `[${quizPath}] Tên bộ đề tối đa ${QUIZ_TITLE_MAX_LENGTH} ký tự.`,
            })
          }
          if (
            quizRes.data.description !== null &&
            quizRes.data.description.length > QUIZ_DESCRIPTION_MAX_LENGTH
          ) {
            pushError({
              code: 'QUIZ_DESCRIPTION_TOO_LONG',
              path: quizPath,
              message: `[${quizPath}] Mô tả bộ đề tối đa ${QUIZ_DESCRIPTION_MAX_LENGTH} ký tự.`,
            })
          }

          if (quizRes.data.questions.length === 0) {
            emptyQuizSetCount += 1
          }

          questionCount += quizRes.data.questions.length
          if (questionCount > MAX_QUESTIONS_PER_BRANCH) {
            pushError({
              code: 'TOO_MANY_QUESTIONS',
              path: quizPath,
              message: `Tổng số câu hỏi trong nhánh vượt quá giới hạn ${MAX_QUESTIONS_PER_BRANCH} câu.`,
            })
            break
          }

          for (const tag of quizRes.data.tags) {
            const norm = normalizeTagNameForCompare(tag)
            if (!uniqueTagMap.has(norm)) {
              uniqueTagMap.set(norm, tag)
            }
          }

          for (let qIdx = 0; qIdx < quizRes.data.questions.length; qIdx += 1) {
            const q = quizRes.data.questions[qIdx]!
            if (q.id !== null) {
              const key = q.id.toLowerCase()
              const prevLocation = seenQuestionIdsAcrossBranch.get(key)
              if (prevLocation !== undefined) {
                pushError({
                  code: 'DUPLICATE_QUESTION_ID',
                  path: quizPath,
                  message: `[${quizPath}] Câu ${qIdx + 1}: mã "id" (${q.id}) bị trùng với câu hỏi trong "${prevLocation}".`,
                })
              } else {
                seenQuestionIdsAcrossBranch.set(key, `${quizPath} (Câu ${qIdx + 1})`)
              }
            }
          }

          const flashcardEnabled =
            isPlainObject(rawQuizSet) && typeof rawQuizSet.flashcardEnabled === 'boolean'
              ? rawQuizSet.flashcardEnabled
              : false
          normalizedQuizSets.push({ ...quizRes.data, flashcardEnabled })
        }
      }
    }

    // Validate optional flashcardDecks (v5+, backward compatible with v1–v4)
    const normalizedFlashcardDecks: NormalizedFlashcardDeckImport[] = []
    const rawFlashcardDecks = rawNode.flashcardDecks ?? []
    if (!Array.isArray(rawFlashcardDecks)) {
      pushError({
        code: 'INVALID_FLASHCARD_DECKS',
        path: currentPath,
        message: `Thư mục "${currentPath}": trường "flashcardDecks" phải là mảng danh sách bộ thẻ Flashcard.`,
      })
    } else {
      for (let i = 0; i < rawFlashcardDecks.length; i += 1) {
        flashcardDeckCount += 1
        if (flashcardDeckCount > MAX_FLASHCARD_DECKS_PER_BRANCH) {
          pushError({
            code: 'TOO_MANY_FLASHCARD_DECKS',
            path: currentPath,
            message: `Nhánh thư mục vượt quá giới hạn ${MAX_FLASHCARD_DECKS_PER_BRANCH} bộ thẻ Flashcard.`,
          })
          break
        }

        const rawDeck = rawFlashcardDecks[i]
        const deckRes = validateParsedFlashcardObject(rawDeck, { allowEmptyCards: true })
        const rawTitle =
          isPlainObject(rawDeck) &&
          typeof rawDeck.title === 'string' &&
          rawDeck.title.trim()
            ? rawDeck.title.trim()
            : `Bộ thẻ #${i + 1}`
        const deckPath = `${currentPath} · Flashcard: ${rawTitle}`

        for (const err of deckRes.errors) {
          pushError({
            code: err.code,
            path: deckPath,
            message: `[${deckPath}] ${err.message}`,
          })
        }
        for (const warn of deckRes.warnings) {
          pushWarning({
            code: warn.code,
            path: deckPath,
            message: `[${deckPath}] ${warn.message}`,
          })
        }

        if (deckRes.valid && deckRes.data) {
          if (deckRes.data.cards.length === 0) {
            emptyFlashcardDeckCount += 1
          }

          flashcardCount += deckRes.data.cards.length
          if (flashcardCount > MAX_FLASHCARDS_PER_BRANCH) {
            pushError({
              code: 'TOO_MANY_FLASHCARDS',
              path: deckPath,
              message: `Tổng số thẻ Flashcard trong nhánh vượt quá giới hạn ${MAX_FLASHCARDS_PER_BRANCH} thẻ.`,
            })
            break
          }

          for (const tag of deckRes.data.tags) {
            const norm = normalizeTagNameForCompare(tag)
            if (!uniqueTagMap.has(norm)) {
              uniqueTagMap.set(norm, tag)
            }
          }

          for (let cIdx = 0; cIdx < deckRes.data.cards.length; cIdx += 1) {
            const card = deckRes.data.cards[cIdx]!
            if (card.id !== null) {
              const key = card.id.toLowerCase()
              const prevLocation = seenCardIdsAcrossBranch.get(key)
              if (prevLocation !== undefined) {
                pushError({
                  code: 'DUPLICATE_CARD_ID',
                  path: deckPath,
                  message: `[${deckPath}] Thẻ ${cIdx + 1}: mã "id" (${card.id}) bị trùng với thẻ trong "${prevLocation}".`,
                })
              } else {
                seenCardIdsAcrossBranch.set(key, `${deckPath} (Thẻ ${cIdx + 1})`)
              }
            }
          }

          normalizedFlashcardDecks.push(deckRes.data)
        }
      }
    }

    // Validate children recursively
    const normalizedChildren: NormalizedFolderBranchNode[] = []
    const rawChildren = rawNode.children ?? []
    if (!Array.isArray(rawChildren)) {
      pushError({
        code: 'INVALID_CHILDREN',
        path: currentPath,
        message: `Thư mục "${currentPath}": trường "children" phải là mảng thư mục con.`,
      })
    } else {
      const siblingNames = new Set<string>()
      for (let i = 0; i < rawChildren.length; i += 1) {
        const child = validateNode(rawChildren[i], currentPath, depth + 1, i)
        if (child) {
          const siblingKey = normalizeFolderNameKey(child.name)
          if (siblingNames.has(siblingKey)) {
            pushError({
              code: 'DUPLICATE_SIBLING_FOLDER',
              path: `${currentPath} / ${child.name}`,
              message: `Thư mục "${currentPath}" chứa hai thư mục con trùng tên "${child.name}".`,
            })
          } else {
            siblingNames.add(siblingKey)
          }
          normalizedChildren.push(child)
        }
      }
    }

    if (folderName.length === 0) {
      return null
    }

    return {
      name: folderName,
      position,
      quizSets: normalizedQuizSets,
      flashcardDecks: normalizedFlashcardDecks,
      children: normalizedChildren,
    }
  }

  const normalizedRoot = validateNode(parsed.rootFolder, '', 0, 0)
  const uniqueTagNames = [...uniqueTagMap.values()].sort((a, b) =>
    a.localeCompare(b, 'vi', { sensitivity: 'base' }),
  )

  const summary: FolderBranchValidationSummary = {
    folderCount,
    quizSetCount,
    emptyQuizSetCount,
    questionCount,
    flashcardDeckCount,
    emptyFlashcardDeckCount,
    flashcardCount,
    uniqueTagNames,
    errorCount: errors.length,
    warningCount: warnings.length,
  }

  if (errors.length > 0 || !normalizedRoot) {
    return { valid: false, errors, warnings, data: null, summary, extraction }
  }

  return {
    valid: true,
    errors,
    warnings,
    data: {
      schemaVersion: parsed.schemaVersion,
      exportedAt,
      rootFolder: normalizedRoot,
    },
    summary,
    extraction,
  }
}

// ============================================================================
// Level 3 Validator: validateFullBackupJson
// ============================================================================

function computeBackupStats(data: FullBackupData): FullBackupStats {
  return {
    folders: data.folders.length,
    tags: data.tags.length,
    quizSets: data.quizSets.length,
    quizSetTags: data.quizSetTags.length,
    questions: data.questions.length,
    questionOptions: data.questionOptions.length,
    quizAttempts: data.quizAttempts.length,
    attemptAnswers: data.attemptAnswers.length,
    mistakeRecords: data.mistakeRecords.length,
    flashcardDecks: data.flashcardDecks.length,
    flashcardDeckTags: data.flashcardDeckTags.length,
    flashcards: data.flashcards.length,
    flashcardProgresses: data.flashcardProgresses.length,
    questionFlashcardProgresses: data.questionFlashcardProgresses.length,
  }
}

export function validateFullBackupJson(rawInput: string): FullBackupValidationResult {
  const extraction = extractJsonPayload(rawInput)
  const errors: FullBackupValidationIssue[] = []
  let totalErrorCount = 0

  const addError = (issue: FullBackupValidationIssue) => {
    totalErrorCount += 1
    if (errors.length < MAX_REPORTED_ISSUES) {
      errors.push(issue)
    }
  }

  if (extraction.jsonText.length === 0) {
    addError({ code: 'EMPTY_INPUT', message: 'Nội dung tệp sao lưu đang trống.' })
    return {
      valid: false,
      schemaVersion: null,
      exportedAt: null,
      errors,
      totalErrorCount,
      stats: null,
      assetSummary: null,
      data: null,
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(extraction.jsonText)
  } catch (error) {
    const formatted = formatJsonSyntaxErrorVi(extraction.jsonText, error)
    addError({
      code: 'INVALID_JSON',
      message: formatted.message,
      location: formatted.location,
    })
    return {
      valid: false,
      schemaVersion: null,
      exportedAt: null,
      errors,
      totalErrorCount,
      stats: null,
      assetSummary: null,
      data: null,
    }
  }

  if (!isPlainObject(parsed)) {
    addError({
      code: 'INVALID_ROOT_TYPE',
      message: 'Tệp sao lưu phải là một JSON Object hợp lệ.',
    })
    return {
      valid: false,
      schemaVersion: null,
      exportedAt: null,
      errors,
      totalErrorCount,
      stats: null,
      assetSummary: null,
      data: null,
    }
  }

  const schemaVersion =
    typeof parsed.schemaVersion === 'number' && Number.isInteger(parsed.schemaVersion)
      ? parsed.schemaVersion
      : null

  const exportedAt =
    typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))
      ? parsed.exportedAt
      : null

  if (parsed.exportType !== 'full_backup') {
    addError({
      code: 'INVALID_EXPORT_TYPE',
      message: 'Tệp không phải bản sao lưu toàn bộ (cần exportType="full_backup").',
    })
    return {
      valid: false,
      schemaVersion,
      exportedAt,
      errors,
      totalErrorCount,
      stats: null,
      assetSummary: null,
      data: null,
    }
  }

  if (!isSupportedSchemaVersion(parsed.schemaVersion)) {
    addError({
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Phiên bản bản sao lưu (schemaVersion=${String(parsed.schemaVersion)}) không được hỗ trợ. Ứng dụng hiện hỗ trợ phiên bản ${EXPORT_SCHEMA_VERSION}.`,
    })
    return {
      valid: false,
      schemaVersion,
      exportedAt,
      errors,
      totalErrorCount,
      stats: null,
      assetSummary: null,
      data: null,
    }
  }

  if (exportedAt === null) {
    addError({
      code: 'INVALID_EXPORTED_AT',
      path: 'exportedAt',
      message: 'Thiếu hoặc sai định dạng thời điểm xuất bản sao lưu ("exportedAt").',
    })
  }

  if (!isPlainObject(parsed.data)) {
    addError({
      code: 'MISSING_DATA',
      path: 'data',
      message: 'Thiếu trường bắt buộc "data" chứa các bảng dữ liệu sao lưu.',
    })
    return {
      valid: false,
      schemaVersion,
      exportedAt,
      errors,
      totalErrorCount,
      stats: null,
      assetSummary: null,
      data: null,
    }
  }

  const rawData = parsed.data

  function parseTable<T>(tableName: keyof FullBackupData, rowSchema: z.ZodType<T>): T[] {
    const rawRows = rawData[tableName]
    if (!Array.isArray(rawRows)) {
      addError({
        code: 'MISSING_TABLE',
        path: `data.${tableName}`,
        message: `Thiếu hoặc sai định dạng mảng bảng "data.${tableName}".`,
      })
      return []
    }

    const result: T[] = []
    for (let i = 0; i < rawRows.length; i += 1) {
      const checked = rowSchema.safeParse(rawRows[i])
      if (!checked.success) {
        const firstIssue = checked.error.issues[0]
        const subPath = firstIssue?.path.length ? `.${firstIssue.path.join('.')}` : ''
        addError({
          code: 'INVALID_ROW',
          path: `data.${tableName}[${i}]${subPath}`,
          message: `Bảng ${tableName} dòng ${i + 1}: ${firstIssue?.message ?? 'Dữ liệu không hợp lệ.'}`,
        })
      } else {
        result.push(checked.data)
      }
    }
    return result
  }

  const folders = parseTable('folders', backupFolderRowSchema)
  const tags = parseTable('tags', backupTagRowSchema)
  const quizSets = parseTable('quizSets', backupQuizSetRowSchema)
  const quizSetTags = parseTable('quizSetTags', backupQuizSetTagRowSchema)
  const questions = parseTable('questions', backupQuestionRowSchema)
  const questionOptions = parseTable('questionOptions', backupQuestionOptionRowSchema)
  const quizAttempts = parseTable('quizAttempts', backupQuizAttemptRowSchema)
  const attemptAnswers = parseTable('attemptAnswers', backupAttemptAnswerRowSchema)
  const mistakeRecords =
    parsed.schemaVersion === 1 && rawData['mistakeRecords'] === undefined
      ? []
      : parseTable('mistakeRecords', backupMistakeRecordRowSchema)
  const flashcardDecks =
    parsed.schemaVersion <= 4 && rawData['flashcardDecks'] === undefined
      ? []
      : parseTable('flashcardDecks', backupFlashcardDeckRowSchema)
  const flashcardDeckTags =
    parsed.schemaVersion <= 4 && rawData['flashcardDeckTags'] === undefined
      ? []
      : parseTable('flashcardDeckTags', backupFlashcardDeckTagRowSchema)
  const flashcards =
    parsed.schemaVersion <= 4 && rawData['flashcards'] === undefined
      ? []
      : parseTable('flashcards', backupFlashcardRowSchema)
  const flashcardProgresses =
    parsed.schemaVersion <= 4 && rawData['flashcardProgresses'] === undefined
      ? []
      : parseTable('flashcardProgresses', backupFlashcardProgressRowSchema)
  const questionFlashcardProgresses =
    parsed.schemaVersion <= 5 && rawData['questionFlashcardProgresses'] === undefined
      ? []
      : parseTable('questionFlashcardProgresses', backupQuestionFlashcardProgressRowSchema)

  const normalizedData: FullBackupData = {
    folders,
    tags,
    quizSets,
    quizSetTags,
    questions,
    questionOptions,
    quizAttempts,
    attemptAnswers,
    mistakeRecords,
    flashcardDecks,
    flashcardDeckTags,
    flashcards,
    flashcardProgresses,
    questionFlashcardProgresses,
  }
  const stats = computeBackupStats(normalizedData)

  // Cross-table referential integrity checks
  const folderMap = new Map<string, FullBackupFolderRow>()
  const siblingFolderKeys = new Map<string, Set<string>>()
  for (let i = 0; i < folders.length; i += 1) {
    const f = folders[i]!
    if (folderMap.has(f.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.folders[${i}].id`,
        message: `Trùng mã thư mục (id=${f.id}).`,
      })
    } else {
      folderMap.set(f.id, f)
    }

    const parentBucket = f.parentId ?? '__ROOT__'
    let siblingSet = siblingFolderKeys.get(parentBucket)
    if (!siblingSet) {
      siblingSet = new Set<string>()
      siblingFolderKeys.set(parentBucket, siblingSet)
    }
    const nameKey = normalizeFolderNameKey(f.name)
    if (siblingSet.has(nameKey)) {
      addError({
        code: 'DUPLICATE_SIBLING_FOLDER',
        path: `data.folders[${i}].name`,
        message: `Phát hiện hai thư mục trùng tên "${f.name}" trong cùng cấp thư mục.`,
      })
    } else {
      siblingSet.add(nameKey)
    }
  }

  for (let i = 0; i < folders.length; i += 1) {
    const f = folders[i]!
    if (f.parentId !== null) {
      if (f.parentId === f.id) {
        addError({
          code: 'FOLDER_CYCLE',
          path: `data.folders[${i}].parentId`,
          message: `Thư mục "${f.name}" tự tham chiếu làm thư mục cha của chính nó.`,
        })
      } else if (!folderMap.has(f.parentId)) {
        addError({
          code: 'BROKEN_FK',
          path: `data.folders[${i}].parentId`,
          message: `Thư mục "${f.name}" trỏ tới parentId=${f.parentId} không tồn tại trong bản sao lưu.`,
        })
      }
    }
  }

  // Detect any multi-hop folder cycles
  const visitState = new Map<string, 'visiting' | 'visited'>()
  for (const f of folders) {
    if (visitState.get(f.id) === 'visited') continue
    const pathStack: string[] = []
    let cursor: string | null = f.id
    while (cursor !== null) {
      const state = visitState.get(cursor)
      if (state === 'visiting') {
        addError({
          code: 'FOLDER_CYCLE',
          path: 'data.folders',
          message: `Phát hiện vòng lặp quan hệ cha-con trong cây thư mục (liên quan tới thư mục id=${cursor}).`,
        })
        break
      }
      if (state === 'visited') {
        break
      }
      visitState.set(cursor, 'visiting')
      pathStack.push(cursor)
      const node = folderMap.get(cursor)
      cursor = node?.parentId ?? null
      if (cursor !== null && !folderMap.has(cursor)) {
        break
      }
    }
    for (const id of pathStack) {
      visitState.set(id, 'visited')
    }
  }

  const tagIds = new Set<string>()
  const tagNormNames = new Set<string>()
  for (let i = 0; i < tags.length; i += 1) {
    const t = tags[i]!
    if (tagIds.has(t.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.tags[${i}].id`,
        message: `Trùng mã Tag (id=${t.id}).`,
      })
    } else {
      tagIds.add(t.id)
    }
    if (tagNormNames.has(t.normalizedName)) {
      addError({
        code: 'DUPLICATE_TAG_NAME',
        path: `data.tags[${i}].name`,
        message: `Trùng tên Tag chuẩn hóa "#${t.name}" (${t.normalizedName}).`,
      })
    } else {
      tagNormNames.add(t.normalizedName)
    }
  }

  const quizSetIds = new Set<string>()
  for (let i = 0; i < quizSets.length; i += 1) {
    const s = quizSets[i]!
    if (quizSetIds.has(s.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.quizSets[${i}].id`,
        message: `Trùng mã bộ đề (id=${s.id}).`,
      })
    } else {
      quizSetIds.add(s.id)
    }
    if (!folderMap.has(s.folderId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.quizSets[${i}].folderId`,
        message: `Bộ đề "${s.title}" trỏ tới folderId=${s.folderId} không tồn tại.`,
      })
    }
  }

  const quizSetTagPairs = new Set<string>()
  for (let i = 0; i < quizSetTags.length; i += 1) {
    const link = quizSetTags[i]!
    const pairKey = `${link.quizSetId}:${link.tagId}`
    if (quizSetTagPairs.has(pairKey)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.quizSetTags[${i}]`,
        message: `Trùng liên kết Tag (${link.quizSetId} - ${link.tagId}).`,
      })
    } else {
      quizSetTagPairs.add(pairKey)
    }
    if (!quizSetIds.has(link.quizSetId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.quizSetTags[${i}].quizSetId`,
        message: `Liên kết Tag trỏ tới quizSetId=${link.quizSetId} không tồn tại.`,
      })
    }
    if (!tagIds.has(link.tagId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.quizSetTags[${i}].tagId`,
        message: `Liên kết Tag trỏ tới tagId=${link.tagId} không tồn tại.`,
      })
    }
  }

  const questionMap = new Map<string, FullBackupQuestionRow>()
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i]!
    if (questionMap.has(q.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.questions[${i}].id`,
        message: `Trùng mã câu hỏi (id=${q.id}).`,
      })
    } else {
      questionMap.set(q.id, q)
    }
    if (!quizSetIds.has(q.quizSetId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.questions[${i}].quizSetId`,
        message: `Câu hỏi id=${q.id} trỏ tới quizSetId=${q.quizSetId} không tồn tại.`,
      })
    }
  }

  const optionIds = new Set<string>()
  const optionsByQuestion = new Map<string, FullBackupQuestionOptionRow[]>()
  for (let i = 0; i < questionOptions.length; i += 1) {
    const opt = questionOptions[i]!
    if (optionIds.has(opt.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.questionOptions[${i}].id`,
        message: `Trùng mã phương án (id=${opt.id}).`,
      })
    } else {
      optionIds.add(opt.id)
    }
    if (!questionMap.has(opt.questionId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.questionOptions[${i}].questionId`,
        message: `Phương án id=${opt.id} trỏ tới questionId=${opt.questionId} không tồn tại.`,
      })
    } else {
      const list = optionsByQuestion.get(opt.questionId)
      if (list) list.push(opt)
      else optionsByQuestion.set(opt.questionId, [opt])
    }
  }

  for (const [qId, q] of questionMap.entries()) {
    const opts = optionsByQuestion.get(qId) ?? []
    const correctCount = opts.filter((o) => o.isCorrect).length

    if (q.type === 'SINGLE_CHOICE') {
      if (opts.length < MIN_OPTIONS_PER_QUESTION || opts.length > MAX_OPTIONS_PER_QUESTION) {
        addError({
          code: 'INVALID_QUESTION_OPTIONS',
          path: 'data.questionOptions',
          message: `Câu hỏi id=${qId} có ${opts.length} phương án (cần từ ${MIN_OPTIONS_PER_QUESTION} đến ${MAX_OPTIONS_PER_QUESTION}).`,
        })
      } else if (correctCount !== 1) {
        addError({
          code: 'INVALID_QUESTION_OPTIONS',
          path: 'data.questionOptions',
          message: `Câu hỏi SINGLE_CHOICE id=${qId} phải có đúng 1 đáp án đúng (hiện có ${correctCount}).`,
        })
      }
    } else if (q.type === 'MULTIPLE_CHOICE') {
      if (opts.length < MIN_OPTIONS_PER_QUESTION || opts.length > MAX_OPTIONS_PER_QUESTION) {
        addError({
          code: 'INVALID_QUESTION_OPTIONS',
          path: 'data.questionOptions',
          message: `Câu hỏi MULTIPLE_CHOICE id=${qId} có ${opts.length} phương án (cần từ ${MIN_OPTIONS_PER_QUESTION} đến ${MAX_OPTIONS_PER_QUESTION}).`,
        })
      } else if (correctCount < MIN_MULTIPLE_CHOICE_CORRECT) {
        addError({
          code: 'INVALID_QUESTION_OPTIONS',
          path: 'data.questionOptions',
          message: `Câu hỏi MULTIPLE_CHOICE id=${qId} phải có ít nhất ${MIN_MULTIPLE_CHOICE_CORRECT} đáp án đúng (hiện có ${correctCount}).`,
        })
      }
    } else if (q.type === 'TRUE_FALSE') {
      if (opts.length !== TRUE_FALSE_OPTION_COUNT) {
        addError({
          code: 'INVALID_QUESTION_OPTIONS',
          path: 'data.questionOptions',
          message: `Câu hỏi TRUE_FALSE id=${qId} phải có đúng ${TRUE_FALSE_OPTION_COUNT} phương án (hiện có ${opts.length}).`,
        })
      } else if (correctCount !== 1) {
        addError({
          code: 'INVALID_QUESTION_OPTIONS',
          path: 'data.questionOptions',
          message: `Câu hỏi TRUE_FALSE id=${qId} phải có đúng 1 đáp án đúng (hiện có ${correctCount}).`,
        })
      }
    } else if (q.type === 'FILL_BLANK') {
      if (opts.length < MIN_FILL_BLANK_ANSWERS || opts.length > MAX_FILL_BLANK_ANSWERS) {
        addError({
          code: 'INVALID_QUESTION_OPTIONS',
          path: 'data.questionOptions',
          message: `Câu hỏi FILL_BLANK id=${qId} phải có từ ${MIN_FILL_BLANK_ANSWERS} đến ${MAX_FILL_BLANK_ANSWERS} đáp án chấp nhận (hiện có ${opts.length}).`,
        })
      } else if (correctCount !== opts.length) {
        addError({
          code: 'INVALID_QUESTION_OPTIONS',
          path: 'data.questionOptions',
          message: `Câu hỏi FILL_BLANK id=${qId}: mọi đáp án chấp nhận phải có isCorrect = true.`,
        })
      }
    }
  }

  const attemptIds = new Set<string>()
  for (let i = 0; i < quizAttempts.length; i += 1) {
    const attempt = quizAttempts[i]!
    if (attemptIds.has(attempt.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.quizAttempts[${i}].id`,
        message: `Trùng mã phiên lịch sử (id=${attempt.id}).`,
      })
    } else {
      attemptIds.add(attempt.id)
    }
    if (attempt.quizSetId !== null && !quizSetIds.has(attempt.quizSetId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.quizAttempts[${i}].quizSetId`,
        message: `Phiên lịch sử id=${attempt.id} trỏ tới quizSetId=${attempt.quizSetId} không tồn tại.`,
      })
    }
  }

  const answerIds = new Set<string>()
  for (let i = 0; i < attemptAnswers.length; i += 1) {
    const ans = attemptAnswers[i]!
    if (answerIds.has(ans.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.attemptAnswers[${i}].id`,
        message: `Trùng mã câu trả lời lịch sử (id=${ans.id}).`,
      })
    } else {
      answerIds.add(ans.id)
    }
    if (!attemptIds.has(ans.attemptId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.attemptAnswers[${i}].attemptId`,
        message: `Câu trả lời lịch sử id=${ans.id} trỏ tới attemptId=${ans.attemptId} không tồn tại.`,
      })
    }
    if (ans.questionId !== null && !questionMap.has(ans.questionId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.attemptAnswers[${i}].questionId`,
        message: `Câu trả lời lịch sử id=${ans.id} trỏ tới questionId=${ans.questionId} không tồn tại.`,
      })
    }
  }

  const mistakeIds = new Set<string>()
  const mistakeQuestionIds = new Set<string>()
  for (let i = 0; i < mistakeRecords.length; i += 1) {
    const record = mistakeRecords[i]!
    if (mistakeIds.has(record.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.mistakeRecords[${i}].id`,
        message: `Trùng mã bản ghi Kho câu sai (id=${record.id}).`,
      })
    } else {
      mistakeIds.add(record.id)
    }
    if (mistakeQuestionIds.has(record.questionId)) {
      addError({
        code: 'DUPLICATE_MISTAKE_QUESTION',
        path: `data.mistakeRecords[${i}].questionId`,
        message: `Trùng questionId=${record.questionId} trong bảng Kho câu sai (mistakeRecords).`,
      })
    } else {
      mistakeQuestionIds.add(record.questionId)
    }
    if (!questionMap.has(record.questionId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.mistakeRecords[${i}].questionId`,
        message: `Bản ghi Kho câu sai id=${record.id} trỏ tới questionId=${record.questionId} không tồn tại.`,
      })
    }
  }

  // Flashcard cross-table referential integrity (v5+)
  const flashcardDeckIds = new Set<string>()
  for (let i = 0; i < flashcardDecks.length; i += 1) {
    const deck = flashcardDecks[i]!
    if (flashcardDeckIds.has(deck.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.flashcardDecks[${i}].id`,
        message: `Trùng mã bộ thẻ Flashcard (id=${deck.id}).`,
      })
    } else {
      flashcardDeckIds.add(deck.id)
    }
    if (!folderMap.has(deck.folderId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.flashcardDecks[${i}].folderId`,
        message: `Bộ thẻ "${deck.title}" trỏ tới folderId=${deck.folderId} không tồn tại.`,
      })
    }
  }

  const flashcardDeckTagPairs = new Set<string>()
  for (let i = 0; i < flashcardDeckTags.length; i += 1) {
    const link = flashcardDeckTags[i]!
    const pairKey = `${link.deckId}:${link.tagId}`
    if (flashcardDeckTagPairs.has(pairKey)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.flashcardDeckTags[${i}]`,
        message: `Trùng liên kết Tag bộ thẻ (${link.deckId} - ${link.tagId}).`,
      })
    } else {
      flashcardDeckTagPairs.add(pairKey)
    }
    if (!flashcardDeckIds.has(link.deckId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.flashcardDeckTags[${i}].deckId`,
        message: `Liên kết Tag bộ thẻ trỏ tới deckId=${link.deckId} không tồn tại.`,
      })
    }
    if (!tagIds.has(link.tagId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.flashcardDeckTags[${i}].tagId`,
        message: `Liên kết Tag bộ thẻ trỏ tới tagId=${link.tagId} không tồn tại.`,
      })
    }
  }

  const flashcardIds = new Set<string>()
  for (let i = 0; i < flashcards.length; i += 1) {
    const card = flashcards[i]!
    if (flashcardIds.has(card.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.flashcards[${i}].id`,
        message: `Trùng mã thẻ Flashcard (id=${card.id}).`,
      })
    } else {
      flashcardIds.add(card.id)
    }
    if (!flashcardDeckIds.has(card.deckId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.flashcards[${i}].deckId`,
        message: `Thẻ Flashcard id=${card.id} trỏ tới deckId=${card.deckId} không tồn tại.`,
      })
    }
  }

  const progressIds = new Set<string>()
  const progressCardIds = new Set<string>()
  for (let i = 0; i < flashcardProgresses.length; i += 1) {
    const prog = flashcardProgresses[i]!
    if (progressIds.has(prog.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.flashcardProgresses[${i}].id`,
        message: `Trùng mã tiến độ Flashcard (id=${prog.id}).`,
      })
    } else {
      progressIds.add(prog.id)
    }
    if (progressCardIds.has(prog.flashcardId)) {
      addError({
        code: 'DUPLICATE_FLASHCARD_PROGRESS',
        path: `data.flashcardProgresses[${i}].flashcardId`,
        message: `Trùng flashcardId=${prog.flashcardId} trong bảng tiến độ Flashcard.`,
      })
    } else {
      progressCardIds.add(prog.flashcardId)
    }
    if (!flashcardIds.has(prog.flashcardId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.flashcardProgresses[${i}].flashcardId`,
        message: `Bản ghi tiến độ Flashcard id=${prog.id} trỏ tới flashcardId=${prog.flashcardId} không tồn tại.`,
      })
    }
  }

  // Question Flashcard SRS progress integrity (v6+)
  const qProgressIds = new Set<string>()
  const qProgressQuestionIds = new Set<string>()
  for (let i = 0; i < questionFlashcardProgresses.length; i += 1) {
    const prog = questionFlashcardProgresses[i]!
    if (qProgressIds.has(prog.id)) {
      addError({
        code: 'DUPLICATE_ID',
        path: `data.questionFlashcardProgresses[${i}].id`,
        message: `Trùng mã tiến độ SRS câu hỏi (id=${prog.id}).`,
      })
    } else {
      qProgressIds.add(prog.id)
    }
    if (qProgressQuestionIds.has(prog.questionId)) {
      addError({
        code: 'DUPLICATE_QUESTION_FLASHCARD_PROGRESS',
        path: `data.questionFlashcardProgresses[${i}].questionId`,
        message: `Trùng questionId=${prog.questionId} trong bảng tiến độ SRS câu hỏi.`,
      })
    } else {
      qProgressQuestionIds.add(prog.questionId)
    }
    if (!questionMap.has(prog.questionId)) {
      addError({
        code: 'BROKEN_FK',
        path: `data.questionFlashcardProgresses[${i}].questionId`,
        message: `Bản ghi tiến độ SRS câu hỏi id=${prog.id} trỏ tới questionId=${prog.questionId} không tồn tại.`,
      })
    }
  }

  // Validate optional embedded local image assets (v3+)
  const referencedManagedFiles = new Set<string>()
  for (const q of questions) {
    const qFile = extractManagedUploadFilename(q.imageUrl)
    if (qFile) referencedManagedFiles.add(qFile)
    const expFile = extractManagedUploadFilename(q.explanationImageUrl)
    if (expFile) referencedManagedFiles.add(expFile)
  }
  for (const c of flashcards) {
    const frontFile = extractManagedUploadFilename(c.frontImageUrl)
    if (frontFile) referencedManagedFiles.add(frontFile)
    const backFile = extractManagedUploadFilename(c.backImageUrl)
    if (backFile) referencedManagedFiles.add(backFile)
  }

  let normalizedAssets: FullBackupAssets | undefined
  let embeddedBytes = 0

  if (parsed.assets !== undefined && parsed.assets !== null) {
    if (!isPlainObject(parsed.assets)) {
      addError({
        code: 'INVALID_ASSETS',
        path: 'assets',
        message:
          'Trường tùy chọn "assets" phải là một JSON Object ánh xạ tên tệp ảnh sang dữ liệu base64.',
      })
    } else {
      const assetsMap: FullBackupAssets = {}
      const rawAssetEntries = Object.entries(parsed.assets)

      for (const [rawFilename, rawEntry] of rawAssetEntries) {
        const normalizedFilename = normalizeUploadFilename(rawFilename)
        if (!isSafeUploadFilename(normalizedFilename)) {
          addError({
            code: 'INVALID_ASSET_FILENAME',
            path: `assets.${rawFilename}`,
            message: `Tên tệp ảnh nhúng "${rawFilename}" không hợp lệ (chỉ chấp nhận dạng <uuid>.png|jpg|webp|gif).`,
          })
          continue
        }

        const checked = backupAssetEntrySchema.safeParse(rawEntry)
        if (!checked.success) {
          addError({
            code: 'INVALID_ASSET_ENTRY',
            path: `assets.${rawFilename}`,
            message: `Ảnh nhúng "${rawFilename}": ${checked.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.'}`,
          })
          continue
        }

        const ext = getExtensionFromFilename(normalizedFilename)
        const expectedMime = ext ? getMimeTypeForExtension(ext) : null
        if (expectedMime && checked.data.mimeType !== expectedMime) {
          addError({
            code: 'ASSET_MIME_MISMATCH',
            path: `assets.${rawFilename}.mimeType`,
            message: `Ảnh nhúng "${rawFilename}": mimeType="${checked.data.mimeType}" không khớp phần mở rộng tệp (${expectedMime}).`,
          })
          continue
        }

        const padding = checked.data.base64.endsWith('==')
          ? 2
          : checked.data.base64.endsWith('=')
            ? 1
            : 0
        const decodedByteEstimate = Math.floor((checked.data.base64.length * 3) / 4) - padding
        if (decodedByteEstimate <= 0 || decodedByteEstimate > MAX_IMAGE_UPLOAD_BYTES) {
          addError({
            code: 'INVALID_ASSET_ENTRY',
            path: `assets.${rawFilename}.base64`,
            message: `Ảnh nhúng "${rawFilename}" có dung lượng giải mã vượt quá giới hạn cho phép.`,
          })
          continue
        }

        embeddedBytes += decodedByteEstimate
        assetsMap[normalizedFilename] = {
          mimeType: checked.data.mimeType,
          base64: checked.data.base64,
          size: decodedByteEstimate,
        }
      }

      if (embeddedBytes > MAX_EMBEDDED_BACKUP_ASSETS_BYTES) {
        addError({
          code: 'ASSETS_TOO_LARGE',
          path: 'assets',
          message: `Tổng dung lượng ảnh nhúng vượt quá giới hạn tối đa ${(MAX_EMBEDDED_BACKUP_ASSETS_BYTES / (1024 * 1024)).toFixed(0)} MB.`,
        })
      }

      if (Object.keys(assetsMap).length > 0) {
        normalizedAssets = assetsMap
      }
    }
  }

  let missingEmbeddedAssets = 0
  for (const filename of referencedManagedFiles) {
    if (!normalizedAssets || !normalizedAssets[filename]) {
      missingEmbeddedAssets += 1
    }
  }

  const assetSummary: FullBackupAssetSummary = {
    referencedLocalImages: referencedManagedFiles.size,
    embeddedAssets: normalizedAssets ? Object.keys(normalizedAssets).length : 0,
    embeddedBytes,
    missingEmbeddedAssets,
  }

  if (totalErrorCount > 0 || exportedAt === null) {
    return {
      valid: false,
      schemaVersion: parsed.schemaVersion,
      exportedAt,
      errors,
      totalErrorCount,
      stats,
      assetSummary,
      data: null,
    }
  }

  return {
    valid: true,
    schemaVersion: parsed.schemaVersion,
    exportedAt,
    errors: [],
    totalErrorCount: 0,
    stats,
    assetSummary,
    data: {
      schemaVersion: parsed.schemaVersion,
      exportType: 'full_backup',
      exportedAt,
      app: 'GeminiQuiz',
      stats,
      data: normalizedData,
      ...(normalizedAssets ? { assets: normalizedAssets } : {}),
    },
  }
}

// ============================================================================
// Filename & HTTP Content-Disposition helpers (UTF-8 + ASCII safe)
// ============================================================================

function formatDateTag(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function sanitizeAsciiSlug(input: string, fallback: string): string {
  const ascii = input
    .normalize('NFKD')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  return ascii.length > 0 ? ascii : fallback
}

function sanitizeUnicodeFilenameSegment(input: string, fallback: string): string {
  const cleaned = input
    .normalize('NFC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
  return cleaned.length > 0 ? cleaned : fallback
}

export interface ExportFilenamePair {
  asciiFilename: string
  utf8Filename: string
}

export function buildExportFilename(
  prefix: 'quiz-set' | 'flashcard-deck' | 'folder' | 'backup',
  label?: string,
  date: Date = new Date(),
): ExportFilenamePair {
  const dateTag = formatDateTag(date)

  if (prefix === 'backup' || !label || label.trim().length === 0) {
    const base = `geminiquiz-${prefix}-${dateTag}.json`
    return { asciiFilename: base, utf8Filename: base }
  }

  const asciiSlug = sanitizeAsciiSlug(label, prefix)
  const utf8Segment = sanitizeUnicodeFilenameSegment(label, prefix)

  return {
    asciiFilename: `geminiquiz-${prefix}-${asciiSlug}-${dateTag}.json`,
    utf8Filename: `geminiquiz-${prefix}-${utf8Segment}-${dateTag}.json`,
  }
}

export function buildContentDispositionHeader(filenames: ExportFilenamePair): string {
  const safeAscii = filenames.asciiFilename.replace(/["\\\r\n]/g, '')
  const encodedUtf8 = encodeURIComponent(filenames.utf8Filename).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  )
  return `attachment; filename="${safeAscii}"; filename*=UTF-8''${encodedUtf8}`
}

export function isValidExportUuid(value: string): boolean {
  return isValidUuid(value)
}
