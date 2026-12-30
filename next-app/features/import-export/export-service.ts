import { compareFolderRows, getSubtreeFolderIds } from '@/features/folders/tree'
import {
  EXPORT_SCHEMA_VERSION,
  buildExportFilename,
  isValidExportUuid,
  type ExportBranchFlashcardDeckPayload,
  type ExportBranchQuizSetPayload,
  type ExportFilenamePair,
  type ExportFlashcardPayload,
  type ExportFolderNodePayload,
  type ExportQuestionPayload,
  type FolderBranchExportPayload,
  type FullBackupAssets,
  type FullBackupExportPayload,
  type QuizSetExportPayload,
} from '@/lib/export-json-schema'
import { getLocalUploadStorageStats } from '@/lib/image-cleanup'
import { readUploadedImageFile } from '@/lib/image-storage'
import {
  MAX_EMBEDDED_BACKUP_ASSETS_BYTES,
  extractManagedUploadFilename,
  type LocalUploadStorageStats,
} from '@/lib/image-upload-config'
import type { PrismaDb } from '@/lib/prisma'
import type { SupportedQuestionType } from '@/lib/question-types'
import { compareTags } from '@/lib/tag-utils'
import type { BackupOverviewStats, ExportErrorCode } from './export-schemas'

export class ExportServiceError extends Error {
  readonly code: ExportErrorCode

  constructor(code: ExportErrorCode, message: string) {
    super(message)
    this.name = 'ExportServiceError'
    this.code = code
  }
}

export interface ExportResult<TPayload> {
  filenames: ExportFilenamePair
  payload: TPayload
}

const IN_QUERY_CHUNK_SIZE = 500

function chunkIds(ids: readonly string[], size: number): string[][] {
  if (ids.length === 0) return []
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size))
  }
  return chunks
}

function compareTextThenId(aText: string, aId: string, bText: string, bId: string): number {
  const order = aText.localeCompare(bText, 'vi', { sensitivity: 'base' })
  if (order !== 0) return order
  return aId.localeCompare(bId)
}

function toExportQuestionPayload(question: {
  id: string
  type: SupportedQuestionType
  content: string
  hint: string | null
  explanation: string | null
  imageUrl: string | null
  explanationImageUrl: string | null
  caseSensitive: boolean
  options: ReadonlyArray<{
    text: string
    isCorrect: boolean
    explanation: string | null
  }>
}): ExportQuestionPayload {
  if (question.type === 'FILL_BLANK') {
    return {
      id: question.id,
      type: 'FILL_BLANK',
      question: question.content,
      hint: question.hint,
      explanation: question.explanation,
      imageUrl: question.imageUrl,
      explanationImageUrl: question.explanationImageUrl,
      acceptedAnswers: question.options.filter((opt) => opt.isCorrect).map((opt) => opt.text),
      caseSensitive: question.caseSensitive,
    }
  }

  return {
    id: question.id,
    type: question.type,
    question: question.content,
    hint: question.hint,
    explanation: question.explanation,
    imageUrl: question.imageUrl,
    explanationImageUrl: question.explanationImageUrl,
    options: question.options.map((option) => ({
      text: option.text,
      isCorrect: option.isCorrect,
      explanation: option.explanation,
    })),
  }
}

/**
 * Level 1 Export: Single clean QuizSet (no learning history / attempts).
 * Output is directly compatible with M3 Import (`validateQuizImportJson`).
 */
export async function exportQuizSet(
  dbClient: PrismaDb,
  quizSetId: string,
): Promise<ExportResult<QuizSetExportPayload>> {
  if (!isValidExportUuid(quizSetId)) {
    throw new ExportServiceError('VALIDATION_ERROR', 'Mã định danh bộ đề không đúng chuẩn UUID.')
  }

  const quizSet = await dbClient.orm.public.QuizSet.select('id', 'title', 'description')
    .include('quizSetTags', (qt) =>
      qt.select('tagId').include('tag', (t) => t.select('id', 'name')),
    )
    .include('questions', (q) =>
      q
        .select(
          'id',
          'type',
          'content',
          'hint',
          'explanation',
          'imageUrl',
          'explanationImageUrl',
          'caseSensitive',
          'position',
        )
        .include('options', (o) =>
          o
            .select('id', 'text', 'isCorrect', 'explanation', 'position')
            .orderBy([(opt) => opt.position.asc(), (opt) => opt.id.asc()]),
        )
        .orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
    )
    .first({ id: quizSetId })

  if (!quizSet) {
    throw new ExportServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại hoặc đã bị xóa.')
  }

  if (quizSet.questions.length === 0) {
    throw new ExportServiceError(
      'QUIZ_SET_EMPTY',
      'Bộ đề chưa có câu hỏi nào nên chưa thể xuất bộ đề lẻ. Hãy thêm ít nhất 1 câu hỏi, hoặc dùng Xuất nhánh thư mục / Sao lưu toàn bộ.',
    )
  }

  const tags = quizSet.quizSetTags
    .map((link) => link.tag)
    .filter((tag): tag is { id: string; name: string } => Boolean(tag))
    .sort(compareTags)
    .map((tag) => tag.name)

  const questions: ExportQuestionPayload[] = quizSet.questions.map((question) =>
    toExportQuestionPayload(question),
  )

  const exportedAt = new Date()
  const payload: QuizSetExportPayload = {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportType: 'quiz_set',
    exportedAt: exportedAt.toISOString(),
    title: quizSet.title,
    description: quizSet.description,
    tags,
    questions,
  }

  return {
    filenames: buildExportFilename('quiz-set', quizSet.title, exportedAt),
    payload,
  }
}

/**
 * Level 2 Export: Recursive Folder Branch (preserves subfolders, quiz sets,
 * questions, and attached tag names; excludes learning history).
 */
export async function exportFolderBranch(
  dbClient: PrismaDb,
  folderId: string,
): Promise<ExportResult<FolderBranchExportPayload>> {
  if (!isValidExportUuid(folderId)) {
    throw new ExportServiceError('VALIDATION_ERROR', 'Mã định danh thư mục không đúng chuẩn UUID.')
  }

  return dbClient.transaction(async (tx) => {
    const allFolders = await tx.orm.public.Folder.select('id', 'name', 'parentId', 'position')
      .orderBy([(f) => f.position.asc(), (f) => f.name.asc(), (f) => f.id.asc()])
      .all()

    const subtreeIds = getSubtreeFolderIds(allFolders, folderId)
    if (subtreeIds.length === 0) {
      throw new ExportServiceError('FOLDER_NOT_FOUND', 'Thư mục không tồn tại hoặc đã bị xóa.')
    }

    const subtreeIdSet = new Set(subtreeIds)
    const subtreeFolders = allFolders.filter((folder) => subtreeIdSet.has(folder.id))
    const folderById = new Map(subtreeFolders.map((folder) => [folder.id, folder]))
    const rootFolderRow = folderById.get(folderId)
    if (!rootFolderRow) {
      throw new ExportServiceError('FOLDER_NOT_FOUND', 'Thư mục không tồn tại hoặc đã bị xóa.')
    }

    const quizSets: Array<{
      id: string
      folderId: string
      title: string
      description: string | null
      flashcardEnabled: boolean
    }> = []
    const flashcardDecks: Array<{
      id: string
      folderId: string
      title: string
      description: string | null
    }> = []
    for (const folderChunk of chunkIds(subtreeIds, IN_QUERY_CHUNK_SIZE)) {
      const [quizRows, deckRows] = await Promise.all([
        tx.orm.public.QuizSet.where((s) => s.folderId.in(folderChunk))
          .select('id', 'folderId', 'title', 'description', 'flashcardEnabled')
          .orderBy([(s) => s.title.asc(), (s) => s.id.asc()])
          .all(),
        tx.orm.public.FlashcardDeck.where((d) => d.folderId.in(folderChunk))
          .select('id', 'folderId', 'title', 'description')
          .orderBy([(d) => d.title.asc(), (d) => d.id.asc()])
          .all(),
      ])
      quizSets.push(...quizRows)
      flashcardDecks.push(...deckRows)
    }

    const deckIds = flashcardDecks.map((d) => d.id)
    const deckTagLinks: Array<{
      deckId: string
      tagId: string
      tag: { id: string; name: string } | null
    }> = []
    const deckCards: Array<{
      id: string
      deckId: string
      front: string
      back: string
      hint: string | null
      frontImageUrl: string | null
      backImageUrl: string | null
      position: number
    }> = []

    for (const deckChunk of chunkIds(deckIds, IN_QUERY_CHUNK_SIZE)) {
      const [dtRows, cRows] = await Promise.all([
        tx.orm.public.FlashcardDeckTag.where((dt) => dt.deckId.in(deckChunk))
          .select('deckId', 'tagId')
          .include('tag', (t) => t.select('id', 'name'))
          .all(),
        tx.orm.public.Flashcard.where((c) => c.deckId.in(deckChunk))
          .select(
            'id',
            'deckId',
            'front',
            'back',
            'hint',
            'frontImageUrl',
            'backImageUrl',
            'position',
          )
          .orderBy([(c) => c.position.asc(), (c) => c.id.asc()])
          .all(),
      ])
      deckTagLinks.push(...dtRows)
      deckCards.push(...cRows)
    }
    deckCards.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))

    const cardsByDeckId = new Map<string, ExportFlashcardPayload[]>()
    for (const card of deckCards) {
      const payloadCard: ExportFlashcardPayload = {
        id: card.id,
        front: card.front,
        back: card.back,
        hint: card.hint,
        frontImageUrl: card.frontImageUrl,
        backImageUrl: card.backImageUrl,
      }
      const list = cardsByDeckId.get(card.deckId)
      if (list) list.push(payloadCard)
      else cardsByDeckId.set(card.deckId, [payloadCard])
    }

    const tagsByDeckId = new Map<string, Array<{ id: string; name: string }>>()
    for (const link of deckTagLinks) {
      if (!link.tag) continue
      const list = tagsByDeckId.get(link.deckId)
      if (list) list.push(link.tag)
      else tagsByDeckId.set(link.deckId, [link.tag])
    }

    const flashcardDecksByFolderId = new Map<string, ExportBranchFlashcardDeckPayload[]>()
    const sortedDecks = [...flashcardDecks].sort((a, b) =>
      compareTextThenId(a.title, a.id, b.title, b.id),
    )
    for (const deck of sortedDecks) {
      const deckTags = (tagsByDeckId.get(deck.id) ?? []).sort(compareTags).map((tag) => tag.name)
      const exportDeck: ExportBranchFlashcardDeckPayload = {
        title: deck.title,
        description: deck.description,
        tags: deckTags,
        cards: cardsByDeckId.get(deck.id) ?? [],
      }
      const list = flashcardDecksByFolderId.get(deck.folderId)
      if (list) list.push(exportDeck)
      else flashcardDecksByFolderId.set(deck.folderId, [exportDeck])
    }

    const quizSetIds = quizSets.map((set) => set.id)

    const quizSetTagLinks: Array<{
      quizSetId: string
      tagId: string
      tag: { id: string; name: string } | null
    }> = []
    const questions: Array<{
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

    for (const setChunk of chunkIds(quizSetIds, IN_QUERY_CHUNK_SIZE)) {
      const [tagChunkRows, qChunkRows] = await Promise.all([
        tx.orm.public.QuizSetTag.where((qt) => qt.quizSetId.in(setChunk))
          .select('quizSetId', 'tagId')
          .include('tag', (t) => t.select('id', 'name'))
          .all(),
        tx.orm.public.Question.where((q) => q.quizSetId.in(setChunk))
          .select(
            'id',
            'quizSetId',
            'type',
            'content',
            'hint',
            'explanation',
            'imageUrl',
            'explanationImageUrl',
            'caseSensitive',
            'position',
          )
          .orderBy([(q) => q.position.asc(), (q) => q.id.asc()])
          .all(),
      ])
      quizSetTagLinks.push(...tagChunkRows)
      questions.push(...qChunkRows)
    }

    questions.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))

    const questionIds = questions.map((q) => q.id)
    const options: Array<{
      id: string
      questionId: string
      text: string
      isCorrect: boolean
      explanation: string | null
      position: number
    }> = []

    for (const qChunk of chunkIds(questionIds, IN_QUERY_CHUNK_SIZE)) {
      const optRows = await tx.orm.public.QuestionOption.where((o) => o.questionId.in(qChunk))
        .select('id', 'questionId', 'text', 'isCorrect', 'explanation', 'position')
        .orderBy([(o) => o.position.asc(), (o) => o.id.asc()])
        .all()
      options.push(...optRows)
    }

    options.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))

    const optionsByQuestionId = new Map<string, typeof options>()
    for (const opt of options) {
      const list = optionsByQuestionId.get(opt.questionId)
      if (list) list.push(opt)
      else optionsByQuestionId.set(opt.questionId, [opt])
    }

    const questionsByQuizSetId = new Map<string, ExportQuestionPayload[]>()
    for (const question of questions) {
      const qOptions = optionsByQuestionId.get(question.id) ?? []
      const payloadQuestion = toExportQuestionPayload({
        ...question,
        options: qOptions,
      })
      const list = questionsByQuizSetId.get(question.quizSetId)
      if (list) list.push(payloadQuestion)
      else questionsByQuizSetId.set(question.quizSetId, [payloadQuestion])
    }

    const tagsByQuizSetId = new Map<string, Array<{ id: string; name: string }>>()
    for (const link of quizSetTagLinks) {
      if (!link.tag) continue
      const list = tagsByQuizSetId.get(link.quizSetId)
      if (list) list.push(link.tag)
      else tagsByQuizSetId.set(link.quizSetId, [link.tag])
    }

    const quizSetsByFolderId = new Map<string, ExportBranchQuizSetPayload[]>()
    const sortedQuizSets = [...quizSets].sort((a, b) =>
      compareTextThenId(a.title, a.id, b.title, b.id),
    )
    for (const set of sortedQuizSets) {
      const setTags = (tagsByQuizSetId.get(set.id) ?? []).sort(compareTags).map((tag) => tag.name)
      const exportSet: ExportBranchQuizSetPayload = {
        title: set.title,
        description: set.description,
        ...(set.flashcardEnabled ? { flashcardEnabled: true } : {}),
        tags: setTags,
        questions: questionsByQuizSetId.get(set.id) ?? [],
      }
      const list = quizSetsByFolderId.get(set.folderId)
      if (list) list.push(exportSet)
      else quizSetsByFolderId.set(set.folderId, [exportSet])
    }

    const childrenByParentId = new Map<string, typeof subtreeFolders>()
    for (const folder of subtreeFolders) {
      if (folder.id === folderId) continue
      if (folder.parentId && subtreeIdSet.has(folder.parentId)) {
        const list = childrenByParentId.get(folder.parentId)
        if (list) list.push(folder)
        else childrenByParentId.set(folder.parentId, [folder])
      }
    }

    const buildBranchNode = (currentId: string, visited: Set<string>): ExportFolderNodePayload => {
      visited.add(currentId)
      const row = folderById.get(currentId)!
      const childRows = [...(childrenByParentId.get(currentId) ?? [])].sort(compareFolderRows)

      return {
        name: row.name,
        position: row.position,
        quizSets: quizSetsByFolderId.get(currentId) ?? [],
        flashcardDecks: flashcardDecksByFolderId.get(currentId) ?? [],
        children: childRows
          .filter((child) => !visited.has(child.id))
          .map((child) => buildBranchNode(child.id, visited)),
      }
    }

    const exportedAt = new Date()
    const payload: FolderBranchExportPayload = {
      schemaVersion: EXPORT_SCHEMA_VERSION,
      exportType: 'folder_branch',
      exportedAt: exportedAt.toISOString(),
      rootFolder: buildBranchNode(folderId, new Set<string>()),
    }

    return {
      filenames: buildExportFilename('folder', rootFolderRow.name, exportedAt),
      payload,
    }
  })
}

export interface ExportFullBackupOptions {
  includeAssets?: boolean
  uploadDir?: string
}

/**
 * Level 3 Export: Full point-in-time consistent backup of all 9 tables
 * (folders, tags, quiz sets, tag links, questions, options, attempts, answers, mistake records)
 * plus optional embedded local image assets (v3).
 */
export async function exportFullBackup(
  dbClient: PrismaDb,
  options: ExportFullBackupOptions = {},
): Promise<ExportResult<FullBackupExportPayload>> {
  const { includeAssets = true, uploadDir } = options

  const data: FullBackupExportPayload['data'] = await dbClient.transaction(async (tx) => {
    const [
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
    ] = await Promise.all([
      tx.orm.public.Folder.select('id', 'name', 'parentId', 'position', 'createdAt', 'updatedAt')
        .orderBy([(f) => f.position.asc(), (f) => f.id.asc()])
        .all(),
      tx.orm.public.Tag.select('id', 'name', 'normalizedName', 'createdAt', 'updatedAt')
        .orderBy([(t) => t.normalizedName.asc(), (t) => t.id.asc()])
        .all(),
      tx.orm.public.QuizSet.select(
        'id',
        'folderId',
        'title',
        'description',
        'flashcardEnabled',
        'createdAt',
        'updatedAt',
      )
        .orderBy([(s) => s.createdAt.asc(), (s) => s.id.asc()])
        .all(),
      tx.orm.public.QuizSetTag.select('quizSetId', 'tagId', 'createdAt')
        .orderBy([(qt) => qt.quizSetId.asc(), (qt) => qt.tagId.asc()])
        .all(),
      tx.orm.public.Question.select(
        'id',
        'quizSetId',
        'type',
        'content',
        'hint',
        'explanation',
        'imageUrl',
        'explanationImageUrl',
        'caseSensitive',
        'position',
        'createdAt',
        'updatedAt',
      )
        .orderBy([(q) => q.quizSetId.asc(), (q) => q.position.asc(), (q) => q.id.asc()])
        .all(),
      tx.orm.public.QuestionOption.select(
        'id',
        'questionId',
        'text',
        'isCorrect',
        'explanation',
        'position',
      )
        .orderBy([(o) => o.questionId.asc(), (o) => o.position.asc(), (o) => o.id.asc()])
        .all(),
      tx.orm.public.QuizAttempt.select(
        'id',
        'quizSetId',
        'sourceType',
        'sourceTitle',
        'totalQuestions',
        'correctWithoutHintCount',
        'correctWithHintCount',
        'wrongCount',
        'completedAt',
        'createdAt',
      )
        .orderBy([(a) => a.completedAt.asc(), (a) => a.id.asc()])
        .all(),
      tx.orm.public.AttemptAnswer.select(
        'id',
        'attemptId',
        'questionId',
        'selectedOptionIds',
        'submittedText',
        'isCorrect',
        'usedHint',
        'answeredAt',
      )
        .orderBy([(a) => a.attemptId.asc(), (a) => a.answeredAt.asc(), (a) => a.id.asc()])
        .all(),
      tx.orm.public.MistakeRecord.select(
        'id',
        'questionId',
        'status',
        'wrongCount',
        'firstWrongAt',
        'lastWrongAt',
        'resolvedAt',
        'resolvedReason',
        'createdAt',
        'updatedAt',
      )
        .orderBy([(m) => m.lastWrongAt.asc(), (m) => m.id.asc()])
        .all(),
      tx.orm.public.FlashcardDeck.select(
        'id',
        'folderId',
        'title',
        'description',
        'createdAt',
        'updatedAt',
      )
        .orderBy([(d) => d.createdAt.asc(), (d) => d.id.asc()])
        .all(),
      tx.orm.public.FlashcardDeckTag.select('deckId', 'tagId', 'createdAt')
        .orderBy([(dt) => dt.deckId.asc(), (dt) => dt.tagId.asc()])
        .all(),
      tx.orm.public.Flashcard.select(
        'id',
        'deckId',
        'front',
        'back',
        'hint',
        'frontImageUrl',
        'backImageUrl',
        'position',
        'createdAt',
        'updatedAt',
      )
        .orderBy([(c) => c.deckId.asc(), (c) => c.position.asc(), (c) => c.id.asc()])
        .all(),
      tx.orm.public.FlashcardProgress.select(
        'id',
        'flashcardId',
        'status',
        'intervalDays',
        'streak',
        'reviewCount',
        'lapseCount',
        'dueAt',
        'lastReviewedAt',
        'createdAt',
        'updatedAt',
      )
        .orderBy([(p) => p.createdAt.asc(), (p) => p.id.asc()])
        .all(),
      tx.orm.public.QuestionFlashcardProgress.select(
        'id',
        'questionId',
        'status',
        'intervalDays',
        'streak',
        'reviewCount',
        'lapseCount',
        'dueAt',
        'lastReviewedAt',
        'createdAt',
        'updatedAt',
      )
        .orderBy([(p) => p.createdAt.asc(), (p) => p.id.asc()])
        .all(),
    ])

    return {
      folders: folders.map((f) => ({
        id: f.id,
        name: f.name,
        parentId: f.parentId,
        position: f.position,
        createdAt: f.createdAt.toISOString(),
        updatedAt: f.updatedAt.toISOString(),
      })),
      tags: tags.map((t) => ({
        id: t.id,
        name: t.name,
        normalizedName: t.normalizedName,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
      quizSets: quizSets.map((s) => ({
        id: s.id,
        folderId: s.folderId,
        title: s.title,
        description: s.description,
        flashcardEnabled: s.flashcardEnabled,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      })),
      quizSetTags: quizSetTags.map((qt) => ({
        quizSetId: qt.quizSetId,
        tagId: qt.tagId,
        createdAt: qt.createdAt.toISOString(),
      })),
      questions: questions.map((q) => ({
        id: q.id,
        quizSetId: q.quizSetId,
        type: q.type,
        content: q.content,
        hint: q.hint,
        explanation: q.explanation,
        imageUrl: q.imageUrl,
        explanationImageUrl: q.explanationImageUrl,
        caseSensitive: q.caseSensitive,
        position: q.position,
        createdAt: q.createdAt.toISOString(),
        updatedAt: q.updatedAt.toISOString(),
      })),
      questionOptions: questionOptions.map((o) => ({
        id: o.id,
        questionId: o.questionId,
        text: o.text,
        isCorrect: o.isCorrect,
        explanation: o.explanation,
        position: o.position,
      })),
      quizAttempts: quizAttempts.map((a) => ({
        id: a.id,
        quizSetId: a.quizSetId,
        sourceType: a.sourceType,
        sourceTitle: a.sourceTitle,
        totalQuestions: a.totalQuestions,
        correctWithoutHintCount: a.correctWithoutHintCount,
        correctWithHintCount: a.correctWithHintCount,
        wrongCount: a.wrongCount,
        completedAt: a.completedAt.toISOString(),
        createdAt: a.createdAt.toISOString(),
      })),
      attemptAnswers: attemptAnswers.map((a) => ({
        id: a.id,
        attemptId: a.attemptId,
        questionId: a.questionId,
        selectedOptionIds: [...a.selectedOptionIds],
        submittedText: a.submittedText,
        isCorrect: a.isCorrect,
        usedHint: a.usedHint,
        answeredAt: a.answeredAt.toISOString(),
      })),
      mistakeRecords: mistakeRecords.map((m) => ({
        id: m.id,
        questionId: m.questionId,
        status: m.status,
        wrongCount: m.wrongCount,
        firstWrongAt: m.firstWrongAt.toISOString(),
        lastWrongAt: m.lastWrongAt.toISOString(),
        resolvedAt: m.resolvedAt ? m.resolvedAt.toISOString() : null,
        resolvedReason: m.resolvedReason,
        createdAt: m.createdAt.toISOString(),
        updatedAt: m.updatedAt.toISOString(),
      })),
      flashcardDecks: flashcardDecks.map((d) => ({
        id: d.id,
        folderId: d.folderId,
        title: d.title,
        description: d.description,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
      })),
      flashcardDeckTags: flashcardDeckTags.map((dt) => ({
        deckId: dt.deckId,
        tagId: dt.tagId,
        createdAt: dt.createdAt.toISOString(),
      })),
      flashcards: flashcards.map((c) => ({
        id: c.id,
        deckId: c.deckId,
        front: c.front,
        back: c.back,
        hint: c.hint,
        frontImageUrl: c.frontImageUrl,
        backImageUrl: c.backImageUrl,
        position: c.position,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      })),
      flashcardProgresses: flashcardProgresses.map((p) => ({
        id: p.id,
        flashcardId: p.flashcardId,
        status: p.status,
        intervalDays: p.intervalDays,
        streak: p.streak,
        reviewCount: p.reviewCount,
        lapseCount: p.lapseCount,
        dueAt: p.dueAt ? p.dueAt.toISOString() : null,
        lastReviewedAt: p.lastReviewedAt ? p.lastReviewedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
      questionFlashcardProgresses: questionFlashcardProgresses.map((p) => ({
        id: p.id,
        questionId: p.questionId,
        status: p.status,
        intervalDays: p.intervalDays,
        streak: p.streak,
        reviewCount: p.reviewCount,
        lapseCount: p.lapseCount,
        dueAt: p.dueAt ? p.dueAt.toISOString() : null,
        lastReviewedAt: p.lastReviewedAt ? p.lastReviewedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
    }
  })

  let embeddedAssets: FullBackupAssets | undefined
  if (includeAssets) {
    const referencedFilenames = new Set<string>()
    for (const q of data.questions) {
      const qFile = extractManagedUploadFilename(q.imageUrl)
      if (qFile) referencedFilenames.add(qFile)
      const expFile = extractManagedUploadFilename(q.explanationImageUrl)
      if (expFile) referencedFilenames.add(expFile)
    }
    for (const c of data.flashcards) {
      const frontFile = extractManagedUploadFilename(c.frontImageUrl)
      if (frontFile) referencedFilenames.add(frontFile)
      const backFile = extractManagedUploadFilename(c.backImageUrl)
      if (backFile) referencedFilenames.add(backFile)
    }

    if (referencedFilenames.size > 0) {
      const assetsMap: FullBackupAssets = {}
      let totalEmbeddedBytes = 0
      let exceededBudget = false

      for (const filename of [...referencedFilenames].sort()) {
        const stored = await readUploadedImageFile(filename, { uploadDir })
        if (!stored) continue
        if (totalEmbeddedBytes + stored.size > MAX_EMBEDDED_BACKUP_ASSETS_BYTES) {
          exceededBudget = true
          break
        }
        totalEmbeddedBytes += stored.size
        assetsMap[stored.filename] = {
          mimeType: stored.mimeType,
          base64: stored.buffer.toString('base64'),
          size: stored.size,
        }
      }

      if (!exceededBudget && Object.keys(assetsMap).length > 0) {
        embeddedAssets = assetsMap
      }
    }
  }

  const exportedAt = new Date()
  const payload: FullBackupExportPayload = {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportType: 'full_backup',
    exportedAt: exportedAt.toISOString(),
    app: 'GeminiQuiz',
    stats: {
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
    },
    data,
    ...(embeddedAssets ? { assets: embeddedAssets } : {}),
  }

  return {
    filenames: buildExportFilename('backup', undefined, exportedAt),
    payload,
  }
}

const EMPTY_LOCAL_IMAGES_STATS: LocalUploadStorageStats = {
  totalFiles: 0,
  totalBytes: 0,
  referencedFiles: 0,
  referencedBytes: 0,
  orphanFiles: 0,
  orphanBytes: 0,
  recentUnreferencedFiles: 0,
  canEmbedInBackup: true,
}

export async function getBackupOverviewStats(
  dbClient: PrismaDb,
  options: { uploadDir?: string } = {},
): Promise<BackupOverviewStats> {
  try {
    const [
      folders,
      tags,
      quizSets,
      questions,
      quizAttempts,
      attemptAnswers,
      mistakeRecords,
      flashcardDecks,
      flashcards,
      flashcardProgresses,
      questionFlashcardProgresses,
      localImages,
    ] = await Promise.all([
      dbClient.orm.public.Folder.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.Tag.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.QuizSet.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.Question.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.QuizAttempt.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.AttemptAnswer.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.MistakeRecord.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.FlashcardDeck.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.Flashcard.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.FlashcardProgress.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.QuestionFlashcardProgress.aggregate((a) => ({ count: a.count() })),
      getLocalUploadStorageStats(dbClient, { uploadDir: options.uploadDir }),
    ])

    return {
      ok: true,
      folders: folders.count,
      tags: tags.count,
      quizSets: quizSets.count,
      questions: questions.count,
      quizAttempts: quizAttempts.count,
      attemptAnswers: attemptAnswers.count,
      mistakeRecords: mistakeRecords.count,
      flashcardDecks: flashcardDecks.count,
      flashcards: flashcards.count,
      flashcardProgresses: flashcardProgresses.count,
      questionFlashcardProgresses: questionFlashcardProgresses.count,
      localImages,
    }
  } catch (error) {
    return {
      ok: false,
      folders: 0,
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
      localImages: EMPTY_LOCAL_IMAGES_STATS,
      error:
        error instanceof Error ? error.message : 'Không thể đọc thống kê dữ liệu từ PostgreSQL.',
    }
  }
}
