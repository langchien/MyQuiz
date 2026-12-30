import { TagServiceError, resolveAndAttachTagsInTx } from '@/features/tags/service'
import type { PrismaDb } from '@/lib/prisma'
import {
  validateQuizImportJson,
  type QuizImportIssue,
  type SupportedQuestionType,
} from '@/lib/quiz-json-schema'
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_QUESTIONS_PER_IMPORT,
  importQuizSetInputSchema,
  quizDescriptionSchema,
  quizTitleSchema,
  type ImportErrorCode,
  type ImportQuizSetData,
  type ImportQuizSetInput,
} from './schemas'

export class ImportServiceError extends Error {
  readonly code: ImportErrorCode
  readonly issues?: QuizImportIssue[]

  constructor(code: ImportErrorCode, message: string, issues?: QuizImportIssue[]) {
    super(message)
    this.name = 'ImportServiceError'
    this.code = code
    this.issues = issues
  }
}

export async function importQuizSet(
  dbClient: PrismaDb,
  rawInput: ImportQuizSetInput,
): Promise<ImportQuizSetData> {
  const parsed = importQuizSetInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new ImportServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu đầu vào khi Import không hợp lệ.',
    )
  }

  const { folderId, rawJson, titleOverride, descriptionOverride, tagIds, newTagNames } = parsed.data

  const payloadBytes = Buffer.byteLength(rawJson, 'utf8')
  if (payloadBytes > MAX_IMPORT_FILE_BYTES) {
    throw new ImportServiceError(
      'PAYLOAD_TOO_LARGE',
      `Nội dung JSON vượt quá giới hạn tối đa ${(MAX_IMPORT_FILE_BYTES / (1024 * 1024)).toFixed(0)} MB.`,
    )
  }

  const validation = validateQuizImportJson(rawJson)
  if (!validation.valid || !validation.data) {
    throw new ImportServiceError(
      'INVALID_QUIZ_JSON',
      validation.errors[0]?.message ?? 'Dữ liệu JSON không hợp lệ, không thể lưu bộ đề.',
      validation.errors,
    )
  }

  const normalized = validation.data
  if (normalized.questions.length > MAX_QUESTIONS_PER_IMPORT) {
    throw new ImportServiceError(
      'TOO_MANY_QUESTIONS',
      `Mỗi lần Import hỗ trợ tối đa ${MAX_QUESTIONS_PER_IMPORT} câu hỏi (hiện có ${normalized.questions.length} câu).`,
    )
  }

  const finalTitleParsed = quizTitleSchema.safeParse(titleOverride ?? normalized.title)
  if (!finalTitleParsed.success) {
    throw new ImportServiceError(
      'VALIDATION_ERROR',
      finalTitleParsed.error.issues[0]?.message ?? 'Tên bộ đề không hợp lệ.',
    )
  }

  const rawDescription =
    descriptionOverride !== undefined ? descriptionOverride : normalized.description
  const finalDescParsed = quizDescriptionSchema.safeParse(rawDescription)
  if (!finalDescParsed.success) {
    throw new ImportServiceError(
      'VALIDATION_ERROR',
      finalDescParsed.error.issues[0]?.message ?? 'Mô tả bộ đề không hợp lệ.',
    )
  }

  const finalTitle = finalTitleParsed.data
  const finalDescription = finalDescParsed.data

  try {
    return await dbClient.transaction(async (tx) => {
      const folder = await tx.orm.public.Folder.select('id', 'name').first({ id: folderId })
      if (!folder) {
        throw new ImportServiceError(
          'FOLDER_NOT_FOUND',
          'Thư mục đích không tồn tại hoặc đã bị xóa. Vui lòng chọn thư mục khác.',
        )
      }

      const candidateIds = normalized.questions
        .map((q) => q.id)
        .filter((id): id is string => id !== null)

      const existingIdSet = new Set<string>()
      if (candidateIds.length > 0) {
        const existingRows = await tx.orm.public.Question.where((q) => q.id.in(candidateIds))
          .select('id')
          .all()
        for (const row of existingRows) {
          existingIdSet.add(row.id.toLowerCase())
        }
      }

      const createdSet = await tx.orm.public.QuizSet.select(
        'id',
        'folderId',
        'title',
        'description',
      ).create({
        folderId: folder.id,
        title: finalTitle,
        description: finalDescription,
      })

      const attachedTags =
        tagIds.length > 0 || newTagNames.length > 0
          ? await resolveAndAttachTagsInTx(tx, createdSet.id, { tagIds, newTagNames })
          : { tags: [], createdTags: [] }

      const rowsWithPreservedId: Array<{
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

      const rowsWithAutoId: Array<{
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

      let preservedQuestionIdCount = 0
      let generatedQuestionIdCount = 0
      let regeneratedDuplicateIdCount = 0

      for (let position = 0; position < normalized.questions.length; position += 1) {
        const q = normalized.questions[position]!
        const baseRow = {
          quizSetId: createdSet.id,
          type: q.type,
          content: q.content,
          hint: q.hint,
          explanation: q.explanation,
          imageUrl: q.imageUrl,
          explanationImageUrl: q.explanationImageUrl,
          caseSensitive: q.type === 'FILL_BLANK' ? q.caseSensitive : false,
          position,
        }

        if (q.id !== null && !existingIdSet.has(q.id.toLowerCase())) {
          rowsWithPreservedId.push({ id: q.id, ...baseRow })
          preservedQuestionIdCount += 1
        } else {
          if (q.id !== null && existingIdSet.has(q.id.toLowerCase())) {
            regeneratedDuplicateIdCount += 1
          }
          rowsWithAutoId.push(baseRow)
          generatedQuestionIdCount += 1
        }
      }

      const questionIdByPosition = new Map<number, string>()

      if (rowsWithPreservedId.length > 0) {
        const inserted = await tx.orm.public.Question.select('id', 'position').createAll(
          rowsWithPreservedId,
        )
        for (const row of inserted) {
          questionIdByPosition.set(row.position, row.id)
        }
      }

      if (rowsWithAutoId.length > 0) {
        const inserted = await tx.orm.public.Question.select('id', 'position').createAll(
          rowsWithAutoId,
        )
        for (const row of inserted) {
          questionIdByPosition.set(row.position, row.id)
        }
      }

      const allOptionRows: Array<{
        questionId: string
        text: string
        isCorrect: boolean
        explanation: string | null
        position: number
      }> = []

      for (let qIndex = 0; qIndex < normalized.questions.length; qIndex += 1) {
        const questionId = questionIdByPosition.get(qIndex)
        if (!questionId) {
          throw new ImportServiceError(
            'INTERNAL_ERROR',
            'Không thể ánh xạ mã câu hỏi khi lưu danh sách phương án.',
          )
        }
        const q = normalized.questions[qIndex]!
        for (let optIndex = 0; optIndex < q.options.length; optIndex += 1) {
          const opt = q.options[optIndex]!
          allOptionRows.push({
            questionId,
            text: opt.text,
            isCorrect: opt.isCorrect,
            explanation: opt.explanation,
            position: optIndex,
          })
        }
      }

      const optionCount =
        allOptionRows.length > 0
          ? await tx.orm.public.QuestionOption.createAndCount(allOptionRows)
          : 0

      return {
        quizSetId: createdSet.id,
        folderId: folder.id,
        folderName: folder.name,
        title: createdSet.title,
        description: createdSet.description,
        questionCount: normalized.questions.length,
        optionCount,
        tagCount: attachedTags.tags.length,
        preservedQuestionIdCount,
        generatedQuestionIdCount,
        regeneratedDuplicateIdCount,
        warningCount: validation.warnings.length,
      }
    })
  } catch (error) {
    if (error instanceof TagServiceError) {
      if (error.code === 'TAG_NOT_FOUND' || error.code === 'TAG_LIMIT_EXCEEDED') {
        throw new ImportServiceError(error.code, error.message)
      }
      throw new ImportServiceError('VALIDATION_ERROR', error.message)
    }
    throw error
  }
}
