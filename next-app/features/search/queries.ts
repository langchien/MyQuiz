import { cache } from 'react'
import type { FlatFolderRow } from '@/features/folders/schemas'
import { getFolderAncestors, getSubtreeFolderIds } from '@/features/folders/tree'
import {
  buildPracticeQuestions,
  createAttemptId,
  isValidPracticeQuestion,
} from '@/features/quiz/engine'
import type { PracticeOption, PracticeQuestion, PracticeQuizData } from '@/features/quiz/schemas'
import { db, type PrismaDb } from '@/lib/prisma'
import { compareTags } from '@/lib/tag-utils'
import {
  buildCustomPracticeTitle,
  matchesTagFilter,
  sampleQuestionsWithoutReplacement,
} from './custom-practice'
import { buildCustomPracticeConfigUrl } from './search-params'
import {
  MAX_CUSTOM_PRACTICE_QUESTIONS,
  customPracticeFilterSchema,
  customPracticeSessionInputSchema,
  type CustomPracticeFilter,
  type CustomPracticeMatchedSet,
  type CustomPracticePreviewData,
  type CustomPracticeQuizResult,
  type CustomPracticeSessionRawInput,
} from './schemas'

interface ValidQuestionRef {
  id: string
  quizSetId: string
  position: number
}

interface ResolvedQuizSet extends CustomPracticeMatchedSet {
  questionRefs: ValidQuestionRef[]
  skippedInvalidQuestionCount: number
}

type SourceResolution =
  | { status: 'folder_missing' }
  | {
      status: 'ok'
      filter: CustomPracticeFilter
      folderPathLabel: string | null
      tagNames: string[]
      missingTagIds: string[]
      quizSets: ResolvedQuizSet[]
    }

function compareResolvedSets(a: ResolvedQuizSet, b: ResolvedQuizSet): number {
  const pathOrder = a.folderPath.localeCompare(b.folderPath, 'vi', { sensitivity: 'base' })
  if (pathOrder !== 0) return pathOrder
  const titleOrder = a.title.localeCompare(b.title, 'vi', { sensitivity: 'base' })
  if (titleOrder !== 0) return titleOrder
  return a.id.localeCompare(b.id)
}

/**
 * Xác định các bộ đề khớp bộ lọc: thư mục đệ quy (gồm mọi thư mục con) ∩ điều kiện Tag.
 * Mỗi bộ đề chỉ xuất hiện đúng một lần dù mang nhiều Tag khớp.
 */
async function resolveSource(
  dbClient: PrismaDb,
  filter: CustomPracticeFilter,
): Promise<SourceResolution> {
  const folderRows = await dbClient.orm.public.Folder.select(
    'id',
    'name',
    'parentId',
    'position',
  ).all()
  const flatFolders: FlatFolderRow[] = folderRows.map((folder) => ({
    id: folder.id,
    name: folder.name,
    parentId: folder.parentId,
    position: folder.position,
  }))

  let folderScope: string[] | null = null
  let folderPathLabel: string | null = null
  if (filter.folderId) {
    folderScope = getSubtreeFolderIds(flatFolders, filter.folderId)
    if (folderScope.length === 0) {
      return { status: 'folder_missing' }
    }
    folderPathLabel = getFolderAncestors(flatFolders, filter.folderId)
      .map((item) => item.name)
      .join(' / ')
  }
  const scope = folderScope

  let foundTags: Array<{ id: string; name: string }> = []
  if (filter.tagIds.length > 0) {
    foundTags = await dbClient.orm.public.Tag.where((t) => t.id.in(filter.tagIds))
      .select('id', 'name')
      .all()
  }
  foundTags.sort(compareTags)
  const foundTagIdSet = new Set(foundTags.map((tag) => tag.id))
  const effectiveTagIds = filter.tagIds.filter((id) => foundTagIdSet.has(id))
  const missingTagIds = filter.tagIds.filter((id) => !foundTagIdSet.has(id))

  const folderPathById = new Map<string, string>()
  const pathFor = (folderId: string): string => {
    const cached = folderPathById.get(folderId)
    if (cached !== undefined) return cached
    const path = getFolderAncestors(flatFolders, folderId)
      .map((item) => item.name)
      .join(' / ')
    folderPathById.set(folderId, path)
    return path
  }

  const quizSets: ResolvedQuizSet[] = []
  // Đã chọn Tag nhưng không Tag nào còn tồn tại → không khớp gì (tránh vô tình ôn toàn kho).
  const noUsableTags = filter.tagIds.length > 0 && effectiveTagIds.length === 0

  if (!noUsableTags) {
    const rows = await dbClient.orm.public.QuizSet.select('id', 'folderId', 'title')
      .include('quizSetTags', (qt) => qt.select('tagId'))
      .include('questions', (q) =>
        q
          .select('id', 'type', 'position')
          .include('options', (o) => o.select('text', 'isCorrect'))
          .orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
      )
      .with((q) => scope !== null && q.where((s) => s.folderId.in(scope)))
      .all()

    for (const row of rows) {
      const tagIdSet = new Set(row.quizSetTags.map((link) => link.tagId))
      if (!matchesTagFilter(tagIdSet, effectiveTagIds, filter.tagMatchMode)) {
        continue
      }

      const questionRefs: ValidQuestionRef[] = []
      let skipped = 0
      for (const question of row.questions) {
        if (isValidPracticeQuestion(question)) {
          questionRefs.push({ id: question.id, quizSetId: row.id, position: question.position })
        } else {
          skipped += 1
        }
      }

      quizSets.push({
        id: row.id,
        title: row.title,
        folderId: row.folderId,
        folderPath: pathFor(row.folderId),
        validQuestionCount: questionRefs.length,
        questionRefs,
        skippedInvalidQuestionCount: skipped,
      })
    }
    quizSets.sort(compareResolvedSets)
  }

  return {
    status: 'ok',
    filter: { ...filter, tagIds: effectiveTagIds },
    folderPathLabel,
    tagNames: foundTags.map((tag) => tag.name),
    missingTagIds,
    quizSets,
  }
}

export async function fetchCustomPracticePreview(
  dbClient: PrismaDb,
  rawFilter: unknown,
): Promise<CustomPracticePreviewData> {
  const filter = customPracticeFilterSchema.parse(rawFilter)
  const source = await resolveSource(dbClient, filter)

  if (source.status === 'folder_missing') {
    return {
      folderMissing: true,
      missingTagIds: [],
      sourceTitle: buildCustomPracticeTitle({
        folderPathLabel: null,
        tagNames: [],
        tagMatchMode: filter.tagMatchMode,
      }),
      matchingQuizSetCount: 0,
      totalValidQuestionCount: 0,
      skippedInvalidQuestionCount: 0,
      maxSessionQuestions: 0,
      matchingQuizSets: [],
    }
  }

  let totalValid = 0
  let skipped = 0
  for (const quizSet of source.quizSets) {
    totalValid += quizSet.validQuestionCount
    skipped += quizSet.skippedInvalidQuestionCount
  }

  return {
    folderMissing: false,
    missingTagIds: source.missingTagIds,
    sourceTitle: buildCustomPracticeTitle({
      folderPathLabel: source.folderPathLabel,
      tagNames: source.tagNames,
      tagMatchMode: source.filter.tagMatchMode,
    }),
    matchingQuizSetCount: source.quizSets.length,
    totalValidQuestionCount: totalValid,
    skippedInvalidQuestionCount: skipped,
    maxSessionQuestions: Math.min(totalValid, MAX_CUSTOM_PRACTICE_QUESTIONS),
    matchingQuizSets: source.quizSets.map((quizSet) => ({
      id: quizSet.id,
      title: quizSet.title,
      folderId: quizSet.folderId,
      folderPath: quizSet.folderPath,
      validQuestionCount: quizSet.validQuestionCount,
    })),
  }
}

export interface CustomPracticeQuizOptions {
  rng?: () => number
  attemptId?: string
}

export async function fetchCustomPracticeQuiz(
  dbClient: PrismaDb,
  rawInput: CustomPracticeSessionRawInput,
  options: CustomPracticeQuizOptions = {},
): Promise<CustomPracticeQuizResult> {
  const parsed = customPracticeSessionInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Bộ lọc làm bài tổng hợp không hợp lệ. Hãy thiết lập lại từ màn hình cấu hình.',
      backHref: buildCustomPracticeConfigUrl({ folderId: null, tagIds: [], tagMatchMode: 'any' }),
    }
  }

  const input = parsed.data
  const filter: CustomPracticeFilter = {
    folderId: input.folderId,
    tagIds: input.tagIds,
    tagMatchMode: input.tagMatchMode,
  }
  const backHref = buildCustomPracticeConfigUrl(filter, {
    limit: input.limit ?? 'all',
    shuffleQuestions: input.shuffleQuestions,
  })

  const source = await resolveSource(dbClient, filter)
  if (source.status === 'folder_missing') {
    return {
      ok: false,
      code: 'FOLDER_NOT_FOUND',
      message: 'Thư mục nguồn không còn tồn tại. Hãy chọn lại phạm vi ôn tập.',
      backHref: buildCustomPracticeConfigUrl(
        { ...filter, folderId: null },
        {
          limit: input.limit ?? 'all',
          shuffleQuestions: input.shuffleQuestions,
        },
      ),
    }
  }

  const rng = options.rng ?? Math.random
  const validRefs = source.quizSets.flatMap((quizSet) => quizSet.questionRefs)
  const skippedInvalidQuestionCount = source.quizSets.reduce(
    (sum, quizSet) => sum + quizSet.skippedInvalidQuestionCount,
    0,
  )

  if (validRefs.length === 0) {
    return {
      ok: false,
      code: 'NO_MATCHING_QUESTIONS',
      message:
        'Không có câu hỏi hợp lệ nào khớp bộ lọc hiện tại. Hãy thử mở rộng thư mục hoặc đổi Tag.',
      backHref,
    }
  }

  let sampledRefs = sampleQuestionsWithoutReplacement(validRefs, input.limit, rng)
  if (!input.shuffleQuestions) {
    const naturalOrder = new Map(validRefs.map((ref, index) => [ref.id, index]))
    sampledRefs = sampledRefs.sort(
      (a, b) => (naturalOrder.get(a.id) ?? 0) - (naturalOrder.get(b.id) ?? 0),
    )
  }

  const sampledIds = sampledRefs.map((ref) => ref.id)
  const questionRows = await dbClient.orm.public.Question.where((q) => q.id.in(sampledIds))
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
    .all()
  const rowById = new Map(questionRows.map((row) => [row.id, row]))
  const titleBySetId = new Map(source.quizSets.map((quizSet) => [quizSet.id, quizSet.title]))

  const sampledQuestions: PracticeQuestion[] = []
  for (const ref of sampledRefs) {
    const row = rowById.get(ref.id)
    if (!row || !isValidPracticeQuestion(row)) {
      continue
    }
    const questionOptions: PracticeOption[] = row.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
      isCorrect: opt.isCorrect,
      explanation: opt.explanation,
      position: opt.position,
    }))
    sampledQuestions.push({
      id: row.id,
      type: row.type,
      content: row.content,
      hint: row.hint,
      explanation: row.explanation,
      imageUrl: row.imageUrl,
      explanationImageUrl: row.explanationImageUrl,
      caseSensitive: row.caseSensitive,
      position: row.position,
      options: questionOptions,
      sourceQuizSetTitle: titleBySetId.get(ref.quizSetId) ?? null,
    })
  }

  if (sampledQuestions.length === 0) {
    return {
      ok: false,
      code: 'NO_MATCHING_QUESTIONS',
      message: 'Các câu hỏi vừa chọn đã bị thay đổi hoặc xóa. Hãy thử lại.',
      backHref,
    }
  }

  const questions = buildPracticeQuestions(sampledQuestions, {
    shuffleQuestions: input.shuffleQuestions,
    rng,
  })

  const data: PracticeQuizData = {
    sourceType: 'CUSTOM_PRACTICE',
    quizSetId: null,
    title: buildCustomPracticeTitle({
      folderPathLabel: source.folderPathLabel,
      tagNames: source.tagNames,
      tagMatchMode: source.filter.tagMatchMode,
    }),
    description: null,
    folderId: filter.folderId,
    folderName: `${source.quizSets.length} bộ đề · ${questions.length}/${validRefs.length} câu`,
    backHref,
    backLabel: 'Về cấu hình tổng hợp',
    questions,
    skippedInvalidQuestionCount,
    poolQuestionCount: validRefs.length,
  }

  return {
    ok: true,
    data,
    poolQuestionCount: validRefs.length,
    initialAttemptId: options.attemptId ?? createAttemptId(),
    shuffleQuestions: input.shuffleQuestions,
  }
}

export const getCustomPracticePreview = cache(
  async (folderId: string | null, tagIdsKey: string, tagMatchMode: 'any' | 'all') =>
    fetchCustomPracticePreview(db, {
      folderId,
      tagIds: tagIdsKey ? tagIdsKey.split(',') : [],
      tagMatchMode,
    }),
)
