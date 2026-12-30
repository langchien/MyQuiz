import { z } from 'zod'
import type { TagSummary } from '@/features/tags/schemas'

export const FOLDER_NAME_MAX_LENGTH = 100

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidFolderUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

export const uuidSchema = z.string().regex(UUID_REGEX, 'Mã định danh không đúng chuẩn UUID.')

export const folderNameSchema = z
  .string()
  .trim()
  .min(1, 'Tên thư mục không được để trống.')
  .max(FOLDER_NAME_MAX_LENGTH, `Tên thư mục tối đa ${FOLDER_NAME_MAX_LENGTH} ký tự.`)

export const createFolderSchema = z.object({
  name: folderNameSchema,
  parentId: uuidSchema.nullable().default(null),
})

export const renameFolderSchema = z.object({
  id: uuidSchema,
  name: folderNameSchema,
})

export const moveFolderSchema = z.object({
  id: uuidSchema,
  targetParentId: uuidSchema.nullable(),
})

export const deleteFolderModeSchema = z.enum(['restrict', 'move_to_parent', 'delete_recursive'])

export const deleteFolderSchema = z.object({
  id: uuidSchema,
  mode: deleteFolderModeSchema.default('restrict'),
  reassignQuizSetsToFolderId: uuidSchema.nullable().optional(),
})

export const moveQuizSetSchema = z.object({
  id: uuidSchema,
  targetFolderId: uuidSchema,
})

export const deleteQuizSetSchema = z.object({
  id: uuidSchema,
})

export type CreateFolderInput = z.infer<typeof createFolderSchema>
export type RenameFolderInput = z.infer<typeof renameFolderSchema>
export type MoveFolderInput = z.infer<typeof moveFolderSchema>
export type DeleteFolderMode = z.infer<typeof deleteFolderModeSchema>
export type DeleteFolderInput = z.infer<typeof deleteFolderSchema>
export type MoveQuizSetInput = z.infer<typeof moveQuizSetSchema>
export type DeleteQuizSetInput = z.infer<typeof deleteQuizSetSchema>

export type FolderErrorCode =
  | 'VALIDATION_ERROR'
  | 'FOLDER_NOT_FOUND'
  | 'PARENT_NOT_FOUND'
  | 'QUIZ_SET_NOT_FOUND'
  | 'TARGET_FOLDER_NOT_FOUND'
  | 'CYCLE_DETECTED'
  | 'DUPLICATE_NAME'
  | 'FOLDER_NOT_EMPTY'
  | 'REASSIGN_TARGET_REQUIRED'
  | 'INVALID_REASSIGN_TARGET'
  | 'INTERNAL_ERROR'

export type FolderActionResult<T> =
  { ok: true; data: T } | { ok: false; code: FolderErrorCode; error: string }

export interface FlatFolderRow {
  id: string
  name: string
  parentId: string | null
  position: number
}

export interface SidebarQuizSetItem {
  id: string
  folderId: string
  title: string
  updatedAt: string
}

export interface SidebarFlashcardDeckItem {
  id: string
  folderId: string
  title: string
  updatedAt: string
  sourceKind?: 'standalone' | 'quiz_set'
}

export interface FolderTreeNode {
  id: string
  name: string
  parentId: string | null
  position: number
  children: FolderTreeNode[]
  quizSets: SidebarQuizSetItem[]
  flashcardDecks: SidebarFlashcardDeckItem[]
}

export interface SidebarFolderData {
  ok: boolean
  tree: FolderTreeNode[]
  flatFolders: FlatFolderRow[]
  totalFolders: number
  totalQuizSets: number
  totalFlashcardDecks: number
  error?: string
}

export interface FolderBreadcrumbItem {
  id: string
  name: string
}

export interface FolderSelectOption {
  id: string
  name: string
  depth: number
  pathLabel: string
  disabled: boolean
}

export interface FolderSubtreeStats {
  subfolderCount: number
  quizSetCount: number
  directSubfolderCount: number
  directQuizSetCount: number
  flashcardDeckCount: number
  directFlashcardDeckCount: number
}

export interface FolderMutationData {
  id: string
  name: string
  parentId: string | null
  position: number
}

export interface DeleteFolderResult {
  deletedFolderCount: number
  deletedQuizSetCount: number
  deletedFlashcardDeckCount: number
  movedFolderCount: number
  movedQuizSetCount: number
  movedFlashcardDeckCount: number
  parentId: string | null
}

export interface QuizSetMutationData {
  id: string
  folderId: string
  title: string
}

export interface FolderChildSummary {
  id: string
  name: string
  parentId: string | null
  position: number
  directSubfolderCount: number
  directQuizSetCount: number
  directFlashcardDeckCount: number
  totalSubfolderCount: number
  totalQuizSetCount: number
  totalFlashcardDeckCount: number
}

export interface FolderQuizSetSummary {
  id: string
  folderId: string
  title: string
  description: string | null
  questionCount: number
  updatedAt: string
  tags: TagSummary[]
}

export interface FolderDetailData {
  folder: {
    id: string
    name: string
    parentId: string | null
    position: number
    createdAt: string
    updatedAt: string
  }
  ancestors: FolderBreadcrumbItem[]
  children: FolderChildSummary[]
  quizSets: FolderQuizSetSummary[]
  subtreeStats: FolderSubtreeStats
}

export interface QuizSetQuestionPreview {
  id: string
  position: number
  type: string
  content: string
  hasHint: boolean
  hasImage: boolean
  imageUrl: string | null
  explanationImageUrl: string | null
  optionCount: number
}

export interface QuizSetDetailData {
  quizSet: {
    id: string
    folderId: string
    title: string
    description: string | null
    questionCount: number
    createdAt: string
    updatedAt: string
  }
  folder: {
    id: string
    name: string
  }
  ancestors: FolderBreadcrumbItem[]
  tags: TagSummary[]
  questions: QuizSetQuestionPreview[]
}
