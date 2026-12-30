import { and } from '@prisma/orm-postgres/orm-client'
import { TagServiceError, resolveAndAttachTagsInTx } from '@/features/tags/service'
import { cleanupUnreferencedUploads } from '@/lib/image-cleanup'
import type { PrismaDb } from '@/lib/prisma'
import {
  createQuestionInputSchema,
  createQuizSetInputSchema,
  deleteQuestionInputSchema,
  reorderQuestionsInputSchema,
  updateQuestionInputSchema,
  updateQuizSetMetaInputSchema,
  type CreateQuestionInput,
  type CreateQuizSetData,
  type CreateQuizSetInput,
  type DeleteQuestionData,
  type DeleteQuestionInput,
  type EditableQuestion,
  type EditorErrorCode,
  type ReorderQuestionsData,
  type ReorderQuestionsInput,
  type UpdateQuestionInput,
  type UpdateQuizSetMetaData,
  type UpdateQuizSetMetaInput,
} from './schemas'

export class EditorServiceError extends Error {
  readonly code: EditorErrorCode

  constructor(code: EditorErrorCode, message: string) {
    super(message)
    this.name = 'EditorServiceError'
    this.code = code
  }
}

type EditorTx = Parameters<Parameters<PrismaDb['transaction']>[0]>[0]

async function loadEditableQuestionInTx(
  tx: EditorTx,
  questionId: string,
): Promise<EditableQuestion | null> {
  const row = await tx.orm.public.Question.select(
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
    .include('options', (o) =>
      o
        .select('id', 'text', 'isCorrect', 'explanation', 'position')
        .orderBy([(opt) => opt.position.asc(), (opt) => opt.id.asc()]),
    )
    .include('attemptAnswers', (a) => a.count())
    .first({ id: questionId })

  if (!row) {
    return null
  }

  return {
    id: row.id,
    quizSetId: row.quizSetId,
    type: row.type,
    content: row.content,
    hint: row.hint,
    explanation: row.explanation,
    imageUrl: row.imageUrl,
    explanationImageUrl: row.explanationImageUrl,
    caseSensitive: row.caseSensitive,
    position: row.position,
    attemptAnswerCount: row.attemptAnswers,
    options: row.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
      isCorrect: opt.isCorrect,
      explanation: opt.explanation,
      position: opt.position,
    })),
  }
}

export async function createQuizSet(
  dbClient: PrismaDb,
  rawInput: CreateQuizSetInput,
): Promise<CreateQuizSetData> {
  const parsed = createQuizSetInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new EditorServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu tạo bộ đề không hợp lệ.',
    )
  }

  const { folderId, title, description, tagIds, newTagNames } = parsed.data

  try {
    return await dbClient.transaction(async (tx) => {
      const folder = await tx.orm.public.Folder.select('id').first({ id: folderId })
      if (!folder) {
        throw new EditorServiceError(
          'FOLDER_NOT_FOUND',
          'Thư mục đích không tồn tại hoặc đã bị xóa.',
        )
      }

      const created = await tx.orm.public.QuizSet.select(
        'id',
        'folderId',
        'title',
        'description',
        'createdAt',
        'updatedAt',
      ).create({
        folderId: folder.id,
        title,
        description,
      })

      const attached =
        tagIds.length > 0 || newTagNames.length > 0
          ? await resolveAndAttachTagsInTx(tx, created.id, { tagIds, newTagNames })
          : { tags: [], createdTags: [] }

      return {
        id: created.id,
        folderId: created.folderId,
        title: created.title,
        description: created.description,
        tags: attached.tags,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      }
    })
  } catch (error) {
    if (error instanceof TagServiceError) {
      if (error.code === 'TAG_NOT_FOUND' || error.code === 'TAG_LIMIT_EXCEEDED') {
        throw new EditorServiceError(error.code, error.message)
      }
      throw new EditorServiceError('VALIDATION_ERROR', error.message)
    }
    throw error
  }
}

export async function updateQuizSetMeta(
  dbClient: PrismaDb,
  rawInput: UpdateQuizSetMetaInput,
): Promise<UpdateQuizSetMetaData> {
  const parsed = updateQuizSetMetaInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new EditorServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu cập nhật bộ đề không hợp lệ.',
    )
  }

  const { quizSetId, title, description } = parsed.data

  return dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.QuizSet.select('id').first({ id: quizSetId })
    if (!existing) {
      throw new EditorServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại hoặc đã bị xóa.')
    }

    const updated = await tx.orm.public.QuizSet.where({ id: quizSetId })
      .select('id', 'folderId', 'title', 'description', 'updatedAt')
      .updateFirst({
        title,
        description,
        updatedAt: new Date(),
      })

    if (!updated) {
      throw new EditorServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại hoặc đã bị xóa.')
    }

    return {
      id: updated.id,
      folderId: updated.folderId,
      title: updated.title,
      description: updated.description,
      updatedAt: updated.updatedAt.toISOString(),
    }
  })
}

export async function createQuestion(
  dbClient: PrismaDb,
  rawInput: CreateQuestionInput,
): Promise<EditableQuestion> {
  const parsed = createQuestionInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new EditorServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu câu hỏi không hợp lệ.',
    )
  }

  const {
    quizSetId,
    type,
    caseSensitive,
    content,
    hint,
    explanation,
    imageUrl,
    explanationImageUrl,
    options,
  } = parsed.data
  const normalizedCaseSensitive = type === 'FILL_BLANK' ? caseSensitive : false

  return dbClient.transaction(async (tx) => {
    const quizSet = await tx.orm.public.QuizSet.select('id').first({ id: quizSetId })
    if (!quizSet) {
      throw new EditorServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại hoặc đã bị xóa.')
    }

    const agg = await tx.orm.public.Question.where({ quizSetId }).aggregate((a) => ({
      maxPosition: a.max('position'),
    }))
    const nextPosition = (agg.maxPosition ?? -1) + 1

    const createdQuestion = await tx.orm.public.Question.select(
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
    ).create({
      quizSetId,
      type,
      content,
      hint,
      explanation,
      imageUrl: imageUrl ?? null,
      explanationImageUrl: explanationImageUrl ?? null,
      caseSensitive: normalizedCaseSensitive,
      position: nextPosition,
    })

    const createdOptions = await tx.orm.public.QuestionOption.select(
      'id',
      'text',
      'isCorrect',
      'explanation',
      'position',
    ).createAll(
      options.map((opt, index) => ({
        questionId: createdQuestion.id,
        text: opt.text,
        isCorrect: type === 'FILL_BLANK' ? true : opt.isCorrect,
        explanation: type === 'FILL_BLANK' ? null : opt.explanation,
        position: index,
      })),
    )

    await tx.orm.public.QuizSet.where({ id: quizSetId }).updateFirst({
      updatedAt: new Date(),
    })

    const sortedOptions = [...createdOptions].sort(
      (a, b) => a.position - b.position || a.id.localeCompare(b.id),
    )

    return {
      id: createdQuestion.id,
      quizSetId: createdQuestion.quizSetId,
      type: createdQuestion.type,
      content: createdQuestion.content,
      hint: createdQuestion.hint,
      explanation: createdQuestion.explanation,
      imageUrl: createdQuestion.imageUrl,
      explanationImageUrl: createdQuestion.explanationImageUrl,
      caseSensitive: createdQuestion.caseSensitive,
      position: createdQuestion.position,
      attemptAnswerCount: 0,
      options: sortedOptions.map((opt) => ({
        id: opt.id,
        text: opt.text,
        isCorrect: opt.isCorrect,
        explanation: opt.explanation,
        position: opt.position,
      })),
    }
  })
}

export async function updateQuestion(
  dbClient: PrismaDb,
  rawInput: UpdateQuestionInput,
  serviceOptions: { uploadDir?: string } = {},
): Promise<EditableQuestion> {
  const parsed = updateQuestionInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new EditorServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu chỉnh sửa câu hỏi không hợp lệ.',
    )
  }

  const {
    questionId,
    type,
    caseSensitive,
    content,
    hint,
    explanation,
    imageUrl,
    explanationImageUrl,
    options,
  } = parsed.data
  const normalizedCaseSensitive = type === 'FILL_BLANK' ? caseSensitive : false

  const removedImageUrls: string[] = []

  const updatedQuestion = await dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.Question.select(
      'id',
      'quizSetId',
      'imageUrl',
      'explanationImageUrl',
    )
      .include('options', (o) => o.select('id'))
      .first({ id: questionId })

    if (!existing) {
      throw new EditorServiceError('QUESTION_NOT_FOUND', 'Câu hỏi không tồn tại hoặc đã bị xóa.')
    }

    const existingOptionIdMap = new Map<string, string>()
    for (const opt of existing.options) {
      existingOptionIdMap.set(opt.id.toLowerCase(), opt.id)
    }

    const now = new Date()
    const nextImageUrl = imageUrl !== undefined ? imageUrl : existing.imageUrl
    const nextExplanationImageUrl =
      explanationImageUrl !== undefined ? explanationImageUrl : existing.explanationImageUrl

    if (existing.imageUrl && existing.imageUrl !== nextImageUrl) {
      removedImageUrls.push(existing.imageUrl)
    }
    if (existing.explanationImageUrl && existing.explanationImageUrl !== nextExplanationImageUrl) {
      removedImageUrls.push(existing.explanationImageUrl)
    }

    // Preserve Question.id and position untouched while updating type/content/options/images
    await tx.orm.public.Question.where({ id: existing.id }).updateFirst({
      type,
      content,
      hint,
      explanation,
      imageUrl: nextImageUrl,
      explanationImageUrl: nextExplanationImageUrl,
      caseSensitive: normalizedCaseSensitive,
      updatedAt: now,
    })

    const retainedIds = new Set<string>()
    const optionsToUpdate: Array<{
      id: string
      text: string
      isCorrect: boolean
      explanation: string | null
      position: number
    }> = []
    const optionsToCreate: Array<{
      questionId: string
      text: string
      isCorrect: boolean
      explanation: string | null
      position: number
    }> = []

    for (let position = 0; position < options.length; position += 1) {
      const incoming = options[position]!
      const matchedId = incoming.id ? existingOptionIdMap.get(incoming.id.toLowerCase()) : undefined
      const normalizedIsCorrect = type === 'FILL_BLANK' ? true : incoming.isCorrect
      const normalizedExplanation = type === 'FILL_BLANK' ? null : incoming.explanation

      if (matchedId) {
        retainedIds.add(matchedId)
        optionsToUpdate.push({
          id: matchedId,
          text: incoming.text,
          isCorrect: normalizedIsCorrect,
          explanation: normalizedExplanation,
          position,
        })
      } else {
        optionsToCreate.push({
          questionId: existing.id,
          text: incoming.text,
          isCorrect: normalizedIsCorrect,
          explanation: normalizedExplanation,
          position,
        })
      }
    }

    const removedOptionIds = existing.options
      .map((opt) => opt.id)
      .filter((id) => !retainedIds.has(id))

    if (removedOptionIds.length > 0) {
      await tx.orm.public.QuestionOption.where((o) =>
        and(o.questionId.eq(existing.id), o.id.in(removedOptionIds)),
      ).deleteAll()
    }

    for (const opt of optionsToUpdate) {
      await tx.orm.public.QuestionOption.where({
        id: opt.id,
        questionId: existing.id,
      }).updateFirst({
        text: opt.text,
        isCorrect: opt.isCorrect,
        explanation: opt.explanation,
        position: opt.position,
      })
    }

    if (optionsToCreate.length > 0) {
      await tx.orm.public.QuestionOption.createAll(optionsToCreate)
    }

    await tx.orm.public.QuizSet.where({ id: existing.quizSetId }).updateFirst({
      updatedAt: now,
    })

    const refreshed = await loadEditableQuestionInTx(tx, existing.id)
    if (!refreshed) {
      throw new EditorServiceError('QUESTION_NOT_FOUND', 'Câu hỏi không tồn tại hoặc đã bị xóa.')
    }

    return refreshed
  })

  if (removedImageUrls.length > 0) {
    await cleanupUnreferencedUploads(dbClient, removedImageUrls, {
      uploadDir: serviceOptions.uploadDir,
    })
  }

  return updatedQuestion
}

export async function deleteQuestion(
  dbClient: PrismaDb,
  rawInput: DeleteQuestionInput,
  serviceOptions: { uploadDir?: string } = {},
): Promise<DeleteQuestionData> {
  const parsed = deleteQuestionInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new EditorServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu xóa câu hỏi không hợp lệ.',
    )
  }

  const { questionId } = parsed.data
  const candidateImageUrls: string[] = []

  const result = await dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.Question.select(
      'id',
      'quizSetId',
      'imageUrl',
      'explanationImageUrl',
    ).first({
      id: questionId,
    })
    if (!existing) {
      throw new EditorServiceError('QUESTION_NOT_FOUND', 'Câu hỏi không tồn tại hoặc đã bị xóa.')
    }

    if (existing.imageUrl) candidateImageUrls.push(existing.imageUrl)
    if (existing.explanationImageUrl) candidateImageUrls.push(existing.explanationImageUrl)

    const historyAgg = await tx.orm.public.AttemptAnswer.where({
      questionId: existing.id,
    }).aggregate((a) => ({
      count: a.count(),
    }))
    const detachedHistoryCount = historyAgg.count

    // DB cascades QuestionOption and sets AttemptAnswer.question_id = NULL
    await tx.orm.public.Question.where({ id: existing.id }).deleteFirst()

    const remainingQuestions = await tx.orm.public.Question.where({
      quizSetId: existing.quizSetId,
    })
      .select('id', 'position')
      .orderBy([(q) => q.position.asc(), (q) => q.id.asc()])
      .all()

    for (let position = 0; position < remainingQuestions.length; position += 1) {
      const item = remainingQuestions[position]!
      if (item.position !== position) {
        await tx.orm.public.Question.where({ id: item.id }).updateFirst({ position })
      }
    }

    await tx.orm.public.QuizSet.where({ id: existing.quizSetId }).updateFirst({
      updatedAt: new Date(),
    })

    return {
      deletedQuestionId: existing.id,
      quizSetId: existing.quizSetId,
      detachedHistoryCount,
      remainingQuestionCount: remainingQuestions.length,
    }
  })

  if (candidateImageUrls.length > 0) {
    await cleanupUnreferencedUploads(dbClient, candidateImageUrls, {
      uploadDir: serviceOptions.uploadDir,
    })
  }

  return result
}

export async function reorderQuestions(
  dbClient: PrismaDb,
  rawInput: ReorderQuestionsInput,
): Promise<ReorderQuestionsData> {
  const parsed = reorderQuestionsInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new EditorServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu sắp xếp câu hỏi không hợp lệ.',
    )
  }

  const { quizSetId, orderedQuestionIds } = parsed.data

  return dbClient.transaction(async (tx) => {
    const quizSet = await tx.orm.public.QuizSet.select('id').first({ id: quizSetId })
    if (!quizSet) {
      throw new EditorServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại hoặc đã bị xóa.')
    }

    const currentQuestions = await tx.orm.public.Question.where({ quizSetId })
      .select('id', 'position')
      .all()

    if (currentQuestions.length !== orderedQuestionIds.length) {
      throw new EditorServiceError(
        'REORDER_MISMATCH',
        'Danh sách thứ tự câu hỏi không khớp với số câu hiện tại của bộ đề. Vui lòng tải lại trang.',
      )
    }

    const currentByLowerId = new Map<string, { id: string; position: number }>()
    for (const q of currentQuestions) {
      currentByLowerId.set(q.id.toLowerCase(), q)
    }

    const resolvedOrder: Array<{ id: string; currentPosition: number; nextPosition: number }> = []
    for (let nextPosition = 0; nextPosition < orderedQuestionIds.length; nextPosition += 1) {
      const targetId = orderedQuestionIds[nextPosition]!.toLowerCase()
      const current = currentByLowerId.get(targetId)
      if (!current) {
        throw new EditorServiceError(
          'REORDER_MISMATCH',
          'Danh sách sắp xếp chứa câu hỏi không thuộc bộ đề này. Vui lòng tải lại trang.',
        )
      }
      resolvedOrder.push({
        id: current.id,
        currentPosition: current.position,
        nextPosition,
      })
    }

    for (const item of resolvedOrder) {
      if (item.currentPosition !== item.nextPosition) {
        await tx.orm.public.Question.where({ id: item.id, quizSetId }).updateFirst({
          position: item.nextPosition,
        })
      }
    }

    await tx.orm.public.QuizSet.where({ id: quizSetId }).updateFirst({
      updatedAt: new Date(),
    })

    return {
      quizSetId,
      positions: resolvedOrder.map((item) => ({
        id: item.id,
        position: item.nextPosition,
      })),
    }
  })
}
