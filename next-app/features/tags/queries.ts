import { cache } from 'react'
import { getSidebarFolderTree } from '@/features/folders/queries'
import type { FlatFolderRow } from '@/features/folders/schemas'
import { getFolderAncestors } from '@/features/folders/tree'
import { db, type PrismaDb } from '@/lib/prisma'
import { compareTags } from '@/lib/tag-utils'
import {
  isValidTagUuid,
  type SidebarTagData,
  type SidebarTagItem,
  type TagDetailData,
  type TagSummary,
  type TaggedQuizSetItem,
} from './schemas'

export async function fetchSidebarTags(dbClient: PrismaDb): Promise<SidebarTagData> {
  try {
    const [rows, enabledQuizSets] = await Promise.all([
      dbClient.orm.public.Tag.select('id', 'name', 'normalizedName')
        .include('quizSetTags', (qt) => qt.count())
        .include('flashcardDeckTags', (dt) => dt.count())
        .all(),
      dbClient.orm.public.QuizSet.where({ flashcardEnabled: true })
        .select('id')
        .include('quizSetTags', (qt) => qt.select('tagId'))
        .all(),
    ])

    const optInQuizCountByTagId = new Map<string, number>()
    for (const set of enabledQuizSets) {
      for (const link of set.quizSetTags) {
        optInQuizCountByTagId.set(link.tagId, (optInQuizCountByTagId.get(link.tagId) ?? 0) + 1)
      }
    }

    const tags: SidebarTagItem[] = rows
      .map((row) => ({
        id: row.id,
        name: row.name,
        normalizedName: row.normalizedName,
        quizSetCount: row.quizSetTags,
        flashcardDeckCount: row.flashcardDeckTags + (optInQuizCountByTagId.get(row.id) ?? 0),
      }))
      .sort(compareTags)

    return {
      ok: true,
      tags,
      totalTags: tags.length,
    }
  } catch (error) {
    return {
      ok: false,
      tags: [],
      totalTags: 0,
      error: error instanceof Error ? error.message : 'Không thể tải danh sách Tag từ PostgreSQL.',
    }
  }
}

export const getSidebarTags = cache(async (): Promise<SidebarTagData> => fetchSidebarTags(db))

export async function fetchTagDetail(
  dbClient: PrismaDb,
  tagId: string,
  flatFoldersOverride?: readonly FlatFolderRow[],
): Promise<TagDetailData | null> {
  if (!isValidTagUuid(tagId)) {
    return null
  }

  const [tag, flatFolders] = await Promise.all([
    dbClient.orm.public.Tag.select('id', 'name', 'normalizedName', 'createdAt', 'updatedAt')
      .include('quizSetTags', (qt) =>
        qt.select('quizSetId', 'tagId').include('quizSet', (s) =>
          s
            .select('id', 'folderId', 'title', 'description', 'updatedAt')
            .include('questions', (q) => q.count())
            .include('quizSetTags', (subQt) =>
              subQt.select('tagId').include('tag', (t) => t.select('id', 'name', 'normalizedName')),
            ),
        ),
      )
      .first({ id: tagId }),
    flatFoldersOverride !== undefined
      ? Promise.resolve(flatFoldersOverride)
      : dbClient.orm.public.Folder.select('id', 'name', 'parentId', 'position').all(),
  ])

  if (!tag) {
    return null
  }

  const quizSets: TaggedQuizSetItem[] = []

  for (const link of tag.quizSetTags) {
    const quizSet = link.quizSet
    if (!quizSet) {
      continue
    }

    const ancestors = getFolderAncestors(flatFolders, quizSet.folderId)
    const folderPath = ancestors.map((item) => item.name).join(' / ')

    const tags: TagSummary[] = []
    for (const subLink of quizSet.quizSetTags) {
      if (subLink.tag) {
        tags.push({
          id: subLink.tag.id,
          name: subLink.tag.name,
          normalizedName: subLink.tag.normalizedName,
        })
      }
    }
    tags.sort(compareTags)

    quizSets.push({
      id: quizSet.id,
      folderId: quizSet.folderId,
      folderPath,
      title: quizSet.title,
      description: quizSet.description,
      questionCount: quizSet.questions,
      updatedAt: quizSet.updatedAt.toISOString(),
      tags,
    })
  }

  quizSets.sort((a, b) => {
    const timeDiff = new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    if (timeDiff !== 0) {
      return timeDiff
    }
    return b.id.localeCompare(a.id)
  })

  return {
    tag: {
      id: tag.id,
      name: tag.name,
      normalizedName: tag.normalizedName,
      quizSetCount: quizSets.length,
      createdAt: tag.createdAt.toISOString(),
      updatedAt: tag.updatedAt.toISOString(),
    },
    quizSets,
  }
}

export const getTagDetail = cache(async (tagId: string): Promise<TagDetailData | null> => {
  if (!isValidTagUuid(tagId)) {
    return null
  }
  const sidebarData = await getSidebarFolderTree()
  return fetchTagDetail(db, tagId, sidebarData.flatFolders)
})
