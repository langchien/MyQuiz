import { cache } from 'react'
import type { FlatFolderRow } from '@/features/folders/schemas'
import { buildFolderTree, getFolderAncestors, getSubtreeFolderIds } from '@/features/folders/tree'
import {
  buildPracticeQuestions,
  createAttemptId,
  isValidPracticeQuestion,
} from '@/features/quiz/engine'
import type { PracticeOption, PracticeQuestion, PracticeQuizData } from '@/features/quiz/schemas'
import { sampleQuestionsWithoutReplacement } from '@/features/search/custom-practice'
import type { SidebarTagItem } from '@/features/tags/schemas'
import { db, type PrismaDb } from '@/lib/prisma'
import { compareTags } from '@/lib/tag-utils'
import {
  MAX_MISTAKE_SESSION_QUESTIONS,
  mistakePracticeInputSchema,
  type MistakeCountSummary,
  type MistakeItem,
  type MistakeItemTag,
  type MistakePracticeQuizResult,
  type MistakePracticeRawInput,
  type MistakeWorkspaceData,
} from './schemas'
import {
  buildMistakesListUrl,
  compareMistakeItems,
  filterAndSortMistakeItems,
} from './search-params'

const SOURCE_TITLE_LIMIT = 200

function buildFolderMetadata(flatFolders: readonly FlatFolderRow[]): {
  folderById: Map<string, FlatFolderRow>
  pathById: Map<string, string>
  ancestorIdsById: Map<string, string[]>
} {
  const folderById = new Map(flatFolders.map((folder) => [folder.id, folder]))
  const pathById = new Map<string, string>()
  const ancestorIdsById = new Map<string, string[]>()

  for (const folder of flatFolders) {
    const ancestors = getFolderAncestors(flatFolders, folder.id)
    pathById.set(folder.id, ancestors.map((item) => item.name).join(' / '))
    ancestorIdsById.set(
      folder.id,
      ancestors.map((item) => item.id),
    )
  }

  return { folderById, pathById, ancestorIdsById }
}

export async function fetchActiveMistakeCount(dbClient: PrismaDb): Promise<MistakeCountSummary> {
  try {
    const [activeAgg, resolvedAgg] = await Promise.all([
      dbClient.orm.public.MistakeRecord.where({ status: 'ACTIVE' }).aggregate((a) => ({
        count: a.count(),
      })),
      dbClient.orm.public.MistakeRecord.where({ status: 'RESOLVED' }).aggregate((a) => ({
        count: a.count(),
      })),
    ])

    return {
      ok: true,
      activeCount: activeAgg.count,
      resolvedCount: resolvedAgg.count,
    }
  } catch (error) {
    return {
      ok: false,
      activeCount: 0,
      resolvedCount: 0,
      error:
        error instanceof Error ? error.message : 'Không thể tải số lượng câu sai từ cơ sở dữ liệu.',
    }
  }
}

export const getActiveMistakeCount = cache(async () => fetchActiveMistakeCount(db))

export async function fetchMistakeWorkspaceData(dbClient: PrismaDb): Promise<MistakeWorkspaceData> {
  try {
    const [folderRows, tagRows, mistakeRows] = await Promise.all([
      dbClient.orm.public.Folder.select('id', 'name', 'parentId', 'position')
        .orderBy([(f) => f.position.asc(), (f) => f.name.asc(), (f) => f.id.asc()])
        .all(),
      dbClient.orm.public.Tag.select('id', 'name', 'normalizedName')
        .include('quizSetTags', (qt) => qt.count())
        .all(),
      dbClient.orm.public.MistakeRecord.select(
        'id',
        'questionId',
        'status',
        'wrongCount',
        'firstWrongAt',
        'lastWrongAt',
        'resolvedAt',
        'resolvedReason',
      )
        .include('question', (q) =>
          q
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
            .include('options', (o) =>
              o
                .select('id', 'text', 'isCorrect', 'explanation', 'position')
                .orderBy([(opt) => opt.position.asc(), (opt) => opt.id.asc()]),
            )
            .include('quizSet', (s) =>
              s
                .select('id', 'folderId', 'title')
                .include('quizSetTags', (qt) =>
                  qt.select('tagId').include('tag', (t) => t.select('id', 'name')),
                ),
            ),
        )
        .orderBy([(m) => m.lastWrongAt.desc(), (m) => m.id.asc()])
        .all(),
    ])

    const flatFolders: FlatFolderRow[] = folderRows.map((folder) => ({
      id: folder.id,
      name: folder.name,
      parentId: folder.parentId,
      position: folder.position,
    }))
    const { folderById, pathById, ancestorIdsById } = buildFolderMetadata(flatFolders)
    const folderTree = buildFolderTree(flatFolders, [])

    const tags: SidebarTagItem[] = tagRows
      .map((tag) => ({
        id: tag.id,
        name: tag.name,
        normalizedName: tag.normalizedName,
        quizSetCount: tag.quizSetTags,
        flashcardDeckCount: 0,
      }))
      .sort(compareTags)

    const items: MistakeItem[] = []
    let activeCount = 0
    let resolvedCount = 0

    for (const record of mistakeRows) {
      const question = record.question
      const quizSet = question?.quizSet
      if (!question || !quizSet) continue

      const folder = folderById.get(quizSet.folderId)
      const itemTags: MistakeItemTag[] = quizSet.quizSetTags
        .map((link) => link.tag)
        .filter((tag): tag is { id: string; name: string } => Boolean(tag))
        .sort(compareTags)

      const options: PracticeOption[] = question.options.map((opt) => ({
        id: opt.id,
        text: opt.text,
        isCorrect: opt.isCorrect,
        explanation: opt.explanation,
        position: opt.position,
      }))

      if (record.status === 'ACTIVE') activeCount += 1
      else resolvedCount += 1

      items.push({
        id: record.id,
        questionId: record.questionId,
        status: record.status,
        wrongCount: record.wrongCount,
        firstWrongAtIso: record.firstWrongAt.toISOString(),
        lastWrongAtIso: record.lastWrongAt.toISOString(),
        resolvedAtIso: record.resolvedAt ? record.resolvedAt.toISOString() : null,
        resolvedReason: record.resolvedReason,
        question: {
          id: question.id,
          quizSetId: question.quizSetId,
          type: question.type,
          content: question.content,
          hint: question.hint,
          explanation: question.explanation,
          imageUrl: question.imageUrl,
          explanationImageUrl: question.explanationImageUrl,
          caseSensitive: question.caseSensitive,
          position: question.position,
          options,
        },
        quizSetId: quizSet.id,
        quizSetTitle: quizSet.title,
        folderId: quizSet.folderId,
        folderName: folder?.name ?? 'Thư mục',
        folderPath: pathById.get(quizSet.folderId) ?? folder?.name ?? 'Thư mục',
        folderAncestorIds: ancestorIdsById.get(quizSet.folderId) ?? [quizSet.folderId],
        tags: itemTags,
        isValidForPractice: isValidPracticeQuestion({
          type: question.type,
          options,
        }),
      })
    }

    return {
      ok: true,
      items,
      activeCount,
      resolvedCount,
      folderTree,
      tags,
    }
  } catch (error) {
    return {
      ok: false,
      items: [],
      activeCount: 0,
      resolvedCount: 0,
      folderTree: [],
      tags: [],
      error:
        error instanceof Error ? error.message : 'Không thể tải dữ liệu Kho câu sai từ PostgreSQL.',
    }
  }
}

function buildMistakePracticeTitle(params: {
  selectedCount: number | null
  folderPathLabel: string | null
  tagNames: readonly string[]
  tagMatchMode: 'any' | 'all'
}): string {
  let title: string
  if (params.selectedCount !== null) {
    title = `Ôn Kho câu sai (${params.selectedCount} câu đã chọn)`
  } else {
    const parts: string[] = []
    if (params.folderPathLabel) parts.push(params.folderPathLabel)
    if (params.tagNames.length > 0) {
      const separator = params.tagMatchMode === 'all' ? ' và ' : ' hoặc '
      parts.push(params.tagNames.map((name) => `#${name}`).join(separator))
    }
    title = parts.length > 0 ? `Ôn Kho câu sai · ${parts.join(' · ')}` : 'Ôn Kho câu sai'
  }
  return title.length > SOURCE_TITLE_LIMIT ? `${title.slice(0, SOURCE_TITLE_LIMIT - 1)}…` : title
}

export interface MistakePracticeQuizOptions {
  rng?: () => number
  attemptId?: string
}

export async function fetchMistakePracticeQuiz(
  dbClient: PrismaDb,
  rawInput: MistakePracticeRawInput,
  options: MistakePracticeQuizOptions = {},
): Promise<MistakePracticeQuizResult> {
  const parsed = mistakePracticeInputSchema.safeParse(rawInput)
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Bộ lọc ôn Kho câu sai không hợp lệ. Hãy thiết lập lại từ trang Kho câu sai.',
      backHref: '/mistakes',
    }
  }

  const input = parsed.data
  const backHref = buildMistakesListUrl({
    status: 'ACTIVE',
    folderId: input.folderId,
    tagIds: input.tagIds,
    tagMatchMode: input.tagMatchMode,
    query: input.query,
    sortField: input.sortField,
    sortDirection: input.sortDirection,
  })

  const [folderRows, tagRows, mistakeRows] = await Promise.all([
    dbClient.orm.public.Folder.select('id', 'name', 'parentId', 'position').all(),
    input.tagIds.length > 0
      ? dbClient.orm.public.Tag.where((t) => t.id.in(input.tagIds))
          .select('id', 'name')
          .all()
      : Promise.resolve([]),
    dbClient.orm.public.MistakeRecord.where({ status: 'ACTIVE' })
      .with(
        (q) =>
          input.selectedQuestionIds.length > 0 &&
          q.where((m) => m.questionId.in(input.selectedQuestionIds)),
      )
      .select(
        'id',
        'questionId',
        'status',
        'wrongCount',
        'firstWrongAt',
        'lastWrongAt',
        'resolvedAt',
        'resolvedReason',
      )
      .include('question', (q) =>
        q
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
          .include('options', (o) =>
            o
              .select('id', 'text', 'isCorrect', 'explanation', 'position')
              .orderBy([(opt) => opt.position.asc(), (opt) => opt.id.asc()]),
          )
          .include('quizSet', (s) =>
            s
              .select('id', 'folderId', 'title')
              .include('quizSetTags', (qt) =>
                qt.select('tagId').include('tag', (t) => t.select('id', 'name')),
              ),
          ),
      )
      .all(),
  ])

  const flatFolders: FlatFolderRow[] = folderRows.map((folder) => ({
    id: folder.id,
    name: folder.name,
    parentId: folder.parentId,
    position: folder.position,
  }))

  let folderPathLabel: string | null = null
  if (input.selectedQuestionIds.length === 0 && input.folderId) {
    const subtreeIds = getSubtreeFolderIds(flatFolders, input.folderId)
    if (subtreeIds.length === 0) {
      return {
        ok: false,
        code: 'FOLDER_NOT_FOUND',
        message: 'Thư mục nguồn không còn tồn tại. Hãy chọn lại phạm vi ôn tập trong Kho câu sai.',
        backHref: '/mistakes',
      }
    }
    folderPathLabel = getFolderAncestors(flatFolders, input.folderId)
      .map((item) => item.name)
      .join(' / ')
  }

  const foundTags = [...tagRows].sort(compareTags)
  const effectiveTagIds =
    input.selectedQuestionIds.length === 0
      ? input.tagIds.filter((id) => foundTags.some((t) => t.id === id))
      : []
  const noUsableTags =
    input.selectedQuestionIds.length === 0 &&
    input.tagIds.length > 0 &&
    effectiveTagIds.length === 0

  if (noUsableTags) {
    return {
      ok: false,
      code: 'NO_MATCHING_MISTAKES',
      message: 'Tag đã chọn không còn tồn tại. Hãy chọn lại bộ lọc trong Kho câu sai.',
      backHref: '/mistakes',
    }
  }

  const { folderById, pathById, ancestorIdsById } = buildFolderMetadata(flatFolders)

  const mappedItems: MistakeItem[] = []
  for (const record of mistakeRows) {
    const question = record.question
    const quizSet = question?.quizSet
    if (!question || !quizSet) continue

    const folder = folderById.get(quizSet.folderId)
    const itemTags: MistakeItemTag[] = quizSet.quizSetTags
      .map((link) => link.tag)
      .filter((tag): tag is { id: string; name: string } => Boolean(tag))
      .sort(compareTags)

    const options: PracticeOption[] = question.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
      isCorrect: opt.isCorrect,
      explanation: opt.explanation,
      position: opt.position,
    }))

    mappedItems.push({
      id: record.id,
      questionId: record.questionId,
      status: record.status,
      wrongCount: record.wrongCount,
      firstWrongAtIso: record.firstWrongAt.toISOString(),
      lastWrongAtIso: record.lastWrongAt.toISOString(),
      resolvedAtIso: record.resolvedAt ? record.resolvedAt.toISOString() : null,
      resolvedReason: record.resolvedReason,
      question: {
        id: question.id,
        quizSetId: question.quizSetId,
        type: question.type,
        content: question.content,
        hint: question.hint,
        explanation: question.explanation,
        imageUrl: question.imageUrl,
        explanationImageUrl: question.explanationImageUrl,
        caseSensitive: question.caseSensitive,
        position: question.position,
        options,
      },
      quizSetId: quizSet.id,
      quizSetTitle: quizSet.title,
      folderId: quizSet.folderId,
      folderName: folder?.name ?? 'Thư mục',
      folderPath: pathById.get(quizSet.folderId) ?? folder?.name ?? 'Thư mục',
      folderAncestorIds: ancestorIdsById.get(quizSet.folderId) ?? [quizSet.folderId],
      tags: itemTags,
      isValidForPractice: isValidPracticeQuestion({
        type: question.type,
        options,
      }),
    })
  }

  let matchedItems: MistakeItem[]
  if (input.selectedQuestionIds.length > 0) {
    matchedItems = [...mappedItems].sort((a, b) =>
      compareMistakeItems(a, b, input.sortField, input.sortDirection),
    )
  } else {
    matchedItems = filterAndSortMistakeItems(
      mappedItems,
      {
        status: 'ACTIVE',
        folderId: input.folderId,
        tagIds: effectiveTagIds,
        tagMatchMode: input.tagMatchMode,
        query: input.query,
      },
      input.sortField,
      input.sortDirection,
    )
  }

  const validItems = matchedItems.filter((item) => item.isValidForPractice)
  const skippedInvalidQuestionCount = matchedItems.length - validItems.length

  if (validItems.length === 0) {
    return {
      ok: false,
      code: 'NO_MATCHING_MISTAKES',
      message:
        'Không còn câu sai hợp lệ nào khớp bộ lọc hiện tại (có thể bạn vừa đánh dấu đã thuộc hết).',
      backHref,
    }
  }

  const rng = options.rng ?? Math.random
  const cap = Math.min(
    input.limit === null ? MAX_MISTAKE_SESSION_QUESTIONS : input.limit,
    MAX_MISTAKE_SESSION_QUESTIONS,
  )

  const selectedItems = input.shuffleQuestions
    ? sampleQuestionsWithoutReplacement(
        validItems.map((item) => ({ ...item, id: item.questionId })),
        cap,
        rng,
      )
    : validItems.slice(0, cap)

  const practiceSourceQuestions: PracticeQuestion[] = selectedItems.map((item) => ({
    id: item.question.id,
    type: item.question.type,
    content: item.question.content,
    hint: item.question.hint,
    explanation: item.question.explanation,
    imageUrl: item.question.imageUrl,
    explanationImageUrl: item.question.explanationImageUrl,
    caseSensitive: item.question.caseSensitive,
    position: item.question.position,
    options: item.question.options,
    sourceQuizSetTitle: item.quizSetTitle,
  }))

  // Nếu shuffleQuestions = true, sampleQuestionsWithoutReplacement đã xáo trộn danh sách chọn;
  // buildPracticeQuestions luôn đảo ngẫu nhiên phương án A/B/C/D.
  const questions = buildPracticeQuestions(practiceSourceQuestions, {
    shuffleQuestions: false,
    rng,
  })

  const uniqueSetCount = new Set(selectedItems.map((item) => item.quizSetId)).size
  const data: PracticeQuizData = {
    sourceType: 'MISTAKE_REVIEW',
    quizSetId: null,
    title: buildMistakePracticeTitle({
      selectedCount: input.selectedQuestionIds.length > 0 ? questions.length : null,
      folderPathLabel,
      tagNames: foundTags.map((t) => t.name),
      tagMatchMode: input.tagMatchMode,
    }),
    description: null,
    folderId: input.folderId,
    folderName: `${uniqueSetCount} bộ đề · ${questions.length}/${validItems.length} câu sai`,
    backHref,
    backLabel: 'Về Kho câu sai',
    questions,
    skippedInvalidQuestionCount,
    poolQuestionCount: validItems.length,
  }

  return {
    ok: true,
    data,
    poolQuestionCount: validItems.length,
    initialAttemptId: options.attemptId ?? createAttemptId(),
    shuffleQuestions: input.shuffleQuestions,
  }
}
