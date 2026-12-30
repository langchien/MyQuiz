import { z } from 'zod'
import { folderNameSchema, uuidSchema } from '@/features/folders/schemas'
import type { FolderBranchIssue, FullBackupValidationIssue } from '@/lib/export-json-schema'
import type { LocalUploadStorageStats } from '@/lib/image-upload-config'

export const MAX_BRANCH_IMPORT_BYTES = 10 * 1024 * 1024 // 10 MB
export const MAX_BACKUP_RESTORE_BYTES = 50 * 1024 * 1024 // 50 MB (supports v3 embedded local image assets)
export const REPLACE_CONFIRM_PHRASE = 'THAY THE'

export const restoreModeSchema = z.enum(['merge', 'replace'])
export type RestoreMode = z.infer<typeof restoreModeSchema>

export const importFolderBranchRequestSchema = z.object({
  kind: z.literal('folder_branch'),
  rawJson: z.string().trim().min(1, 'Nội dung JSON nhánh thư mục đang trống.'),
  targetParentFolderId: uuidSchema.nullable().default(null),
  rootNameOverride: folderNameSchema.optional(),
})

export const restoreFullBackupRequestSchema = z.object({
  kind: z.literal('full_backup'),
  rawJson: z.string().trim().min(1, 'Nội dung tệp sao lưu đang trống.'),
  mode: restoreModeSchema.default('merge'),
  confirmReplace: z.boolean().optional().default(false),
})

export const restoreApiRequestSchema = z.discriminatedUnion('kind', [
  importFolderBranchRequestSchema,
  restoreFullBackupRequestSchema,
])

export type ImportFolderBranchInput = z.input<typeof importFolderBranchRequestSchema>
export type RestoreFullBackupInput = z.input<typeof restoreFullBackupRequestSchema>
export type RestoreApiRequest = z.infer<typeof restoreApiRequestSchema>

export type ExportErrorCode =
  | 'VALIDATION_ERROR'
  | 'QUIZ_SET_NOT_FOUND'
  | 'QUIZ_SET_EMPTY'
  | 'FOLDER_NOT_FOUND'
  | 'INTERNAL_ERROR'

export type RestoreErrorCode =
  | 'VALIDATION_ERROR'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_SCHEMA_VERSION'
  | 'INVALID_PACKAGE_TYPE'
  | 'INVALID_BRANCH_JSON'
  | 'INVALID_BACKUP_JSON'
  | 'TARGET_FOLDER_NOT_FOUND'
  | 'CONFIRMATION_REQUIRED'
  | 'INTERNAL_ERROR'

export interface BackupOverviewStats {
  ok: boolean
  folders: number
  tags: number
  quizSets: number
  questions: number
  quizAttempts: number
  attemptAnswers: number
  mistakeRecords: number
  flashcardDecks: number
  flashcards: number
  flashcardProgresses: number
  questionFlashcardProgresses: number
  localImages: LocalUploadStorageStats
  error?: string
}

export const cleanupOrphanUploadsInputSchema = z.object({
  minAgeMs: z.number().int().min(0).max(86_400_000).optional(),
})

export type CleanupOrphanUploadsInput = z.input<typeof cleanupOrphanUploadsInputSchema>

export interface CleanupOrphanUploadsData {
  deletedCount: number
  freedBytes: number
  skippedRecentCount: number
  failedCount: number
  remainingStats: LocalUploadStorageStats
}

export interface ImportFolderBranchResult {
  kind: 'folder_branch'
  rootFolderId: string
  rootFolderName: string
  parentFolderId: string | null
  parentFolderName: string | null
  renamedFrom: string | null
  folderCount: number
  quizSetCount: number
  questionCount: number
  optionCount: number
  flashcardDeckCount: number
  flashcardCount: number
  createdTagCount: number
  reusedTagCount: number
  preservedQuestionIdCount: number
  regeneratedQuestionIdCount: number
  preservedCardIdCount: number
  regeneratedCardIdCount: number
  warningCount: number
}

export interface RestoreFullBackupResult {
  kind: 'full_backup'
  mode: RestoreMode
  schemaVersion: number
  exportedAt: string
  restored: {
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
  skipped: {
    folders: number
    mergedFolders: number
    tags: number
    quizSets: number
    questions: number
    quizAttempts: number
    attemptAnswers: number
    mistakeRecords: number
    flashcardDecks: number
    flashcards: number
    flashcardProgresses: number
    questionFlashcardProgresses: number
  }
  assets: {
    restored: number
    skippedExisting: number
    missingLocalRefs: number
    failed: number
  }
}

export type RestoreApiResponseData = ImportFolderBranchResult | RestoreFullBackupResult

export type RestoreApiResponse =
  | { ok: true; data: RestoreApiResponseData }
  | {
      ok: false
      code: RestoreErrorCode
      error: string
      issues?: Array<FolderBranchIssue | FullBackupValidationIssue>
    }
