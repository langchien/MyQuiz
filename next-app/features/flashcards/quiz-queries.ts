import { cache } from 'react'
import { getSidebarFolderTree } from '@/features/folders/queries'
import type { FlatFolderRow } from '@/features/folders/schemas'
import { getFolderAncestors } from '@/features/folders/tree'
import type { TagSummary } from '@/features/tags/schemas'
import { db, type PrismaDb } from '@/lib/prisma'
import { compareTags } from '@/lib/tag-utils'
import {
  isQuestionFlashcardEligible,
  projectQuestionToFlashcard,
  type ProjectableQuizQuestion,
} from './quiz-projection'
import {
  isValidFlashcardUuid,
  type FlashcardDeckStats,
  type FlashcardDeckSummary,
  type FlashcardStudyCard,
  type FlashcardStudyMode,
  type FlashcardStudySessionData,
  type QuizFlashcardDetailData,
  type QuizFlashcardItemData,
  type QuizSetFlashcardSummaryForQuizPage,
  type SupportedFlashcardStatus,
} from './schemas'
import { isCardDue, toProgressView } from './srs'

export interface QuestionProgressRow {
  questionId: string
  status: SupportedFlashcardStatus
  intervalDays: number
  streak: number
  reviewCount: number
  lapseCount: number
  dueAt: Date | null
  lastReviewedAt: Date | null
}

function summarizeQuestionStats(
  questionIds: readonly string[],
  progressByQuestionId: ReadonlyMap<string, QuestionProgressRow>,
  now: Date,
): FlashcardDeckStats {
  let dueCards = 0
  let newCards = 0
  let learningCards = 0
  let masteredCards = 0
  let earliestFutureDue: Date | null = null

  for (const questionId of questionIds) {
    const progress = progressByQuestionId.get(questionId)
    const status: SupportedFlashcardStatus = progress?.status ?? 'NEW'
    if (status === 'NEW') newCards += 1
    else if (status === 'LEARNING') learningCards += 1
    else masteredCards += 1

    if (isCardDue(progress, now)) {
      dueCards += 1
    } else if (progress?.dueAt) {
      if (!earliestFutureDue || progress.dueAt.getTime() < earliestFutureDue.getTime()) {
        earliestFutureDue = progress.dueAt
      }
    }
  }

  return {
    totalCards: questionIds.length,
    dueCards,
    newCards,
    learningCards,
    masteredCards,
    nextDueAt: earliestFutureDue ? earliestFutureDue.toISOString() : null,
  }
}

export interface OptInQuizDeckAggregate {
  summaries: FlashcardDeckSummary[]
  totalCards: number
  totalDue: number
  totalMastered: number
  dueByFolderId: Map<string, number>
  deckCountByFolderId: Map<string, number>
}

export async function fetchOptInQuizDeckAggregate(
  dbClient: PrismaDb,
  flatFolders: readonly FlatFolderRow[],
  options: {
    folderIdsFilter?: ReadonlySet<string> | null
    tagIdFilter?: string | null
    now?: Date
  } = {},
): Promise<OptInQuizDeckAggregate> {
  const now = options.now ?? new Date()
  const dueByFolderId = new Map<string, number>()
  const deckCountByFolderId = new Map<string, number>()

  const enabledQuizSets = await dbClient.orm.public.QuizSet.where({ flashcardEnabled: true })
    .select('id', 'folderId', 'title', 'description', 'updatedAt')
    .include('quizSetTags', (qt) =>
      qt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
    )
    .orderBy([(s) => s.updatedAt.desc(), (s) => s.id.desc()])
    .all()

  const filteredSets = enabledQuizSets.filter((set) => {
    if (options.folderIdsFilter && !options.folderIdsFilter.has(set.folderId)) {
      return false
    }
    if (options.tagIdFilter) {
      return set.quizSetTags.some((link) => link.tagId === options.tagIdFilter)
    }
    return true
  })

  if (filteredSets.length === 0) {
    return {
      summaries: [],
      totalCards: 0,
      totalDue: 0,
      totalMastered: 0,
      dueByFolderId,
      deckCountByFolderId,
    }
  }

  const quizSetIds = filteredSets.map((s) => s.id)
  const questions = await dbClient.orm.public.Question.where((q) => q.quizSetId.in(quizSetIds))
    .select('id', 'quizSetId', 'type', 'content', 'hint', 'explanation', 'imageUrl', 'explanationImageUrl', 'caseSensitive', 'position')
    .include('options', (o) => o.select('id', 'text', 'isCorrect', 'explanation', 'position'))
    .include('flashcardProgress', (p) =>
      p.select(
        'questionId',
        'status',
        'intervalDays',
        'streak',
        'reviewCount',
        'lapseCount',
        'dueAt',
        'lastReviewedAt',
      ),
    )
    .all()

  const eligibleIdsBySetId = new Map<string, string[]>()
  const progressByQuestionId = new Map<string, QuestionProgressRow>()

  for (const question of questions) {
    if (!isQuestionFlashcardEligible(question)) {
      continue
    }
    const list = eligibleIdsBySetId.get(question.quizSetId)
    if (list) list.push(question.id)
    else eligibleIdsBySetId.set(question.quizSetId, [question.id])

    if (question.flashcardProgress) {
      progressByQuestionId.set(question.id, question.flashcardProgress)
    }
  }

  let totalCards = 0
  let totalDue = 0
  let totalMastered = 0
  const summaries: FlashcardDeckSummary[] = []

  for (const set of filteredSets) {
    const qIds = eligibleIdsBySetId.get(set.id) ?? []
    const stats = summarizeQuestionStats(qIds, progressByQuestionId, now)
    totalCards += stats.totalCards
    totalDue += stats.dueCards
    totalMastered += stats.masteredCards

    dueByFolderId.set(set.folderId, (dueByFolderId.get(set.folderId) ?? 0) + stats.dueCards)
    deckCountByFolderId.set(set.folderId, (deckCountByFolderId.get(set.folderId) ?? 0) + 1)

    const tags: TagSummary[] = []
    for (const link of set.quizSetTags) {
      if (link.tag) {
        tags.push({
          id: link.tag.id,
          name: link.tag.name,
          normalizedName: link.tag.normalizedName,
        })
      }
    }
    tags.sort(compareTags)

    const folderPath = getFolderAncestors(flatFolders, set.folderId)
      .map((a) => a.name)
      .join(' / ')

    summaries.push({
      id: set.id,
      sourceKind: 'quiz_set',
      href: `/flashcards/quiz/${set.id}`,
      folderId: set.folderId,
      folderPath,
      title: set.title,
      description: set.description,
      cardCount: stats.totalCards,
      dueCount: stats.dueCards,
      masteredCount: stats.masteredCards,
      updatedAt: set.updatedAt.toISOString(),
      tags,
    })
  }

  return {
    summaries,
    totalCards,
    totalDue,
    totalMastered,
    dueByFolderId,
    deckCountByFolderId,
  }
}

export async function fetchOptInQuizDueCount(
  dbClient: PrismaDb,
  now: Date = new Date(),
): Promise<number> {
  const enabledSets = await dbClient.orm.public.QuizSet.where({ flashcardEnabled: true })
    .select('id')
    .all()
  if (enabledSets.length === 0) {
    return 0
  }

  const setIds = enabledSets.map((s) => s.id)
  const questions = await dbClient.orm.public.Question.where((q) => q.quizSetId.in(setIds))
    .select('id', 'type', 'content', 'hint', 'explanation', 'imageUrl', 'explanationImageUrl', 'caseSensitive', 'position')
    .include('options', (o) => o.select('id', 'text', 'isCorrect', 'explanation', 'position'))
    .include('flashcardProgress', (p) => p.select('status', 'dueAt'))
    .all()

  let dueCount = 0
  for (const question of questions) {
    if (!isQuestionFlashcardEligible(question)) continue
    if (isCardDue(question.flashcardProgress, now)) {
      dueCount += 1
    }
  }
  return dueCount
}

export async function fetchOptInQuizDueStudyCards(
  dbClient: PrismaDb,
  options: {
    folderIdsFilter?: ReadonlySet<string> | null
    tagIdFilter?: string | null
    now?: Date
  } = {},
): Promise<{
  totalCards: number
  dueStudyCards: FlashcardStudyCard[]
  earliestFutureDue: Date | null
}> {
  const now = options.now ?? new Date()
  const enabledSets = await dbClient.orm.public.QuizSet.where({ flashcardEnabled: true })
    .select('id', 'folderId', 'title')
    .include('quizSetTags', (qt) => qt.select('tagId'))
    .orderBy([(s) => s.title.asc(), (s) => s.id.asc()])
    .all()

  const targetSets = enabledSets.filter((set) => {
    if (options.folderIdsFilter && !options.folderIdsFilter.has(set.folderId)) {
      return false
    }
    if (options.tagIdFilter) {
      return set.quizSetTags.some((link) => link.tagId === options.tagIdFilter)
    }
    return true
  })

  if (targetSets.length === 0) {
    return { totalCards: 0, dueStudyCards: [], earliestFutureDue: null }
  }

  const titleBySetId = new Map(targetSets.map((s) => [s.id, s.title]))
  const setIds = targetSets.map((s) => s.id)

  const questions = await dbClient.orm.public.Question.where((q) => q.quizSetId.in(setIds))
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
    .include('options', (o) => o.select('id', 'text', 'isCorrect', 'explanation', 'position'))
    .include('flashcardProgress', (p) =>
      p.select(
        'questionId',
        'status',
        'intervalDays',
        'streak',
        'reviewCount',
        'lapseCount',
        'dueAt',
        'lastReviewedAt',
      ),
    )
    .orderBy([(q) => q.quizSetId.asc(), (q) => q.position.asc(), (q) => q.id.asc()])
    .all()

  let totalCards = 0
  let earliestFutureDue: Date | null = null
  const dueStudyCards: FlashcardStudyCard[] = []

  for (const question of questions) {
    const projected = projectQuestionToFlashcard(question)
    if (!projected) continue
    totalCards += 1

    const view = toProgressView(question.flashcardProgress, now)
    if (view.isDue) {
      dueStudyCards.push({
        id: question.id,
        cardKind: 'quiz_question',
        deckId: question.quizSetId,
        deckTitle: titleBySetId.get(question.quizSetId) ?? 'Bộ đề Trắc nghiệm',
        front: projected.front,
        back: projected.back,
        hint: projected.hint,
        frontImageUrl: projected.frontImageUrl,
        backImageUrl: projected.backImageUrl,
        choiceOptions: projected.choiceOptions,
        shuffleChoiceOptions: projected.shuffleChoiceOptions,
        editHref: `/sets/${question.quizSetId}/edit`,
        position: question.position,
        progress: view,
      })
    } else if (question.flashcardProgress?.dueAt) {
      if (
        !earliestFutureDue ||
        question.flashcardProgress.dueAt.getTime() < earliestFutureDue.getTime()
      ) {
        earliestFutureDue = question.flashcardProgress.dueAt
      }
    }
  }

  return { totalCards, dueStudyCards, earliestFutureDue }
}

export async function fetchQuizSetFlashcardSummary(
  dbClient: PrismaDb,
  quizSetId: string,
  now: Date = new Date(),
): Promise<QuizSetFlashcardSummaryForQuizPage | null> {
  if (!isValidFlashcardUuid(quizSetId)) {
    return null
  }

  const quizSet = await dbClient.orm.public.QuizSet.select('id', 'flashcardEnabled')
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
        .include('options', (o) => o.select('id', 'text', 'isCorrect', 'explanation', 'position'))
        .include('flashcardProgress', (p) => p.select('status', 'dueAt')),
    )
    .first({ id: quizSetId })

  if (!quizSet) {
    return null
  }

  let eligibleCardCount = 0
  let dueCount = 0
  for (const question of quizSet.questions) {
    if (!isQuestionFlashcardEligible(question)) continue
    eligibleCardCount += 1
    if (isCardDue(question.flashcardProgress, now)) {
      dueCount += 1
    }
  }

  return {
    flashcardEnabled: quizSet.flashcardEnabled,
    eligibleCardCount,
    dueCount,
  }
}

export const getQuizSetFlashcardSummary = cache(
  async (quizSetId: string): Promise<QuizSetFlashcardSummaryForQuizPage | null> =>
    fetchQuizSetFlashcardSummary(db, quizSetId),
)

export async function fetchQuizFlashcardDetail(
  dbClient: PrismaDb,
  quizSetId: string,
  flatFoldersOverride?: readonly FlatFolderRow[],
  now: Date = new Date(),
): Promise<QuizFlashcardDetailData | null> {
  if (!isValidFlashcardUuid(quizSetId)) {
    return null
  }

  const [quizSet, flatFolders] = await Promise.all([
    dbClient.orm.public.QuizSet.select(
      'id',
      'folderId',
      'title',
      'description',
      'flashcardEnabled',
      'createdAt',
      'updatedAt',
    )
      .include('folder', (f) => f.select('id', 'name'))
      .include('quizSetTags', (qt) =>
        qt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
      )
      .include('questions', (q) =>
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
          .include('options', (o) => o.select('id', 'text', 'isCorrect', 'explanation', 'position'))
          .include('flashcardProgress', (p) =>
            p.select(
              'questionId',
              'status',
              'intervalDays',
              'streak',
              'reviewCount',
              'lapseCount',
              'dueAt',
              'lastReviewedAt',
            ),
          )
          .orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
      )
      .first({ id: quizSetId }),
    flatFoldersOverride !== undefined
      ? Promise.resolve(flatFoldersOverride)
      : dbClient.orm.public.Folder.select('id', 'name', 'parentId', 'position').all(),
  ])

  if (!quizSet || !quizSet.folder) {
    return null
  }

  const ancestors = getFolderAncestors(flatFolders, quizSet.folderId)
  const tags: TagSummary[] = []
  for (const link of quizSet.quizSetTags) {
    if (link.tag) {
      tags.push({
        id: link.tag.id,
        name: link.tag.name,
        normalizedName: link.tag.normalizedName,
      })
    }
  }
  tags.sort(compareTags)

  const progressByQuestionId = new Map<string, QuestionProgressRow>()
  const cards: QuizFlashcardItemData[] = []
  let skippedInvalidQuestionCount = 0

  for (const question of quizSet.questions) {
    const projected = projectQuestionToFlashcard(question as ProjectableQuizQuestion)
    if (!projected) {
      skippedInvalidQuestionCount += 1
      continue
    }
    if (question.flashcardProgress) {
      progressByQuestionId.set(question.id, question.flashcardProgress)
    }
    cards.push({
      id: question.id,
      quizSetId: quizSet.id,
      questionType: question.type,
      front: projected.front,
      back: projected.back,
      hint: projected.hint,
      frontImageUrl: projected.frontImageUrl,
      backImageUrl: projected.backImageUrl,
      choiceCount: projected.choiceOptions.length,
      position: question.position,
      progress: toProgressView(question.flashcardProgress, now),
    })
  }

  const stats = summarizeQuestionStats(
    cards.map((c) => c.id),
    progressByQuestionId,
    now,
  )

  return {
    quizSet: {
      id: quizSet.id,
      folderId: quizSet.folderId,
      title: quizSet.title,
      description: quizSet.description,
      flashcardEnabled: quizSet.flashcardEnabled,
      createdAt: quizSet.createdAt.toISOString(),
      updatedAt: quizSet.updatedAt.toISOString(),
    },
    folder: {
      id: quizSet.folder.id,
      name: quizSet.folder.name,
    },
    ancestors,
    tags,
    stats,
    cards,
    skippedInvalidQuestionCount,
  }
}

export const getQuizFlashcardDetail = cache(
  async (quizSetId: string): Promise<QuizFlashcardDetailData | null> => {
    if (!isValidFlashcardUuid(quizSetId)) {
      return null
    }
    const sidebarData = await getSidebarFolderTree()
    return fetchQuizFlashcardDetail(db, quizSetId, sidebarData.flatFolders)
  },
)

export async function fetchQuizFlashcardStudyData(
  dbClient: PrismaDb,
  quizSetId: string,
  mode: FlashcardStudyMode,
  now: Date = new Date(),
): Promise<{
  flashcardEnabled: boolean
  session: FlashcardStudySessionData
} | null> {
  if (!isValidFlashcardUuid(quizSetId)) {
    return null
  }

  const quizSet = await dbClient.orm.public.QuizSet.select(
    'id',
    'title',
    'flashcardEnabled',
  )
    .include('folder', (f) => f.select('id', 'name'))
    .include('questions', (q) =>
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
        .include('options', (o) => o.select('id', 'text', 'isCorrect', 'explanation', 'position'))
        .include('flashcardProgress', (p) =>
          p.select(
            'questionId',
            'status',
            'intervalDays',
            'streak',
            'reviewCount',
            'lapseCount',
            'dueAt',
            'lastReviewedAt',
          ),
        )
        .orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
    )
    .first({ id: quizSetId })

  if (!quizSet || !quizSet.folder) {
    return null
  }

  const allStudyCards: FlashcardStudyCard[] = []
  let earliestFutureDue: Date | null = null

  for (const question of quizSet.questions) {
    const projected = projectQuestionToFlashcard(question as ProjectableQuizQuestion)
    if (!projected) continue

    const progress = toProgressView(question.flashcardProgress, now)
    if (!progress.isDue && question.flashcardProgress?.dueAt) {
      if (
        !earliestFutureDue ||
        question.flashcardProgress.dueAt.getTime() < earliestFutureDue.getTime()
      ) {
        earliestFutureDue = question.flashcardProgress.dueAt
      }
    }

    allStudyCards.push({
      id: question.id,
      cardKind: 'quiz_question',
      deckId: quizSet.id,
      deckTitle: quizSet.title,
      front: projected.front,
      back: projected.back,
      hint: projected.hint,
      frontImageUrl: projected.frontImageUrl,
      backImageUrl: projected.backImageUrl,
      choiceOptions: projected.choiceOptions,
      shuffleChoiceOptions: projected.shuffleChoiceOptions,
      editHref: `/sets/${quizSet.id}/edit`,
      position: question.position,
      progress,
    })
  }

  const dueCards = allStudyCards.filter((card) => card.progress.isDue)
  const selectedCards = mode === 'due' ? dueCards : allStudyCards

  return {
    flashcardEnabled: quizSet.flashcardEnabled,
    session: {
      sourceKind: 'deck',
      deckId: quizSet.id,
      freeStudyHref: `/flashcards/quiz/${quizSet.id}/study?mode=free`,
      title: quizSet.title,
      subtitle: `${quizSet.folder.name} · Đồng bộ từ Trắc nghiệm`,
      backHref: `/flashcards/quiz/${quizSet.id}`,
      backLabel: 'Quay về bộ thẻ',
      mode,
      totalDeckCards: allStudyCards.length,
      dueCardsCount: dueCards.length,
      nextDueAt: earliestFutureDue ? earliestFutureDue.toISOString() : null,
      cards: selectedCards,
    },
  }
}

export async function getQuizFlashcardStudyData(
  quizSetId: string,
  mode: FlashcardStudyMode,
): Promise<{
  flashcardEnabled: boolean
  session: FlashcardStudySessionData
} | null> {
  return fetchQuizFlashcardStudyData(db, quizSetId, mode)
}
