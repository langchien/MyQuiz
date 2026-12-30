import crypto from 'node:crypto'
import { all } from '@prisma/orm-postgres/orm-client'
import { FOLDER_NAME_MAX_LENGTH } from '@/features/folders/schemas'
import { normalizeFolderNameForCompare } from '@/features/folders/tree'
import { replayAttemptAnswersForMistakes } from '@/features/mistakes/sync-logic'
import { resolveAndAttachDeckTagsInTx, resolveAndAttachTagsInTx } from '@/features/tags/service'
import {
  validateFolderBranchJson,
  validateFullBackupJson,
  type FolderBranchIssue,
  type FullBackupExportPayload,
  type FullBackupFolderRow,
  type FullBackupMistakeRecordRow,
  type FullBackupValidationIssue,
  type NormalizedFolderBranchNode,
} from '@/lib/export-json-schema'
import { cleanupUnreferencedUploads } from '@/lib/image-cleanup'
import { readUploadedImageFile, saveUploadedImageBuffer } from '@/lib/image-storage'
import { extractManagedUploadFilename } from '@/lib/image-upload-config'
import type { PrismaDb } from '@/lib/prisma'
import type { SupportedQuestionType } from '@/lib/question-types'
import {
  MAX_BACKUP_RESTORE_BYTES,
  MAX_BRANCH_IMPORT_BYTES,
  importFolderBranchRequestSchema,
  restoreFullBackupRequestSchema,
  type ImportFolderBranchInput,
  type ImportFolderBranchResult,
  type RestoreErrorCode,
  type RestoreFullBackupInput,
  type RestoreFullBackupResult,
} from './export-schemas'

const INSERT_CHUNK_SIZE = 500
const IN_QUERY_CHUNK_SIZE = 500

export class RestoreServiceError extends Error {
  readonly code: RestoreErrorCode
  readonly issues?: Array<FolderBranchIssue | FullBackupValidationIssue>

  constructor(
    code: RestoreErrorCode,
    message: string,
    issues?: Array<FolderBranchIssue | FullBackupValidationIssue>,
  ) {
    super(message)
    this.name = 'RestoreServiceError'
    this.code = code
    this.issues = issues
  }
}

function chunkArray<T>(items: readonly T[], chunkSize: number): T[][] {
  if (items.length === 0) return []
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize))
  }
  return chunks
}

function resolveUniqueSiblingFolderName(
  desiredName: string,
  existingNormalizedNames: ReadonlySet<string>,
): { finalName: string; renamedFrom: string | null } {
  const trimmed = desiredName.trim()
  if (!existingNormalizedNames.has(normalizeFolderNameForCompare(trimmed))) {
    return { finalName: trimmed, renamedFrom: null }
  }

  for (let suffixIndex = 1; suffixIndex <= 500; suffixIndex += 1) {
    const suffix = suffixIndex === 1 ? ' (Bản sao)' : ` (Bản sao ${suffixIndex})`
    const maxBaseLength = Math.max(1, FOLDER_NAME_MAX_LENGTH - suffix.length)
    const candidate = `${trimmed.slice(0, maxBaseLength).trimEnd()}${suffix}`
    if (!existingNormalizedNames.has(normalizeFolderNameForCompare(candidate))) {
      return { finalName: candidate, renamedFrom: trimmed }
    }
  }

  const fallbackSuffix = ` (${crypto.randomUUID().slice(0, 8)})`
  const maxBaseLength = Math.max(1, FOLDER_NAME_MAX_LENGTH - fallbackSuffix.length)
  return {
    finalName: `${trimmed.slice(0, maxBaseLength).trimEnd()}${fallbackSuffix}`,
    renamedFrom: trimmed,
  }
}

function collectBranchCandidateQuestionIds(node: NormalizedFolderBranchNode, out: string[]): void {
  for (const quizSet of node.quizSets) {
    for (const q of quizSet.questions) {
      if (q.id !== null) {
        out.push(q.id)
      }
    }
  }
  for (const child of node.children) {
    collectBranchCandidateQuestionIds(child, out)
  }
}

function collectBranchCandidateCardIds(node: NormalizedFolderBranchNode, out: string[]): void {
  for (const deck of node.flashcardDecks) {
    for (const card of deck.cards) {
      if (card.id !== null) {
        out.push(card.id)
      }
    }
  }
  for (const child of node.children) {
    collectBranchCandidateCardIds(child, out)
  }
}

/**
 * Groups backup folders into strict topological depth layers so parents are
 * always inserted before their children (satisfying self-referencing FK).
 */
function groupFoldersByDepth(folders: readonly FullBackupFolderRow[]): FullBackupFolderRow[][] {
  const byId = new Map(folders.map((folder) => [folder.id, folder]))
  const depthMemo = new Map<string, number>()

  const getDepth = (folderId: string): number => {
    const cached = depthMemo.get(folderId)
    if (cached !== undefined) return cached

    const visited = new Set<string>()
    let depth = 0
    let cursor = byId.get(folderId)
    while (cursor && cursor.parentId !== null) {
      if (visited.has(cursor.id)) {
        break
      }
      visited.add(cursor.id)
      depth += 1
      cursor = byId.get(cursor.parentId)
    }

    depthMemo.set(folderId, depth)
    return depth
  }

  const layers = new Map<number, FullBackupFolderRow[]>()
  let maxDepth = 0
  for (const folder of folders) {
    const depth = getDepth(folder.id)
    if (depth > maxDepth) maxDepth = depth
    const list = layers.get(depth)
    if (list) list.push(folder)
    else layers.set(depth, [folder])
  }

  const ordered: FullBackupFolderRow[][] = []
  for (let d = 0; d <= maxDepth; d += 1) {
    const layer = layers.get(d)
    if (layer && layer.length > 0) {
      layer.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      ordered.push(layer)
    }
  }
  return ordered
}

// ============================================================================
// Level 2 Import: Folder Branch (atomic, never touches learning history)
// ============================================================================

export async function importFolderBranch(
  dbClient: PrismaDb,
  rawInput: ImportFolderBranchInput,
): Promise<ImportFolderBranchResult> {
  const parsed = importFolderBranchRequestSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new RestoreServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu đầu vào khi Import nhánh thư mục không hợp lệ.',
    )
  }

  const { rawJson, targetParentFolderId, rootNameOverride } = parsed.data

  if (Buffer.byteLength(rawJson, 'utf8') > MAX_BRANCH_IMPORT_BYTES) {
    throw new RestoreServiceError(
      'PAYLOAD_TOO_LARGE',
      `Tệp nhánh thư mục vượt quá giới hạn tối đa ${(MAX_BRANCH_IMPORT_BYTES / (1024 * 1024)).toFixed(0)} MB.`,
    )
  }

  const validation = validateFolderBranchJson(rawJson)
  if (!validation.valid || !validation.data) {
    const hasUnsupportedVersion = validation.errors.some(
      (issue) => issue.code === 'UNSUPPORTED_SCHEMA_VERSION',
    )
    const hasWrongType = validation.errors.some((issue) => issue.code === 'INVALID_EXPORT_TYPE')
    throw new RestoreServiceError(
      hasUnsupportedVersion
        ? 'UNSUPPORTED_SCHEMA_VERSION'
        : hasWrongType
          ? 'INVALID_PACKAGE_TYPE'
          : 'INVALID_BRANCH_JSON',
      validation.errors[0]?.message ?? 'Tệp nhánh thư mục không hợp lệ.',
      validation.errors,
    )
  }

  const branchRoot = validation.data.rootFolder

  return dbClient.transaction(async (tx) => {
    let parentFolderName: string | null = null
    if (targetParentFolderId !== null) {
      const parent = await tx.orm.public.Folder.select('id', 'name').first({
        id: targetParentFolderId,
      })
      if (!parent) {
        throw new RestoreServiceError(
          'TARGET_FOLDER_NOT_FOUND',
          'Thư mục cha đích không tồn tại hoặc đã bị xóa.',
        )
      }
      parentFolderName = parent.name
    }

    const existingSiblings =
      targetParentFolderId === null
        ? await tx.orm.public.Folder.where((f) => f.parentId.isNull())
            .select('id', 'name', 'position')
            .all()
        : await tx.orm.public.Folder.where({ parentId: targetParentFolderId })
            .select('id', 'name', 'position')
            .all()

    const siblingNames = new Set(existingSiblings.map((f) => normalizeFolderNameForCompare(f.name)))
    const maxSiblingPosition = existingSiblings.reduce(
      (max, f) => (f.position > max ? f.position : max),
      -1,
    )

    const desiredRootName = rootNameOverride ?? branchRoot.name
    const { finalName: finalRootName, renamedFrom } = resolveUniqueSiblingFolderName(
      desiredRootName,
      siblingNames,
    )

    // Pre-check candidate question & flashcard UUIDs in DB to preserve non-colliding IDs
    const candidateIds: string[] = []
    collectBranchCandidateQuestionIds(branchRoot, candidateIds)
    const existingQuestionIdSet = new Set<string>()
    for (const idChunk of chunkArray(candidateIds, IN_QUERY_CHUNK_SIZE)) {
      const rows = await tx.orm.public.Question.where((q) => q.id.in(idChunk))
        .select('id')
        .all()
      for (const row of rows) {
        existingQuestionIdSet.add(row.id.toLowerCase())
      }
    }

    const candidateCardIds: string[] = []
    collectBranchCandidateCardIds(branchRoot, candidateCardIds)
    const existingCardIdSet = new Set<string>()
    for (const idChunk of chunkArray(candidateCardIds, IN_QUERY_CHUNK_SIZE)) {
      const rows = await tx.orm.public.Flashcard.where((c) => c.id.in(idChunk))
        .select('id')
        .all()
      for (const row of rows) {
        existingCardIdSet.add(row.id.toLowerCase())
      }
    }

    let folderCount = 0
    let quizSetCount = 0
    let questionCount = 0
    let optionCount = 0
    let flashcardDeckCount = 0
    let flashcardCount = 0
    let preservedQuestionIdCount = 0
    let regeneratedQuestionIdCount = 0
    let preservedCardIdCount = 0
    let regeneratedCardIdCount = 0
    const createdTagIds = new Set<string>()
    const reusedTagIds = new Set<string>()

    const insertNodeRecursive = async (
      node: NormalizedFolderBranchNode,
      parentId: string | null,
      overrideName: string | null,
      position: number,
    ): Promise<string> => {
      const createdFolder = await tx.orm.public.Folder.select('id', 'name').create({
        name: overrideName ?? node.name,
        parentId,
        position,
      })
      folderCount += 1

      for (const quizSet of node.quizSets) {
        const createdSet = await tx.orm.public.QuizSet.select('id').create({
          folderId: createdFolder.id,
          title: quizSet.title,
          description: quizSet.description,
          flashcardEnabled: quizSet.flashcardEnabled,
        })
        quizSetCount += 1

        if (quizSet.tags.length > 0) {
          const attached = await resolveAndAttachTagsInTx(tx, createdSet.id, {
            newTagNames: quizSet.tags,
          })
          const newlyCreatedHere = new Set(attached.createdTags.map((t) => t.id))
          for (const t of attached.createdTags) {
            createdTagIds.add(t.id)
          }
          for (const t of attached.tags) {
            if (!newlyCreatedHere.has(t.id) && !createdTagIds.has(t.id)) {
              reusedTagIds.add(t.id)
            }
          }
        }

        if (quizSet.questions.length > 0) {
          const questionRows: Array<{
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
          }> = []

          const optionRows: Array<{
            questionId: string
            text: string
            isCorrect: boolean
            explanation: string | null
            position: number
          }> = []

          for (let qPos = 0; qPos < quizSet.questions.length; qPos += 1) {
            const q = quizSet.questions[qPos]!
            let assignedQuestionId: string
            if (q.id !== null && !existingQuestionIdSet.has(q.id.toLowerCase())) {
              assignedQuestionId = q.id.toLowerCase()
              existingQuestionIdSet.add(assignedQuestionId)
              preservedQuestionIdCount += 1
            } else {
              assignedQuestionId = crypto.randomUUID()
              existingQuestionIdSet.add(assignedQuestionId)
              if (q.id !== null) {
                regeneratedQuestionIdCount += 1
              }
            }

            questionRows.push({
              id: assignedQuestionId,
              quizSetId: createdSet.id,
              type: q.type,
              content: q.content,
              hint: q.hint,
              explanation: q.explanation,
              imageUrl: q.imageUrl,
              explanationImageUrl: q.explanationImageUrl,
              caseSensitive: q.type === 'FILL_BLANK' ? q.caseSensitive : false,
              position: qPos,
            })

            for (let optPos = 0; optPos < q.options.length; optPos += 1) {
              const opt = q.options[optPos]!
              optionRows.push({
                questionId: assignedQuestionId,
                text: opt.text,
                isCorrect: opt.isCorrect,
                explanation: opt.explanation,
                position: optPos,
              })
            }
          }

          for (const qChunk of chunkArray(questionRows, INSERT_CHUNK_SIZE)) {
            await tx.orm.public.Question.createAndCount(qChunk)
          }
          questionCount += questionRows.length

          for (const optChunk of chunkArray(optionRows, INSERT_CHUNK_SIZE)) {
            optionCount += await tx.orm.public.QuestionOption.createAndCount(optChunk)
          }
        }
      }

      for (const deck of node.flashcardDecks) {
        const createdDeck = await tx.orm.public.FlashcardDeck.select('id').create({
          folderId: createdFolder.id,
          title: deck.title,
          description: deck.description,
        })
        flashcardDeckCount += 1

        if (deck.tags.length > 0) {
          const attached = await resolveAndAttachDeckTagsInTx(tx, createdDeck.id, {
            newTagNames: deck.tags,
          })
          const newlyCreatedHere = new Set(attached.createdTags.map((t) => t.id))
          for (const t of attached.createdTags) {
            createdTagIds.add(t.id)
          }
          for (const t of attached.tags) {
            if (!newlyCreatedHere.has(t.id) && !createdTagIds.has(t.id)) {
              reusedTagIds.add(t.id)
            }
          }
        }

        if (deck.cards.length > 0) {
          const cardRows = deck.cards.map((card, cPos) => {
            let assignedCardId: string
            if (card.id !== null && !existingCardIdSet.has(card.id.toLowerCase())) {
              assignedCardId = card.id.toLowerCase()
              existingCardIdSet.add(assignedCardId)
              preservedCardIdCount += 1
            } else {
              assignedCardId = crypto.randomUUID()
              existingCardIdSet.add(assignedCardId)
              if (card.id !== null) {
                regeneratedCardIdCount += 1
              }
            }

            return {
              id: assignedCardId,
              deckId: createdDeck.id,
              front: card.front,
              back: card.back,
              hint: card.hint,
              frontImageUrl: card.frontImageUrl,
              backImageUrl: card.backImageUrl,
              position: cPos,
            }
          })

          for (const cChunk of chunkArray(cardRows, INSERT_CHUNK_SIZE)) {
            await tx.orm.public.Flashcard.createAndCount(cChunk)
          }
          flashcardCount += cardRows.length
        }
      }

      for (let i = 0; i < node.children.length; i += 1) {
        const child = node.children[i]!
        await insertNodeRecursive(child, createdFolder.id, null, child.position ?? i)
      }

      return createdFolder.id
    }

    const rootFolderId = await insertNodeRecursive(
      branchRoot,
      targetParentFolderId,
      finalRootName,
      maxSiblingPosition + 1,
    )

    return {
      kind: 'folder_branch',
      rootFolderId,
      rootFolderName: finalRootName,
      parentFolderId: targetParentFolderId,
      parentFolderName,
      renamedFrom,
      folderCount,
      quizSetCount,
      questionCount,
      optionCount,
      flashcardDeckCount,
      flashcardCount,
      createdTagCount: createdTagIds.size,
      reusedTagCount: reusedTagIds.size,
      preservedQuestionIdCount,
      regeneratedQuestionIdCount,
      preservedCardIdCount,
      regeneratedCardIdCount,
      warningCount: validation.warnings.length,
    }
  })
}

function resolveBackupMistakeRows(backup: FullBackupExportPayload): FullBackupMistakeRecordRow[] {
  if (backup.schemaVersion >= 2 || backup.data.mistakeRecords.length > 0) {
    return backup.data.mistakeRecords
  }

  // Backward compatibility for v1 backups: replay AttemptAnswer history to rebuild MistakeRecords
  const allowedQuestionIds = new Set(backup.data.questions.map((q) => q.id.toLowerCase()))
  const replayed = replayAttemptAnswersForMistakes(backup.data.attemptAnswers, allowedQuestionIds)

  const rows: FullBackupMistakeRecordRow[] = []
  for (const record of replayed.values()) {
    rows.push({
      id: crypto.randomUUID(),
      questionId: record.questionId,
      status: record.status,
      wrongCount: record.wrongCount,
      firstWrongAt: record.firstWrongAt.toISOString(),
      lastWrongAt: record.lastWrongAt.toISOString(),
      resolvedAt: record.resolvedAt ? record.resolvedAt.toISOString() : null,
      resolvedReason: record.resolvedReason,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    })
  }
  return rows
}

async function restoreBackupEmbeddedAssets(
  backup: FullBackupExportPayload,
  uploadDir?: string,
): Promise<RestoreFullBackupResult['assets']> {
  let restored = 0
  let skippedExisting = 0
  let failed = 0

  if (backup.assets) {
    for (const [filename, entry] of Object.entries(backup.assets)) {
      const existing = await readUploadedImageFile(filename, { uploadDir })
      if (existing) {
        skippedExisting += 1
        continue
      }
      try {
        const buffer = Buffer.from(entry.base64, 'base64')
        await saveUploadedImageBuffer(buffer, {
          uploadDir,
          targetFilename: filename,
          skipIfExists: true,
        })
        restored += 1
      } catch {
        failed += 1
      }
    }
  }

  const referencedManagedFiles = new Set<string>()
  for (const q of backup.data.questions) {
    const qFile = extractManagedUploadFilename(q.imageUrl)
    if (qFile) referencedManagedFiles.add(qFile)
    const expFile = extractManagedUploadFilename(q.explanationImageUrl)
    if (expFile) referencedManagedFiles.add(expFile)
  }
  for (const c of backup.data.flashcards) {
    const frontFile = extractManagedUploadFilename(c.frontImageUrl)
    if (frontFile) referencedManagedFiles.add(frontFile)
    const backFile = extractManagedUploadFilename(c.backImageUrl)
    if (backFile) referencedManagedFiles.add(backFile)
  }

  let missingLocalRefs = 0
  for (const filename of referencedManagedFiles) {
    const stored = await readUploadedImageFile(filename, { uploadDir })
    if (!stored) {
      missingLocalRefs += 1
    }
  }

  return {
    restored,
    skippedExisting,
    missingLocalRefs,
    failed,
  }
}

export interface RestoreFullBackupOptions {
  uploadDir?: string
}

// ============================================================================
// Level 3 Restore: Full Backup (atomic merge / replace)
// ============================================================================

export async function restoreFullBackup(
  dbClient: PrismaDb,
  rawInput: RestoreFullBackupInput,
  options: RestoreFullBackupOptions = {},
): Promise<RestoreFullBackupResult> {
  const parsed = restoreFullBackupRequestSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new RestoreServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu yêu cầu khôi phục không hợp lệ.',
    )
  }

  const { rawJson, mode, confirmReplace } = parsed.data

  if (Buffer.byteLength(rawJson, 'utf8') > MAX_BACKUP_RESTORE_BYTES) {
    throw new RestoreServiceError(
      'PAYLOAD_TOO_LARGE',
      `Tệp sao lưu vượt quá giới hạn tối đa ${(MAX_BACKUP_RESTORE_BYTES / (1024 * 1024)).toFixed(0)} MB.`,
    )
  }

  if (mode === 'replace' && !confirmReplace) {
    throw new RestoreServiceError(
      'CONFIRMATION_REQUIRED',
      'Chế độ "Thay thế toàn bộ" yêu cầu xác nhận hai bước (confirmReplace=true) trước khi thực thi.',
    )
  }

  const validation = validateFullBackupJson(rawJson)
  if (!validation.valid || !validation.data) {
    const hasUnsupportedVersion = validation.errors.some(
      (issue) => issue.code === 'UNSUPPORTED_SCHEMA_VERSION',
    )
    const hasWrongType = validation.errors.some((issue) => issue.code === 'INVALID_EXPORT_TYPE')
    throw new RestoreServiceError(
      hasUnsupportedVersion
        ? 'UNSUPPORTED_SCHEMA_VERSION'
        : hasWrongType
          ? 'INVALID_PACKAGE_TYPE'
          : 'INVALID_BACKUP_JSON',
      validation.errors[0]?.message ?? 'Tệp sao lưu không hợp lệ, không thể khôi phục.',
      validation.errors,
    )
  }

  const backup = validation.data
  const { data } = backup
  const folderLayers = groupFoldersByDepth(data.folders)
  const sourceMistakeRows = resolveBackupMistakeRows(backup)

  if (mode === 'replace') {
    const previousImageUrls: string[] = []

    const txResult = await dbClient.transaction(async (tx) => {
      const [prevQuestions, prevCards] = await Promise.all([
        tx.orm.public.Question.select('imageUrl', 'explanationImageUrl').all(),
        tx.orm.public.Flashcard.select('frontImageUrl', 'backImageUrl').all(),
      ])
      for (const q of prevQuestions) {
        if (q.imageUrl) previousImageUrls.push(q.imageUrl)
        if (q.explanationImageUrl) previousImageUrls.push(q.explanationImageUrl)
      }
      for (const c of prevCards) {
        if (c.frontImageUrl) previousImageUrls.push(c.frontImageUrl)
        if (c.backImageUrl) previousImageUrls.push(c.backImageUrl)
      }

      // 1. Clear all 14 tables in reverse FK order
      await tx.orm.public.QuestionFlashcardProgress.where(all()).deleteAll()
      await tx.orm.public.FlashcardProgress.where(all()).deleteAll()
      await tx.orm.public.Flashcard.where(all()).deleteAll()
      await tx.orm.public.FlashcardDeckTag.where(all()).deleteAll()
      await tx.orm.public.FlashcardDeck.where(all()).deleteAll()
      await tx.orm.public.MistakeRecord.where(all()).deleteAll()
      await tx.orm.public.AttemptAnswer.where(all()).deleteAll()
      await tx.orm.public.QuizAttempt.where(all()).deleteAll()
      await tx.orm.public.QuizSetTag.where(all()).deleteAll()
      await tx.orm.public.Tag.where(all()).deleteAll()
      await tx.orm.public.QuestionOption.where(all()).deleteAll()
      await tx.orm.public.Question.where(all()).deleteAll()
      await tx.orm.public.QuizSet.where(all()).deleteAll()
      await tx.orm.public.Folder.where(all()).updateAll({ parentId: null })
      await tx.orm.public.Folder.where(all()).deleteAll()

      // 2. Re-insert Folders layer by layer (parents before children)
      for (const layer of folderLayers) {
        const rows = layer.map((f) => ({
          id: f.id,
          name: f.name,
          parentId: f.parentId,
          position: f.position,
          createdAt: new Date(f.createdAt),
          updatedAt: new Date(f.updatedAt),
        }))
        for (const chunk of chunkArray(rows, INSERT_CHUNK_SIZE)) {
          await tx.orm.public.Folder.createAndCount(chunk)
        }
      }

      // 3. Re-insert Tags
      for (const chunk of chunkArray(
        data.tags.map((t) => ({
          id: t.id,
          name: t.name,
          normalizedName: t.normalizedName,
          createdAt: new Date(t.createdAt),
          updatedAt: new Date(t.updatedAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.Tag.createAndCount(chunk)
      }

      // 4. Re-insert QuizSets
      for (const chunk of chunkArray(
        data.quizSets.map((s) => ({
          id: s.id,
          folderId: s.folderId,
          title: s.title,
          description: s.description,
          flashcardEnabled: s.flashcardEnabled,
          createdAt: new Date(s.createdAt),
          updatedAt: new Date(s.updatedAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.QuizSet.createAndCount(chunk)
      }

      // 5. Re-insert QuizSetTags
      for (const chunk of chunkArray(
        data.quizSetTags.map((qt) => ({
          quizSetId: qt.quizSetId,
          tagId: qt.tagId,
          createdAt: new Date(qt.createdAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.QuizSetTag.createAndCount(chunk)
      }

      // 6. Re-insert Questions
      for (const chunk of chunkArray(
        data.questions.map((q) => ({
          id: q.id,
          quizSetId: q.quizSetId,
          type: q.type,
          content: q.content,
          hint: q.hint,
          explanation: q.explanation,
          imageUrl: q.imageUrl,
          explanationImageUrl: q.explanationImageUrl,
          caseSensitive: q.type === 'FILL_BLANK' ? q.caseSensitive : false,
          position: q.position,
          createdAt: new Date(q.createdAt),
          updatedAt: new Date(q.updatedAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.Question.createAndCount(chunk)
      }

      // 7. Re-insert QuestionOptions
      for (const chunk of chunkArray(
        data.questionOptions.map((o) => ({
          id: o.id,
          questionId: o.questionId,
          text: o.text,
          isCorrect: o.isCorrect,
          explanation: o.explanation,
          position: o.position,
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.QuestionOption.createAndCount(chunk)
      }

      // 8. Re-insert QuizAttempts
      for (const chunk of chunkArray(
        data.quizAttempts.map((a) => ({
          id: a.id,
          quizSetId: a.quizSetId,
          sourceType: a.sourceType,
          sourceTitle: a.sourceTitle,
          totalQuestions: a.totalQuestions,
          correctWithoutHintCount: a.correctWithoutHintCount,
          correctWithHintCount: a.correctWithHintCount,
          wrongCount: a.wrongCount,
          completedAt: new Date(a.completedAt),
          createdAt: new Date(a.createdAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.QuizAttempt.createAndCount(chunk)
      }

      // 9. Re-insert AttemptAnswers
      for (const chunk of chunkArray(
        data.attemptAnswers.map((a) => ({
          id: a.id,
          attemptId: a.attemptId,
          questionId: a.questionId,
          selectedOptionIds: a.selectedOptionIds,
          submittedText: a.submittedText,
          isCorrect: a.isCorrect,
          usedHint: a.usedHint,
          answeredAt: new Date(a.answeredAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.AttemptAnswer.createAndCount(chunk)
      }

      // 10. Re-insert MistakeRecords (from v2 table or replayed from v1 history)
      for (const chunk of chunkArray(
        sourceMistakeRows.map((m) => ({
          id: m.id,
          questionId: m.questionId,
          status: m.status,
          wrongCount: m.wrongCount,
          firstWrongAt: new Date(m.firstWrongAt),
          lastWrongAt: new Date(m.lastWrongAt),
          resolvedAt: m.resolvedAt ? new Date(m.resolvedAt) : null,
          resolvedReason: m.resolvedReason,
          createdAt: new Date(m.createdAt),
          updatedAt: new Date(m.updatedAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.MistakeRecord.createAndCount(chunk)
      }

      // 11. Re-insert FlashcardDecks, FlashcardDeckTags, Flashcards, FlashcardProgresses (v5+)
      for (const chunk of chunkArray(
        data.flashcardDecks.map((d) => ({
          id: d.id,
          folderId: d.folderId,
          title: d.title,
          description: d.description,
          createdAt: new Date(d.createdAt),
          updatedAt: new Date(d.updatedAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.FlashcardDeck.createAndCount(chunk)
      }

      for (const chunk of chunkArray(
        data.flashcardDeckTags.map((dt) => ({
          deckId: dt.deckId,
          tagId: dt.tagId,
          createdAt: new Date(dt.createdAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.FlashcardDeckTag.createAndCount(chunk)
      }

      for (const chunk of chunkArray(
        data.flashcards.map((c) => ({
          id: c.id,
          deckId: c.deckId,
          front: c.front,
          back: c.back,
          hint: c.hint,
          frontImageUrl: c.frontImageUrl,
          backImageUrl: c.backImageUrl,
          position: c.position,
          createdAt: new Date(c.createdAt),
          updatedAt: new Date(c.updatedAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.Flashcard.createAndCount(chunk)
      }

      for (const chunk of chunkArray(
        data.flashcardProgresses.map((p) => ({
          id: p.id,
          flashcardId: p.flashcardId,
          status: p.status,
          intervalDays: p.intervalDays,
          streak: p.streak,
          reviewCount: p.reviewCount,
          lapseCount: p.lapseCount,
          dueAt: p.dueAt ? new Date(p.dueAt) : null,
          lastReviewedAt: p.lastReviewedAt ? new Date(p.lastReviewedAt) : null,
          createdAt: new Date(p.createdAt),
          updatedAt: new Date(p.updatedAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.FlashcardProgress.createAndCount(chunk)
      }

      // 12. Re-insert QuestionFlashcardProgresses (v6+)
      for (const chunk of chunkArray(
        data.questionFlashcardProgresses.map((p) => ({
          id: p.id,
          questionId: p.questionId,
          status: p.status,
          intervalDays: p.intervalDays,
          streak: p.streak,
          reviewCount: p.reviewCount,
          lapseCount: p.lapseCount,
          dueAt: p.dueAt ? new Date(p.dueAt) : null,
          lastReviewedAt: p.lastReviewedAt ? new Date(p.lastReviewedAt) : null,
          createdAt: new Date(p.createdAt),
          updatedAt: new Date(p.updatedAt),
        })),
        INSERT_CHUNK_SIZE,
      )) {
        await tx.orm.public.QuestionFlashcardProgress.createAndCount(chunk)
      }

      return {
        kind: 'full_backup' as const,
        mode: 'replace' as const,
        schemaVersion: backup.schemaVersion,
        exportedAt: backup.exportedAt,
        restored: {
          folders: data.folders.length,
          tags: data.tags.length,
          quizSets: data.quizSets.length,
          quizSetTags: data.quizSetTags.length,
          questions: data.questions.length,
          questionOptions: data.questionOptions.length,
          quizAttempts: data.quizAttempts.length,
          attemptAnswers: data.attemptAnswers.length,
          mistakeRecords: sourceMistakeRows.length,
          flashcardDecks: data.flashcardDecks.length,
          flashcardDeckTags: data.flashcardDeckTags.length,
          flashcards: data.flashcards.length,
          flashcardProgresses: data.flashcardProgresses.length,
          questionFlashcardProgresses: data.questionFlashcardProgresses.length,
        },
        skipped: {
          folders: 0,
          mergedFolders: 0,
          tags: 0,
          quizSets: 0,
          questions: 0,
          quizAttempts: 0,
          attemptAnswers: 0,
          mistakeRecords: 0,
          flashcardDecks: 0,
          flashcards: 0,
          flashcardProgresses: 0,
          questionFlashcardProgresses: 0,
        },
      }
    })

    const assets = await restoreBackupEmbeddedAssets(backup, options.uploadDir)
    if (previousImageUrls.length > 0) {
      await cleanupUnreferencedUploads(dbClient, previousImageUrls, {
        uploadDir: options.uploadDir,
      })
    }

    return {
      ...txResult,
      assets,
    }
  }

  // mode === 'merge': non-destructive, idempotent merge
  const mergeResult = await dbClient.transaction(async (tx) => {
    const [
      existingFolders,
      existingTags,
      existingQuizSets,
      existingQuizSetTags,
      existingQuestions,
      existingOptions,
      existingAttempts,
      existingAnswers,
      existingMistakeRecords,
      existingFlashcardDecks,
      existingFlashcardDeckTags,
      existingFlashcards,
      existingFlashcardProgresses,
      existingQuestionFlashcardProgresses,
    ] = await Promise.all([
      tx.orm.public.Folder.select('id', 'name', 'parentId', 'position').all(),
      tx.orm.public.Tag.select('id', 'normalizedName').all(),
      tx.orm.public.QuizSet.select('id').all(),
      tx.orm.public.QuizSetTag.select('quizSetId', 'tagId').all(),
      tx.orm.public.Question.select('id').all(),
      tx.orm.public.QuestionOption.select('id').all(),
      tx.orm.public.QuizAttempt.select('id').all(),
      tx.orm.public.AttemptAnswer.select('id').all(),
      tx.orm.public.MistakeRecord.select('id', 'questionId').all(),
      tx.orm.public.FlashcardDeck.select('id').all(),
      tx.orm.public.FlashcardDeckTag.select('deckId', 'tagId').all(),
      tx.orm.public.Flashcard.select('id').all(),
      tx.orm.public.FlashcardProgress.select('id', 'flashcardId').all(),
      tx.orm.public.QuestionFlashcardProgress.select('id', 'questionId').all(),
    ])

    const dbFolderById = new Map(existingFolders.map((f) => [f.id.toLowerCase(), f]))
    // Map: `${parentId ?? '__ROOT__'}` -> Map<normalizedName, folderId>
    const siblingLookup = new Map<string, Map<string, string>>()
    const maxPosByParent = new Map<string, number>()

    const registerFolderInMemory = (
      id: string,
      name: string,
      parentId: string | null,
      position: number,
    ) => {
      const parentKey = parentId ? parentId.toLowerCase() : '__ROOT__'
      let siblings = siblingLookup.get(parentKey)
      if (!siblings) {
        siblings = new Map<string, string>()
        siblingLookup.set(parentKey, siblings)
      }
      siblings.set(normalizeFolderNameForCompare(name), id.toLowerCase())
      const currentMax = maxPosByParent.get(parentKey) ?? -1
      if (position > currentMax) {
        maxPosByParent.set(parentKey, position)
      }
    }

    for (const f of existingFolders) {
      registerFolderInMemory(f.id, f.name, f.parentId, f.position)
    }

    const folderIdMap = new Map<string, string>()
    let restoredFolders = 0
    let skippedFolders = 0
    let mergedFolders = 0

    for (const layer of folderLayers) {
      const toInsertLayer: Array<{
        id: string
        name: string
        parentId: string | null
        position: number
        createdAt: Date
        updatedAt: Date
      }> = []

      for (const f of layer) {
        const existingById = dbFolderById.get(f.id)
        if (existingById) {
          folderIdMap.set(f.id, existingById.id.toLowerCase())
          skippedFolders += 1
          continue
        }

        const mappedParentId = f.parentId ? (folderIdMap.get(f.parentId) ?? null) : null
        const parentKey = mappedParentId ?? '__ROOT__'
        const sameNameId = siblingLookup.get(parentKey)?.get(normalizeFolderNameForCompare(f.name))
        if (sameNameId) {
          folderIdMap.set(f.id, sameNameId)
          mergedFolders += 1
          continue
        }

        const nextPos = (maxPosByParent.get(parentKey) ?? -1) + 1
        toInsertLayer.push({
          id: f.id,
          name: f.name,
          parentId: mappedParentId,
          position: nextPos,
          createdAt: new Date(f.createdAt),
          updatedAt: new Date(f.updatedAt),
        })
        folderIdMap.set(f.id, f.id)
        registerFolderInMemory(f.id, f.name, mappedParentId, nextPos)
        restoredFolders += 1
      }

      for (const chunk of chunkArray(toInsertLayer, INSERT_CHUNK_SIZE)) {
        await tx.orm.public.Folder.createAndCount(chunk)
      }
    }

    // Merge Tags (match by id or normalizedName)
    const dbTagById = new Map(existingTags.map((t) => [t.id.toLowerCase(), t.id.toLowerCase()]))
    const dbTagByNorm = new Map(existingTags.map((t) => [t.normalizedName, t.id.toLowerCase()]))
    const tagIdMap = new Map<string, string>()
    const tagsToInsert: Array<{
      id: string
      name: string
      normalizedName: string
      createdAt: Date
      updatedAt: Date
    }> = []
    let skippedTags = 0

    for (const tag of data.tags) {
      const matchById = dbTagById.get(tag.id)
      if (matchById) {
        tagIdMap.set(tag.id, matchById)
        skippedTags += 1
        continue
      }
      const matchByNorm = dbTagByNorm.get(tag.normalizedName)
      if (matchByNorm) {
        tagIdMap.set(tag.id, matchByNorm)
        skippedTags += 1
        continue
      }
      tagsToInsert.push({
        id: tag.id,
        name: tag.name,
        normalizedName: tag.normalizedName,
        createdAt: new Date(tag.createdAt),
        updatedAt: new Date(tag.updatedAt),
      })
      tagIdMap.set(tag.id, tag.id)
      dbTagById.set(tag.id, tag.id)
      dbTagByNorm.set(tag.normalizedName, tag.id)
    }

    for (const chunk of chunkArray(tagsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.Tag.createAndCount(chunk)
    }

    // Merge QuizSets (skip existing IDs to avoid overwriting newer local edits)
    const existingQuizSetIds = new Set(existingQuizSets.map((s) => s.id.toLowerCase()))
    const existingQuestionIds = new Set(existingQuestions.map((q) => q.id.toLowerCase()))
    const existingOptionIds = new Set(existingOptions.map((o) => o.id.toLowerCase()))
    const existingQuizSetTagPairs = new Set(
      existingQuizSetTags.map((qt) => `${qt.quizSetId.toLowerCase()}:${qt.tagId.toLowerCase()}`),
    )

    const insertedQuizSetIds = new Set<string>()
    const quizSetsToInsert: Array<{
      id: string
      folderId: string
      title: string
      description: string | null
      flashcardEnabled: boolean
      createdAt: Date
      updatedAt: Date
    }> = []
    let skippedQuizSets = 0

    for (const set of data.quizSets) {
      if (existingQuizSetIds.has(set.id)) {
        skippedQuizSets += 1
        continue
      }
      const mappedFolderId = folderIdMap.get(set.folderId)
      if (!mappedFolderId) {
        continue
      }
      quizSetsToInsert.push({
        id: set.id,
        folderId: mappedFolderId,
        title: set.title,
        description: set.description,
        flashcardEnabled: set.flashcardEnabled,
        createdAt: new Date(set.createdAt),
        updatedAt: new Date(set.updatedAt),
      })
      insertedQuizSetIds.add(set.id)
      existingQuizSetIds.add(set.id)
    }

    for (const chunk of chunkArray(quizSetsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.QuizSet.createAndCount(chunk)
    }

    // Merge QuizSetTags only for newly inserted QuizSets
    const quizSetTagsToInsert: Array<{
      quizSetId: string
      tagId: string
      createdAt: Date
    }> = []

    for (const link of data.quizSetTags) {
      if (!insertedQuizSetIds.has(link.quizSetId)) {
        continue
      }
      const mappedTagId = tagIdMap.get(link.tagId)
      if (!mappedTagId) {
        continue
      }
      const pairKey = `${link.quizSetId}:${mappedTagId}`
      if (existingQuizSetTagPairs.has(pairKey)) {
        continue
      }
      existingQuizSetTagPairs.add(pairKey)
      quizSetTagsToInsert.push({
        quizSetId: link.quizSetId,
        tagId: mappedTagId,
        createdAt: new Date(link.createdAt),
      })
    }

    for (const chunk of chunkArray(quizSetTagsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.QuizSetTag.createAndCount(chunk)
    }

    // Merge Questions & QuestionOptions only for newly inserted QuizSets
    const questionIdMap = new Map<string, string>()
    const questionsToInsert: Array<{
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
      createdAt: Date
      updatedAt: Date
    }> = []
    let skippedQuestions = 0

    for (const q of data.questions) {
      if (!insertedQuizSetIds.has(q.quizSetId)) {
        if (existingQuestionIds.has(q.id)) {
          questionIdMap.set(q.id, q.id)
        }
        skippedQuestions += 1
        continue
      }

      const finalQuestionId = existingQuestionIds.has(q.id) ? crypto.randomUUID() : q.id
      existingQuestionIds.add(finalQuestionId)
      questionIdMap.set(q.id, finalQuestionId)

      questionsToInsert.push({
        id: finalQuestionId,
        quizSetId: q.quizSetId,
        type: q.type,
        content: q.content,
        hint: q.hint,
        explanation: q.explanation,
        imageUrl: q.imageUrl,
        explanationImageUrl: q.explanationImageUrl,
        caseSensitive: q.type === 'FILL_BLANK' ? q.caseSensitive : false,
        position: q.position,
        createdAt: new Date(q.createdAt),
        updatedAt: new Date(q.updatedAt),
      })
    }

    for (const chunk of chunkArray(questionsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.Question.createAndCount(chunk)
    }

    const insertedQuestionSourceIds = new Set(
      data.questions.filter((q) => insertedQuizSetIds.has(q.quizSetId)).map((q) => q.id),
    )

    const optionIdMap = new Map<string, string>()
    const optionsToInsert: Array<{
      id: string
      questionId: string
      text: string
      isCorrect: boolean
      explanation: string | null
      position: number
    }> = []

    for (const opt of data.questionOptions) {
      if (!insertedQuestionSourceIds.has(opt.questionId)) {
        continue
      }
      const mappedQuestionId = questionIdMap.get(opt.questionId)
      if (!mappedQuestionId) {
        continue
      }
      const finalOptionId = existingOptionIds.has(opt.id) ? crypto.randomUUID() : opt.id
      existingOptionIds.add(finalOptionId)
      optionIdMap.set(opt.id, finalOptionId)

      optionsToInsert.push({
        id: finalOptionId,
        questionId: mappedQuestionId,
        text: opt.text,
        isCorrect: opt.isCorrect,
        explanation: opt.explanation,
        position: opt.position,
      })
    }

    for (const chunk of chunkArray(optionsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.QuestionOption.createAndCount(chunk)
    }

    // Merge QuizAttempts & AttemptAnswers (idempotent by attempt.id)
    const existingAttemptIds = new Set(existingAttempts.map((a) => a.id.toLowerCase()))
    const existingAnswerIds = new Set(existingAnswers.map((a) => a.id.toLowerCase()))
    const insertedAttemptIds = new Set<string>()
    const attemptsToInsert: Array<{
      id: string
      quizSetId: string | null
      sourceType: 'QUIZ_SET' | 'CUSTOM_PRACTICE' | 'MISTAKE_REVIEW'
      sourceTitle: string
      totalQuestions: number
      correctWithoutHintCount: number
      correctWithHintCount: number
      wrongCount: number
      completedAt: Date
      createdAt: Date
    }> = []
    let skippedQuizAttempts = 0

    for (const attempt of data.quizAttempts) {
      if (existingAttemptIds.has(attempt.id)) {
        skippedQuizAttempts += 1
        continue
      }
      const resolvedQuizSetId =
        attempt.quizSetId !== null && existingQuizSetIds.has(attempt.quizSetId)
          ? attempt.quizSetId
          : null

      attemptsToInsert.push({
        id: attempt.id,
        quizSetId: resolvedQuizSetId,
        sourceType: attempt.sourceType,
        sourceTitle: attempt.sourceTitle,
        totalQuestions: attempt.totalQuestions,
        correctWithoutHintCount: attempt.correctWithoutHintCount,
        correctWithHintCount: attempt.correctWithHintCount,
        wrongCount: attempt.wrongCount,
        completedAt: new Date(attempt.completedAt),
        createdAt: new Date(attempt.createdAt),
      })
      insertedAttemptIds.add(attempt.id)
      existingAttemptIds.add(attempt.id)
    }

    for (const chunk of chunkArray(attemptsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.QuizAttempt.createAndCount(chunk)
    }

    const answersToInsert: Array<{
      id: string
      attemptId: string
      questionId: string | null
      selectedOptionIds: string[]
      submittedText: string | null
      isCorrect: boolean
      usedHint: boolean
      answeredAt: Date
    }> = []
    let skippedAttemptAnswers = 0

    for (const ans of data.attemptAnswers) {
      if (!insertedAttemptIds.has(ans.attemptId)) {
        skippedAttemptAnswers += 1
        continue
      }
      const finalAnswerId = existingAnswerIds.has(ans.id) ? crypto.randomUUID() : ans.id
      existingAnswerIds.add(finalAnswerId)

      let resolvedQuestionId: string | null = null
      if (ans.questionId !== null) {
        const mapped = questionIdMap.get(ans.questionId)
        if (mapped && existingQuestionIds.has(mapped)) {
          resolvedQuestionId = mapped
        } else if (existingQuestionIds.has(ans.questionId)) {
          resolvedQuestionId = ans.questionId
        }
      }

      const resolvedSelectedOptionIds = ans.selectedOptionIds.map(
        (optId) => optionIdMap.get(optId) ?? optId,
      )

      answersToInsert.push({
        id: finalAnswerId,
        attemptId: ans.attemptId,
        questionId: resolvedQuestionId,
        selectedOptionIds: resolvedSelectedOptionIds,
        submittedText: ans.submittedText,
        isCorrect: ans.isCorrect,
        usedHint: ans.usedHint,
        answeredAt: new Date(ans.answeredAt),
      })
    }

    for (const chunk of chunkArray(answersToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.AttemptAnswer.createAndCount(chunk)
    }

    // Merge MistakeRecords: keep existing local MistakeRecords intact by questionId
    const existingMistakeIds = new Set(existingMistakeRecords.map((m) => m.id.toLowerCase()))
    const existingMistakeQuestionIds = new Set(
      existingMistakeRecords.map((m) => m.questionId.toLowerCase()),
    )

    const mistakeRecordsToInsert: Array<{
      id: string
      questionId: string
      status: 'ACTIVE' | 'RESOLVED'
      wrongCount: number
      firstWrongAt: Date
      lastWrongAt: Date
      resolvedAt: Date | null
      resolvedReason: 'AUTO_CORRECT' | 'MANUAL' | null
      createdAt: Date
      updatedAt: Date
    }> = []
    let skippedMistakeRecords = 0

    for (const record of sourceMistakeRows) {
      let resolvedQuestionId: string | null = null
      const mapped = questionIdMap.get(record.questionId)
      if (mapped && existingQuestionIds.has(mapped)) {
        resolvedQuestionId = mapped
      } else if (existingQuestionIds.has(record.questionId)) {
        resolvedQuestionId = record.questionId
      }

      if (!resolvedQuestionId || existingMistakeQuestionIds.has(resolvedQuestionId.toLowerCase())) {
        skippedMistakeRecords += 1
        continue
      }

      const finalId = existingMistakeIds.has(record.id.toLowerCase())
        ? crypto.randomUUID()
        : record.id
      existingMistakeIds.add(finalId.toLowerCase())
      existingMistakeQuestionIds.add(resolvedQuestionId.toLowerCase())

      mistakeRecordsToInsert.push({
        id: finalId,
        questionId: resolvedQuestionId,
        status: record.status,
        wrongCount: record.wrongCount,
        firstWrongAt: new Date(record.firstWrongAt),
        lastWrongAt: new Date(record.lastWrongAt),
        resolvedAt: record.resolvedAt ? new Date(record.resolvedAt) : null,
        resolvedReason: record.resolvedReason,
        createdAt: new Date(record.createdAt),
        updatedAt: new Date(record.updatedAt),
      })
    }

    for (const chunk of chunkArray(mistakeRecordsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.MistakeRecord.createAndCount(chunk)
    }

    // Merge FlashcardDecks, FlashcardDeckTags, Flashcards, FlashcardProgresses (v5+)
    const existingDeckIds = new Set(existingFlashcardDecks.map((d) => d.id.toLowerCase()))
    const existingDeckTagPairs = new Set(
      existingFlashcardDeckTags.map((dt) => `${dt.deckId.toLowerCase()}:${dt.tagId.toLowerCase()}`),
    )
    const existingFlashcardIds = new Set(existingFlashcards.map((c) => c.id.toLowerCase()))
    const existingProgressIds = new Set(existingFlashcardProgresses.map((p) => p.id.toLowerCase()))
    const existingProgressCardIds = new Set(
      existingFlashcardProgresses.map((p) => p.flashcardId.toLowerCase()),
    )

    const insertedDeckIds = new Set<string>()
    const decksToInsert: Array<{
      id: string
      folderId: string
      title: string
      description: string | null
      createdAt: Date
      updatedAt: Date
    }> = []
    let skippedFlashcardDecks = 0

    for (const deck of data.flashcardDecks) {
      if (existingDeckIds.has(deck.id)) {
        skippedFlashcardDecks += 1
        continue
      }
      const mappedFolderId = folderIdMap.get(deck.folderId)
      if (!mappedFolderId) continue
      decksToInsert.push({
        id: deck.id,
        folderId: mappedFolderId,
        title: deck.title,
        description: deck.description,
        createdAt: new Date(deck.createdAt),
        updatedAt: new Date(deck.updatedAt),
      })
      insertedDeckIds.add(deck.id)
      existingDeckIds.add(deck.id)
    }

    for (const chunk of chunkArray(decksToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.FlashcardDeck.createAndCount(chunk)
    }

    const deckTagsToInsert: Array<{ deckId: string; tagId: string; createdAt: Date }> = []
    for (const link of data.flashcardDeckTags) {
      if (!insertedDeckIds.has(link.deckId)) continue
      const mappedTagId = tagIdMap.get(link.tagId)
      if (!mappedTagId) continue
      const pairKey = `${link.deckId}:${mappedTagId}`
      if (existingDeckTagPairs.has(pairKey)) continue
      existingDeckTagPairs.add(pairKey)
      deckTagsToInsert.push({
        deckId: link.deckId,
        tagId: mappedTagId,
        createdAt: new Date(link.createdAt),
      })
    }

    for (const chunk of chunkArray(deckTagsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.FlashcardDeckTag.createAndCount(chunk)
    }

    const flashcardIdMap = new Map<string, string>()
    const cardsToInsert: Array<{
      id: string
      deckId: string
      front: string
      back: string
      hint: string | null
      frontImageUrl: string | null
      backImageUrl: string | null
      position: number
      createdAt: Date
      updatedAt: Date
    }> = []
    let skippedFlashcards = 0

    for (const card of data.flashcards) {
      if (!insertedDeckIds.has(card.deckId)) {
        if (existingFlashcardIds.has(card.id)) {
          flashcardIdMap.set(card.id, card.id)
        }
        skippedFlashcards += 1
        continue
      }
      const finalCardId = existingFlashcardIds.has(card.id) ? crypto.randomUUID() : card.id
      existingFlashcardIds.add(finalCardId)
      flashcardIdMap.set(card.id, finalCardId)

      cardsToInsert.push({
        id: finalCardId,
        deckId: card.deckId,
        front: card.front,
        back: card.back,
        hint: card.hint,
        frontImageUrl: card.frontImageUrl,
        backImageUrl: card.backImageUrl,
        position: card.position,
        createdAt: new Date(card.createdAt),
        updatedAt: new Date(card.updatedAt),
      })
    }

    for (const chunk of chunkArray(cardsToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.Flashcard.createAndCount(chunk)
    }

    const progressesToInsert: Array<{
      id: string
      flashcardId: string
      status: 'NEW' | 'LEARNING' | 'MASTERED'
      intervalDays: number
      streak: number
      reviewCount: number
      lapseCount: number
      dueAt: Date | null
      lastReviewedAt: Date | null
      createdAt: Date
      updatedAt: Date
    }> = []
    let skippedFlashcardProgresses = 0

    for (const prog of data.flashcardProgresses) {
      let resolvedCardId: string | null = null
      const mapped = flashcardIdMap.get(prog.flashcardId)
      if (mapped && existingFlashcardIds.has(mapped)) {
        resolvedCardId = mapped
      } else if (existingFlashcardIds.has(prog.flashcardId)) {
        resolvedCardId = prog.flashcardId
      }

      if (!resolvedCardId || existingProgressCardIds.has(resolvedCardId.toLowerCase())) {
        skippedFlashcardProgresses += 1
        continue
      }

      const finalId = existingProgressIds.has(prog.id.toLowerCase()) ? crypto.randomUUID() : prog.id
      existingProgressIds.add(finalId.toLowerCase())
      existingProgressCardIds.add(resolvedCardId.toLowerCase())

      progressesToInsert.push({
        id: finalId,
        flashcardId: resolvedCardId,
        status: prog.status,
        intervalDays: prog.intervalDays,
        streak: prog.streak,
        reviewCount: prog.reviewCount,
        lapseCount: prog.lapseCount,
        dueAt: prog.dueAt ? new Date(prog.dueAt) : null,
        lastReviewedAt: prog.lastReviewedAt ? new Date(prog.lastReviewedAt) : null,
        createdAt: new Date(prog.createdAt),
        updatedAt: new Date(prog.updatedAt),
      })
    }

    for (const chunk of chunkArray(progressesToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.FlashcardProgress.createAndCount(chunk)
    }

    // Merge QuestionFlashcardProgresses (v6+): keep existing local SRS progress by questionId
    const existingQProgIds = new Set(
      existingQuestionFlashcardProgresses.map((p) => p.id.toLowerCase()),
    )
    const existingQProgQuestionIds = new Set(
      existingQuestionFlashcardProgresses.map((p) => p.questionId.toLowerCase()),
    )
    const qProgressesToInsert: Array<{
      id: string
      questionId: string
      status: 'NEW' | 'LEARNING' | 'MASTERED'
      intervalDays: number
      streak: number
      reviewCount: number
      lapseCount: number
      dueAt: Date | null
      lastReviewedAt: Date | null
      createdAt: Date
      updatedAt: Date
    }> = []
    let skippedQuestionFlashcardProgresses = 0

    for (const prog of data.questionFlashcardProgresses) {
      let resolvedQuestionId: string | null = null
      const mapped = questionIdMap.get(prog.questionId)
      if (mapped && existingQuestionIds.has(mapped)) {
        resolvedQuestionId = mapped
      } else if (existingQuestionIds.has(prog.questionId)) {
        resolvedQuestionId = prog.questionId
      }

      if (!resolvedQuestionId || existingQProgQuestionIds.has(resolvedQuestionId.toLowerCase())) {
        skippedQuestionFlashcardProgresses += 1
        continue
      }

      const finalId = existingQProgIds.has(prog.id.toLowerCase()) ? crypto.randomUUID() : prog.id
      existingQProgIds.add(finalId.toLowerCase())
      existingQProgQuestionIds.add(resolvedQuestionId.toLowerCase())

      qProgressesToInsert.push({
        id: finalId,
        questionId: resolvedQuestionId,
        status: prog.status,
        intervalDays: prog.intervalDays,
        streak: prog.streak,
        reviewCount: prog.reviewCount,
        lapseCount: prog.lapseCount,
        dueAt: prog.dueAt ? new Date(prog.dueAt) : null,
        lastReviewedAt: prog.lastReviewedAt ? new Date(prog.lastReviewedAt) : null,
        createdAt: new Date(prog.createdAt),
        updatedAt: new Date(prog.updatedAt),
      })
    }

    for (const chunk of chunkArray(qProgressesToInsert, INSERT_CHUNK_SIZE)) {
      await tx.orm.public.QuestionFlashcardProgress.createAndCount(chunk)
    }

    return {
      kind: 'full_backup' as const,
      mode: 'merge' as const,
      schemaVersion: backup.schemaVersion,
      exportedAt: backup.exportedAt,
      restored: {
        folders: restoredFolders,
        tags: tagsToInsert.length,
        quizSets: quizSetsToInsert.length,
        quizSetTags: quizSetTagsToInsert.length,
        questions: questionsToInsert.length,
        questionOptions: optionsToInsert.length,
        quizAttempts: attemptsToInsert.length,
        attemptAnswers: answersToInsert.length,
        mistakeRecords: mistakeRecordsToInsert.length,
        flashcardDecks: decksToInsert.length,
        flashcardDeckTags: deckTagsToInsert.length,
        flashcards: cardsToInsert.length,
        flashcardProgresses: progressesToInsert.length,
        questionFlashcardProgresses: qProgressesToInsert.length,
      },
      skipped: {
        folders: skippedFolders,
        mergedFolders,
        tags: skippedTags,
        quizSets: skippedQuizSets,
        questions: skippedQuestions,
        quizAttempts: skippedQuizAttempts,
        attemptAnswers: skippedAttemptAnswers,
        mistakeRecords: skippedMistakeRecords,
        flashcardDecks: skippedFlashcardDecks,
        flashcards: skippedFlashcards,
        flashcardProgresses: skippedFlashcardProgresses,
        questionFlashcardProgresses: skippedQuestionFlashcardProgresses,
      },
    }
  })

  const assets = await restoreBackupEmbeddedAssets(backup, options.uploadDir)
  return {
    ...mergeResult,
    assets,
  }
}
