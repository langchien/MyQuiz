import { cache } from 'react'
import { getSidebarFolderTree } from '@/features/folders/queries'
import type { FlatFolderRow, FolderTreeNode } from '@/features/folders/schemas'
import {
  findFolderNodeInTree,
  getFolderAncestors,
  getSubtreeFolderIds,
} from '@/features/folders/tree'
import type { TagSummary } from '@/features/tags/schemas'
import { db, type PrismaDb } from '@/lib/prisma'
import { compareTags } from '@/lib/tag-utils'
import {
  fetchOptInQuizDeckAggregate,
  fetchOptInQuizDueCount,
  fetchOptInQuizDueStudyCards,
} from './quiz-queries'
import {
  isValidFlashcardUuid,
  type DueFlashcardCountResult,
  type FlashcardDeckDetailData,
  type FlashcardDeckStats,
  type FlashcardDeckSummary,
  type FlashcardFolderChildSummary,
  type FlashcardFolderDetailData,
  type FlashcardItemData,
  type FlashcardOverviewData,
  type FlashcardRootFolderCard,
  type FlashcardStudyCard,
  type FlashcardStudyMode,
  type FlashcardStudySessionData,
  type FlashcardTagDetailData,
  type SupportedFlashcardStatus,
} from './schemas'
import { isCardDue, toProgressView } from './srs'

interface ProgressRow {
  flashcardId: string
  status: SupportedFlashcardStatus
  intervalDays: number
  streak: number
  reviewCount: number
  lapseCount: number
  dueAt: Date | null
  lastReviewedAt: Date | null
}

function summarizeDeckCards(
  cardIds: readonly string[],
  progressByCardId: ReadonlyMap<string, ProgressRow>,
  now: Date,
): FlashcardDeckStats {
  let dueCards = 0
  let newCards = 0
  let learningCards = 0
  let masteredCards = 0
  let earliestFutureDue: Date | null = null

  for (const cardId of cardIds) {
    const progress = progressByCardId.get(cardId)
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
    totalCards: cardIds.length,
    dueCards,
    newCards,
    learningCards,
    masteredCards,
    nextDueAt: earliestFutureDue ? earliestFutureDue.toISOString() : null,
  }
}

export async function fetchDueFlashcardCount(
  dbClient: PrismaDb,
  now: Date = new Date(),
): Promise<DueFlashcardCountResult> {
  try {
    const [cards, progresses, optInQuizDueCount] = await Promise.all([
      dbClient.orm.public.Flashcard.select('id').all(),
      dbClient.orm.public.FlashcardProgress.select('flashcardId', 'status', 'dueAt').all(),
      fetchOptInQuizDueCount(dbClient, now),
    ])

    const progressMap = new Map(progresses.map((p) => [p.flashcardId, p]))
    let dueCount = optInQuizDueCount
    for (const card of cards) {
      if (isCardDue(progressMap.get(card.id), now)) {
        dueCount += 1
      }
    }

    return { ok: true, dueCount }
  } catch {
    return { ok: false, dueCount: 0 }
  }
}

export const getDueFlashcardCount = cache(async (): Promise<DueFlashcardCountResult> =>
  fetchDueFlashcardCount(db),
)

export async function fetchFlashcardOverviewData(
  dbClient: PrismaDb,
  tree: readonly FolderTreeNode[],
  flatFolders: readonly FlatFolderRow[],
  now: Date = new Date(),
): Promise<FlashcardOverviewData> {
  try {
    const [decks, cards, progresses, optInQuiz] = await Promise.all([
      dbClient.orm.public.FlashcardDeck.select('id', 'folderId', 'title', 'description', 'updatedAt')
        .include('flashcardDeckTags', (dt) =>
          dt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
        )
        .orderBy([(d) => d.updatedAt.desc(), (d) => d.id.desc()])
        .all(),
      dbClient.orm.public.Flashcard.select('id', 'deckId').all(),
      dbClient.orm.public.FlashcardProgress.select(
        'flashcardId',
        'status',
        'intervalDays',
        'streak',
        'reviewCount',
        'lapseCount',
        'dueAt',
        'lastReviewedAt',
      ).all(),
      fetchOptInQuizDeckAggregate(dbClient, flatFolders, { now }),
    ])

    const progressByCardId = new Map(progresses.map((p) => [p.flashcardId, p]))
    const cardIdsByDeckId = new Map<string, string[]>()
    for (const card of cards) {
      const list = cardIdsByDeckId.get(card.deckId)
      if (list) list.push(card.id)
      else cardIdsByDeckId.set(card.deckId, [card.id])
    }

    let totalDue = optInQuiz.totalDue
    let totalMastered = optInQuiz.totalMastered
    const dueByFolderId = new Map<string, number>(optInQuiz.dueByFolderId)
    const deckCountByFolderId = new Map<string, number>(optInQuiz.deckCountByFolderId)
    const deckSummaries: FlashcardDeckSummary[] = [...optInQuiz.summaries]

    for (const deck of decks) {
      const deckCardIds = cardIdsByDeckId.get(deck.id) ?? []
      const stats = summarizeDeckCards(deckCardIds, progressByCardId, now)
      totalDue += stats.dueCards
      totalMastered += stats.masteredCards

      dueByFolderId.set(deck.folderId, (dueByFolderId.get(deck.folderId) ?? 0) + stats.dueCards)
      deckCountByFolderId.set(deck.folderId, (deckCountByFolderId.get(deck.folderId) ?? 0) + 1)

      const tags: TagSummary[] = []
      for (const link of deck.flashcardDeckTags) {
        if (link.tag) {
          tags.push({
            id: link.tag.id,
            name: link.tag.name,
            normalizedName: link.tag.normalizedName,
          })
        }
      }
      tags.sort(compareTags)

      const folderPath = getFolderAncestors(flatFolders, deck.folderId)
        .map((a) => a.name)
        .join(' / ')

      deckSummaries.push({
        id: deck.id,
        sourceKind: 'standalone',
        href: `/flashcards/${deck.id}`,
        folderId: deck.folderId,
        folderPath,
        title: deck.title,
        description: deck.description,
        cardCount: stats.totalCards,
        dueCount: stats.dueCards,
        masteredCount: stats.masteredCards,
        updatedAt: deck.updatedAt.toISOString(),
        tags,
      })
    }

    const rootFolders: FlashcardRootFolderCard[] = tree.map((rootNode) => {
      const subtreeIds = getSubtreeFolderIds(flatFolders, rootNode.id)
      let deckCount = 0
      let dueCount = 0
      for (const fid of subtreeIds) {
        deckCount += deckCountByFolderId.get(fid) ?? 0
        dueCount += dueByFolderId.get(fid) ?? 0
      }
      return {
        id: rootNode.id,
        name: rootNode.name,
        subfolderCount: Math.max(0, subtreeIds.length - 1),
        deckCount,
        dueCount,
      }
    })

    const recentDueDecks = deckSummaries
      .filter((d) => d.dueCount > 0)
      .sort((a, b) => b.dueCount - a.dueCount || b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 6)

    return {
      ok: true,
      totalDecks: decks.length + optInQuiz.summaries.length,
      totalCards: cards.length + optInQuiz.totalCards,
      dueCards: totalDue,
      masteredCards: totalMastered,
      rootFolders,
      recentDueDecks,
    }
  } catch (error) {
    return {
      ok: false,
      totalDecks: 0,
      totalCards: 0,
      dueCards: 0,
      masteredCards: 0,
      rootFolders: [],
      recentDueDecks: [],
      error:
        error instanceof Error ? error.message : 'Không thể tải dữ liệu Flashcard từ PostgreSQL.',
    }
  }
}

export const getFlashcardOverviewData = cache(async (): Promise<FlashcardOverviewData> => {
  const sidebarData = await getSidebarFolderTree()
  if (!sidebarData.ok) {
    return {
      ok: false,
      totalDecks: 0,
      totalCards: 0,
      dueCards: 0,
      masteredCards: 0,
      rootFolders: [],
      recentDueDecks: [],
      error: sidebarData.error,
    }
  }
  return fetchFlashcardOverviewData(db, sidebarData.tree, sidebarData.flatFolders)
})

export const getFlashcardFolderDetail = cache(
  async (folderId: string): Promise<FlashcardFolderDetailData | null> => {
    if (!isValidFlashcardUuid(folderId)) {
      return null
    }

    const now = new Date()
    const [folder, sidebarData] = await Promise.all([
      db.orm.public.Folder.select(
        'id',
        'name',
        'parentId',
        'position',
        'createdAt',
        'updatedAt',
      ).first({ id: folderId }),
      getSidebarFolderTree(),
    ])

    if (!folder) {
      return null
    }

    const ancestors = getFolderAncestors(sidebarData.flatFolders, folder.id)
    const folderNode = findFolderNodeInTree(sidebarData.tree, folder.id)
    const subtreeIds = getSubtreeFolderIds(sidebarData.flatFolders, folder.id)

    const subtreeIdSet = new Set(subtreeIds)
    const [subtreeDecks, optInQuiz] = await Promise.all([
      subtreeIds.length > 0
        ? db.orm.public.FlashcardDeck.where((d) => d.folderId.in(subtreeIds))
            .select('id', 'folderId', 'title', 'description', 'updatedAt')
            .include('flashcardDeckTags', (dt) =>
              dt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
            )
            .orderBy([(d) => d.updatedAt.desc(), (d) => d.id.desc()])
            .all()
        : Promise.resolve([]),
      fetchOptInQuizDeckAggregate(db, sidebarData.flatFolders, {
        folderIdsFilter: subtreeIdSet,
        now,
      }),
    ])

    const deckIds = subtreeDecks.map((d) => d.id)
    const cards =
      deckIds.length > 0
        ? await db.orm.public.Flashcard.where((c) => c.deckId.in(deckIds))
            .select('id', 'deckId')
            .all()
        : []

    const cardIds = cards.map((c) => c.id)
    const progresses =
      cardIds.length > 0
        ? await db.orm.public.FlashcardProgress.where((p) => p.flashcardId.in(cardIds))
            .select(
              'flashcardId',
              'status',
              'intervalDays',
              'streak',
              'reviewCount',
              'lapseCount',
              'dueAt',
              'lastReviewedAt',
            )
            .all()
        : []

    const progressByCardId = new Map(progresses.map((p) => [p.flashcardId, p]))
    const cardIdsByDeckId = new Map<string, string[]>()
    for (const c of cards) {
      const list = cardIdsByDeckId.get(c.deckId)
      if (list) list.push(c.id)
      else cardIdsByDeckId.set(c.deckId, [c.id])
    }

    const dueByFolderId = new Map<string, number>(optInQuiz.dueByFolderId)
    const deckCountByFolderId = new Map<string, number>(optInQuiz.deckCountByFolderId)
    let subtreeDueCount = optInQuiz.totalDue
    const directDecks: FlashcardDeckSummary[] = optInQuiz.summaries.filter(
      (d) => d.folderId === folder.id,
    )

    for (const deck of subtreeDecks) {
      const stats = summarizeDeckCards(cardIdsByDeckId.get(deck.id) ?? [], progressByCardId, now)
      subtreeDueCount += stats.dueCards
      dueByFolderId.set(deck.folderId, (dueByFolderId.get(deck.folderId) ?? 0) + stats.dueCards)
      deckCountByFolderId.set(deck.folderId, (deckCountByFolderId.get(deck.folderId) ?? 0) + 1)

      if (deck.folderId === folder.id) {
        const tags: TagSummary[] = []
        for (const link of deck.flashcardDeckTags) {
          if (link.tag) {
            tags.push({
              id: link.tag.id,
              name: link.tag.name,
              normalizedName: link.tag.normalizedName,
            })
          }
        }
        tags.sort(compareTags)

        directDecks.push({
          id: deck.id,
          sourceKind: 'standalone',
          href: `/flashcards/${deck.id}`,
          folderId: deck.folderId,
          title: deck.title,
          description: deck.description,
          cardCount: stats.totalCards,
          dueCount: stats.dueCards,
          masteredCount: stats.masteredCards,
          updatedAt: deck.updatedAt.toISOString(),
          tags,
        })
      }
    }

    directDecks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id))

    const children: FlashcardFolderChildSummary[] = (folderNode?.children ?? []).map((child) => {
      const childSubtreeIds = getSubtreeFolderIds(sidebarData.flatFolders, child.id)
      let totalDeckCount = 0
      let totalDueCount = 0
      for (const fid of childSubtreeIds) {
        totalDeckCount += deckCountByFolderId.get(fid) ?? 0
        totalDueCount += dueByFolderId.get(fid) ?? 0
      }
      return {
        id: child.id,
        name: child.name,
        parentId: child.parentId,
        position: child.position,
        directSubfolderCount: child.children.length,
        directDeckCount: deckCountByFolderId.get(child.id) ?? 0,
        totalSubfolderCount: Math.max(0, childSubtreeIds.length - 1),
        totalDeckCount,
        totalDueCount,
      }
    })

    return {
      folder: {
        id: folder.id,
        name: folder.name,
        parentId: folder.parentId,
        position: folder.position,
        createdAt: folder.createdAt.toISOString(),
        updatedAt: folder.updatedAt.toISOString(),
      },
      ancestors,
      children,
      decks: directDecks,
      subtreeDueCount,
      subtreeDeckCount: subtreeDecks.length + optInQuiz.summaries.length,
      subtreeCardCount: cards.length + optInQuiz.totalCards,
    }
  },
)

export const getFlashcardTagDetail = cache(
  async (tagId: string): Promise<FlashcardTagDetailData | null> => {
    if (!isValidFlashcardUuid(tagId)) {
      return null
    }

    const now = new Date()
    const [tag, sidebarData] = await Promise.all([
      db.orm.public.Tag.select('id', 'name', 'normalizedName', 'createdAt', 'updatedAt')
        .include('flashcardDeckTags', (dt) =>
          dt.select('deckId', 'tagId').include('deck', (d) =>
            d
              .select('id', 'folderId', 'title', 'description', 'updatedAt')
              .include('flashcardDeckTags', (subDt) =>
                subDt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
              ),
          ),
        )
        .first({ id: tagId }),
      getSidebarFolderTree(),
    ])

    if (!tag) {
      return null
    }

    const optInQuiz = await fetchOptInQuizDeckAggregate(db, sidebarData.flatFolders, {
      tagIdFilter: tag.id,
      now,
    })

    const matchedDecks = tag.flashcardDeckTags
      .map((link) => link.deck)
      .filter((d): d is NonNullable<typeof d> => Boolean(d))

    const deckIds = matchedDecks.map((d) => d.id)
    const cards =
      deckIds.length > 0
        ? await db.orm.public.Flashcard.where((c) => c.deckId.in(deckIds))
            .select('id', 'deckId')
            .all()
        : []

    const cardIds = cards.map((c) => c.id)
    const progresses =
      cardIds.length > 0
        ? await db.orm.public.FlashcardProgress.where((p) => p.flashcardId.in(cardIds))
            .select(
              'flashcardId',
              'status',
              'intervalDays',
              'streak',
              'reviewCount',
              'lapseCount',
              'dueAt',
              'lastReviewedAt',
            )
            .all()
        : []

    const progressByCardId = new Map(progresses.map((p) => [p.flashcardId, p]))
    const cardIdsByDeckId = new Map<string, string[]>()
    for (const c of cards) {
      const list = cardIdsByDeckId.get(c.deckId)
      if (list) list.push(c.id)
      else cardIdsByDeckId.set(c.deckId, [c.id])
    }

    let totalDue = optInQuiz.totalDue
    const standaloneDecks: FlashcardDeckSummary[] = matchedDecks.map((deck) => {
      const stats = summarizeDeckCards(cardIdsByDeckId.get(deck.id) ?? [], progressByCardId, now)
      totalDue += stats.dueCards

      const folderPath = getFolderAncestors(sidebarData.flatFolders, deck.folderId)
        .map((a) => a.name)
        .join(' / ')

      const tags: TagSummary[] = []
      for (const subLink of deck.flashcardDeckTags) {
        if (subLink.tag) {
          tags.push({
            id: subLink.tag.id,
            name: subLink.tag.name,
            normalizedName: subLink.tag.normalizedName,
          })
        }
      }
      tags.sort(compareTags)

      return {
        id: deck.id,
        sourceKind: 'standalone',
        href: `/flashcards/${deck.id}`,
        folderId: deck.folderId,
        folderPath,
        title: deck.title,
        description: deck.description,
        cardCount: stats.totalCards,
        dueCount: stats.dueCards,
        masteredCount: stats.masteredCards,
        updatedAt: deck.updatedAt.toISOString(),
        tags,
      }
    })

    const decks: FlashcardDeckSummary[] = [...standaloneDecks, ...optInQuiz.summaries]
    decks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id))

    return {
      tag: {
        id: tag.id,
        name: tag.name,
        normalizedName: tag.normalizedName,
        deckCount: decks.length,
        dueCount: totalDue,
        createdAt: tag.createdAt.toISOString(),
        updatedAt: tag.updatedAt.toISOString(),
      },
      decks,
    }
  },
)

export async function fetchFlashcardDeckDetail(
  dbClient: PrismaDb,
  deckId: string,
  flatFoldersOverride?: readonly FlatFolderRow[],
  now: Date = new Date(),
): Promise<FlashcardDeckDetailData | null> {
  if (!isValidFlashcardUuid(deckId)) {
    return null
  }

  const [deck, flatFolders] = await Promise.all([
    dbClient.orm.public.FlashcardDeck.select(
      'id',
      'folderId',
      'title',
      'description',
      'createdAt',
      'updatedAt',
    )
      .include('folder', (f) => f.select('id', 'name'))
      .include('flashcardDeckTags', (dt) =>
        dt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
      )
      .include('cards', (c) =>
        c
          .select(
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
          .include('progress', (p) =>
            p.select(
              'flashcardId',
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
      .first({ id: deckId }),
    flatFoldersOverride !== undefined
      ? Promise.resolve(flatFoldersOverride)
      : dbClient.orm.public.Folder.select('id', 'name', 'parentId', 'position').all(),
  ])

  if (!deck || !deck.folder) {
    return null
  }

  const ancestors = getFolderAncestors(flatFolders, deck.folderId)
  const tags: TagSummary[] = []
  for (const link of deck.flashcardDeckTags) {
    if (link.tag) {
      tags.push({
        id: link.tag.id,
        name: link.tag.name,
        normalizedName: link.tag.normalizedName,
      })
    }
  }
  tags.sort(compareTags)

  const progressByCardId = new Map<string, ProgressRow>()
  const cards: FlashcardItemData[] = deck.cards.map((card) => {
    if (card.progress) {
      progressByCardId.set(card.id, card.progress)
    }
    return {
      id: card.id,
      deckId: card.deckId,
      front: card.front,
      back: card.back,
      hint: card.hint,
      frontImageUrl: card.frontImageUrl,
      backImageUrl: card.backImageUrl,
      position: card.position,
      createdAt: card.createdAt.toISOString(),
      updatedAt: card.updatedAt.toISOString(),
      progress: toProgressView(card.progress, now),
    }
  })

  const stats = summarizeDeckCards(
    cards.map((c) => c.id),
    progressByCardId,
    now,
  )

  return {
    deck: {
      id: deck.id,
      folderId: deck.folderId,
      title: deck.title,
      description: deck.description,
      createdAt: deck.createdAt.toISOString(),
      updatedAt: deck.updatedAt.toISOString(),
    },
    folder: {
      id: deck.folder.id,
      name: deck.folder.name,
    },
    ancestors,
    tags,
    stats,
    cards,
  }
}

export const getFlashcardDeckDetail = cache(
  async (deckId: string): Promise<FlashcardDeckDetailData | null> => {
    if (!isValidFlashcardUuid(deckId)) {
      return null
    }
    const sidebarData = await getSidebarFolderTree()
    return fetchFlashcardDeckDetail(db, deckId, sidebarData.flatFolders)
  },
)

export async function getFlashcardDeckStudyData(
  deckId: string,
  mode: FlashcardStudyMode,
): Promise<FlashcardStudySessionData | null> {
  const detail = await getFlashcardDeckDetail(deckId)
  if (!detail) {
    return null
  }

  const allStudyCards: FlashcardStudyCard[] = detail.cards.map((card) => ({
    id: card.id,
    cardKind: 'standalone',
    deckId: detail.deck.id,
    deckTitle: detail.deck.title,
    front: card.front,
    back: card.back,
    hint: card.hint,
    frontImageUrl: card.frontImageUrl,
    backImageUrl: card.backImageUrl,
    position: card.position,
    progress: card.progress,
  }))

  const dueCards = allStudyCards.filter((card) => card.progress.isDue)
  const selectedCards = mode === 'due' ? dueCards : allStudyCards

  return {
    sourceKind: 'deck',
    deckId: detail.deck.id,
    freeStudyHref: `/flashcards/${detail.deck.id}/study?mode=free`,
    title: detail.deck.title,
    subtitle: detail.folder.name,
    backHref: `/flashcards/${detail.deck.id}`,
    backLabel: 'Quay về bộ thẻ',
    mode,
    totalDeckCards: allStudyCards.length,
    dueCardsCount: dueCards.length,
    nextDueAt: detail.stats.nextDueAt,
    cards: selectedCards,
  }
}

export async function getAggregateDueStudyData(params: {
  folderId?: string | null
  tagId?: string | null
}): Promise<FlashcardStudySessionData | null> {
  const now = new Date()
  const sidebarData = await getSidebarFolderTree()
  const folderId =
    params.folderId && isValidFlashcardUuid(params.folderId) ? params.folderId : null
  const tagId = params.tagId && isValidFlashcardUuid(params.tagId) ? params.tagId : null

  let sourceKind: FlashcardStudySessionData['sourceKind'] = 'all_due'
  let title = 'Ôn thẻ đến hạn — Toàn bộ Flashcard'
  let subtitle: string | null = null
  let backHref = '/flashcards'
  let backLabel = 'Quay về Flashcard'
  let targetDeckRows: Array<{ id: string; title: string; folderId: string }> = []

  let folderIdsFilter: ReadonlySet<string> | null = null
  let tagIdFilter: string | null = null

  if (folderId) {
    const folder = sidebarData.flatFolders.find((f) => f.id === folderId)
    if (!folder) return null
    const subtreeIds = getSubtreeFolderIds(sidebarData.flatFolders, folderId)
    folderIdsFilter = new Set(subtreeIds)
    sourceKind = 'folder_due'
    title = `Ôn thẻ đến hạn — ${folder.name}`
    subtitle = 'Gồm toàn bộ thư mục con'
    backHref = `/flashcards/folders/${folder.id}`
    backLabel = `Quay về ${folder.name}`
    targetDeckRows =
      subtreeIds.length > 0
        ? await db.orm.public.FlashcardDeck.where((d) => d.folderId.in(subtreeIds))
            .select('id', 'title', 'folderId')
            .orderBy([(d) => d.title.asc(), (d) => d.id.asc()])
            .all()
        : []
  } else if (tagId) {
    const tag = await db.orm.public.Tag.select('id', 'name')
      .include('flashcardDeckTags', (dt) =>
        dt.select('deckId').include('deck', (d) => d.select('id', 'title', 'folderId')),
      )
      .first({ id: tagId })
    if (!tag) return null
    tagIdFilter = tag.id
    sourceKind = 'tag_due'
    title = `Ôn thẻ đến hạn — #${tag.name}`
    subtitle = 'Tất cả bộ thẻ mang Tag này'
    backHref = `/flashcards/tags/${tag.id}`
    backLabel = `Quay về #${tag.name}`
    targetDeckRows = tag.flashcardDeckTags
      .map((l) => l.deck)
      .filter((d): d is NonNullable<typeof d> => Boolean(d))
  } else {
    targetDeckRows = await db.orm.public.FlashcardDeck.select('id', 'title', 'folderId')
      .orderBy([(d) => d.updatedAt.desc(), (d) => d.id.desc()])
      .all()
  }

  const [standaloneCards, optInQuizDue] = await Promise.all([
    targetDeckRows.length > 0
      ? db.orm.public.Flashcard.where((c) => c.deckId.in(targetDeckRows.map((d) => d.id)))
          .select('id', 'deckId', 'front', 'back', 'hint', 'frontImageUrl', 'backImageUrl', 'position')
          .include('progress', (p) =>
            p.select(
              'flashcardId',
              'status',
              'intervalDays',
              'streak',
              'reviewCount',
              'lapseCount',
              'dueAt',
              'lastReviewedAt',
            ),
          )
          .orderBy([(c) => c.deckId.asc(), (c) => c.position.asc(), (c) => c.id.asc()])
          .all()
      : Promise.resolve([]),
    fetchOptInQuizDueStudyCards(db, { folderIdsFilter, tagIdFilter, now }),
  ])

  const totalCards = standaloneCards.length + optInQuizDue.totalCards
  if (totalCards === 0) {
    return {
      sourceKind,
      deckId: null,
      title,
      subtitle,
      backHref,
      backLabel,
      mode: 'due',
      totalDeckCards: 0,
      dueCardsCount: 0,
      nextDueAt: null,
      cards: [],
    }
  }

  const deckTitleMap = new Map(targetDeckRows.map((d) => [d.id, d.title]))
  let earliestFutureDue: Date | null = optInQuizDue.earliestFutureDue
  const dueStudyCards: FlashcardStudyCard[] = []

  for (const card of standaloneCards) {
    const view = toProgressView(card.progress, now)
    if (view.isDue) {
      dueStudyCards.push({
        id: card.id,
        cardKind: 'standalone',
        deckId: card.deckId,
        deckTitle: deckTitleMap.get(card.deckId) ?? 'Bộ thẻ Flashcard',
        front: card.front,
        back: card.back,
        hint: card.hint,
        frontImageUrl: card.frontImageUrl,
        backImageUrl: card.backImageUrl,
        position: card.position,
        progress: view,
      })
    } else if (card.progress?.dueAt) {
      if (!earliestFutureDue || card.progress.dueAt.getTime() < earliestFutureDue.getTime()) {
        earliestFutureDue = card.progress.dueAt
      }
    }
  }

  dueStudyCards.push(...optInQuizDue.dueStudyCards)

  return {
    sourceKind,
    deckId: null,
    title,
    subtitle,
    backHref,
    backLabel,
    mode: 'due',
    totalDeckCards: totalCards,
    dueCardsCount: dueStudyCards.length,
    nextDueAt: earliestFutureDue ? earliestFutureDue.toISOString() : null,
    cards: dueStudyCards,
  }
}
