import { cache } from 'react'
import type { TagSummary } from '@/features/tags/schemas'
import { db } from '@/lib/prisma'
import { compareTags } from '@/lib/tag-utils'
import {
  isValidFolderUuid,
  type FlatFolderRow,
  type FolderChildSummary,
  type FolderDetailData,
  type QuizSetDetailData,
  type SidebarFlashcardDeckItem,
  type SidebarFolderData,
  type SidebarQuizSetItem,
} from './schemas'
import {
  buildFolderTree,
  computeSubtreeStats,
  findFolderNodeInTree,
  getFolderAncestors,
} from './tree'

export const getSidebarFolderTree = cache(async (): Promise<SidebarFolderData> => {
  try {
    const [folderRows, quizSetRows, deckRows] = await Promise.all([
      db.orm.public.Folder.select('id', 'name', 'parentId', 'position')
        .orderBy([(f) => f.position.asc(), (f) => f.name.asc(), (f) => f.id.asc()])
        .all(),
      db.orm.public.QuizSet.select('id', 'folderId', 'title', 'flashcardEnabled', 'updatedAt')
        .orderBy([(s) => s.title.asc(), (s) => s.id.asc()])
        .all(),
      db.orm.public.FlashcardDeck.select('id', 'folderId', 'title', 'updatedAt')
        .orderBy([(d) => d.title.asc(), (d) => d.id.asc()])
        .all(),
    ])

    const flatFolders: FlatFolderRow[] = folderRows.map((f) => ({
      id: f.id,
      name: f.name,
      parentId: f.parentId,
      position: f.position,
    }))

    const quizSets: SidebarQuizSetItem[] = quizSetRows.map((s) => ({
      id: s.id,
      folderId: s.folderId,
      title: s.title,
      updatedAt: s.updatedAt.toISOString(),
    }))

    const flashcardDecks: SidebarFlashcardDeckItem[] = [
      ...deckRows.map((d) => ({
        id: d.id,
        folderId: d.folderId,
        title: d.title,
        updatedAt: d.updatedAt.toISOString(),
        sourceKind: 'standalone' as const,
      })),
      ...quizSetRows
        .filter((s) => s.flashcardEnabled)
        .map((s) => ({
          id: s.id,
          folderId: s.folderId,
          title: s.title,
          updatedAt: s.updatedAt.toISOString(),
          sourceKind: 'quiz_set' as const,
        })),
    ]

    const tree = buildFolderTree(flatFolders, quizSets, flashcardDecks)

    return {
      ok: true,
      tree,
      flatFolders,
      totalFolders: flatFolders.length,
      totalQuizSets: quizSets.length,
      totalFlashcardDecks: flashcardDecks.length,
    }
  } catch (error) {
    return {
      ok: false,
      tree: [],
      flatFolders: [],
      totalFolders: 0,
      totalQuizSets: 0,
      totalFlashcardDecks: 0,
      error:
        error instanceof Error ? error.message : 'Không thể tải danh sách thư mục từ PostgreSQL.',
    }
  }
})

export const getFolderDetail = cache(async (folderId: string): Promise<FolderDetailData | null> => {
  if (!isValidFolderUuid(folderId)) {
    return null
  }

  const [folder, sidebarData, quizSets] = await Promise.all([
    db.orm.public.Folder.select(
      'id',
      'name',
      'parentId',
      'position',
      'createdAt',
      'updatedAt',
    ).first({
      id: folderId,
    }),
    getSidebarFolderTree(),
    db.orm.public.QuizSet.where({ folderId })
      .select('id', 'folderId', 'title', 'description', 'updatedAt')
      .include('questions', (q) => q.count())
      .include('quizSetTags', (qt) =>
        qt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
      )
      .orderBy([(s) => s.updatedAt.desc(), (s) => s.id.desc()])
      .all(),
  ])

  if (!folder) {
    return null
  }

  const ancestors = getFolderAncestors(sidebarData.flatFolders, folder.id)
  const folderNode = findFolderNodeInTree(sidebarData.tree, folder.id)

  const subtreeStats = folderNode
    ? computeSubtreeStats(folderNode)
    : {
        subfolderCount: 0,
        quizSetCount: quizSets.length,
        directSubfolderCount: 0,
        directQuizSetCount: quizSets.length,
        flashcardDeckCount: 0,
        directFlashcardDeckCount: 0,
      }

  const children: FolderChildSummary[] = (folderNode?.children ?? []).map((child) => {
    const childStats = computeSubtreeStats(child)
    return {
      id: child.id,
      name: child.name,
      parentId: child.parentId,
      position: child.position,
      directSubfolderCount: childStats.directSubfolderCount,
      directQuizSetCount: childStats.directQuizSetCount,
      directFlashcardDeckCount: childStats.directFlashcardDeckCount,
      totalSubfolderCount: childStats.subfolderCount,
      totalQuizSetCount: childStats.quizSetCount,
      totalFlashcardDeckCount: childStats.flashcardDeckCount,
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
    quizSets: quizSets.map((set) => {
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

      return {
        id: set.id,
        folderId: set.folderId,
        title: set.title,
        description: set.description,
        questionCount: set.questions,
        updatedAt: set.updatedAt.toISOString(),
        tags,
      }
    }),
    subtreeStats,
  }
})

export const getQuizSetDetail = cache(
  async (quizSetId: string): Promise<QuizSetDetailData | null> => {
    if (!isValidFolderUuid(quizSetId)) {
      return null
    }

    const [quizSet, sidebarData] = await Promise.all([
      db.orm.public.QuizSet.select(
        'id',
        'folderId',
        'title',
        'description',
        'createdAt',
        'updatedAt',
      )
        .include('folder', (f) => f.select('id', 'name'))
        .include('quizSetTags', (qt) =>
          qt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
        )
        .include('questions', (q) =>
          q
            .select('id', 'position', 'type', 'content', 'hint', 'imageUrl', 'explanationImageUrl')
            .include('options', (o) => o.count())
            .orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
        )
        .first({ id: quizSetId }),
      getSidebarFolderTree(),
    ])

    if (!quizSet || !quizSet.folder) {
      return null
    }

    const ancestors = getFolderAncestors(sidebarData.flatFolders, quizSet.folderId)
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

    return {
      quizSet: {
        id: quizSet.id,
        folderId: quizSet.folderId,
        title: quizSet.title,
        description: quizSet.description,
        questionCount: quizSet.questions.length,
        createdAt: quizSet.createdAt.toISOString(),
        updatedAt: quizSet.updatedAt.toISOString(),
      },
      folder: {
        id: quizSet.folder.id,
        name: quizSet.folder.name,
      },
      ancestors,
      tags,
      questions: quizSet.questions.map((q) => ({
        id: q.id,
        position: q.position,
        type: q.type,
        content: q.content,
        hasHint: Boolean(q.hint && q.hint.trim().length > 0),
        hasImage: Boolean(q.imageUrl || q.explanationImageUrl),
        imageUrl: q.imageUrl,
        explanationImageUrl: q.explanationImageUrl,
        optionCount: q.options,
      })),
    }
  },
)
