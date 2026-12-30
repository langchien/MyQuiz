import { cache } from 'react'
import { getSidebarFolderTree } from '@/features/folders/queries'
import type { FlatFolderRow } from '@/features/folders/schemas'
import { getFolderAncestors } from '@/features/folders/tree'
import type { TagSummary } from '@/features/tags/schemas'
import { db, type PrismaDb } from '@/lib/prisma'
import { compareTags } from '@/lib/tag-utils'
import { isValidEditorUuid, type EditableQuestion, type EditableQuizSetData } from './schemas'

async function loadQuizSetWithQuestions(dbClient: PrismaDb, quizSetId: string) {
  return dbClient.orm.public.QuizSet.select(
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
        .include('attemptAnswers', (a) => a.count())
        .orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
    )
    .first({ id: quizSetId })
}

export async function fetchEditableQuizSet(
  dbClient: PrismaDb,
  quizSetId: string,
  flatFoldersOverride?: readonly FlatFolderRow[],
): Promise<EditableQuizSetData | null> {
  if (!isValidEditorUuid(quizSetId)) {
    return null
  }

  const [quizSet, flatFolders] = await Promise.all([
    loadQuizSetWithQuestions(dbClient, quizSetId),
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

  const questions: EditableQuestion[] = quizSet.questions.map((question) => ({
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
    attemptAnswerCount: question.attemptAnswers,
    options: question.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
      isCorrect: opt.isCorrect,
      explanation: opt.explanation,
      position: opt.position,
    })),
  }))

  return {
    quizSet: {
      id: quizSet.id,
      folderId: quizSet.folderId,
      title: quizSet.title,
      description: quizSet.description,
      createdAt: quizSet.createdAt.toISOString(),
      updatedAt: quizSet.updatedAt.toISOString(),
    },
    folder: {
      id: quizSet.folder.id,
      name: quizSet.folder.name,
    },
    ancestors,
    tags,
    questions,
  }
}

export const getEditableQuizSet = cache(
  async (quizSetId: string): Promise<EditableQuizSetData | null> => {
    if (!isValidEditorUuid(quizSetId)) {
      return null
    }

    const [quizSet, sidebarData] = await Promise.all([
      loadQuizSetWithQuestions(db, quizSetId),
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

    const questions: EditableQuestion[] = quizSet.questions.map((question) => ({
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
      attemptAnswerCount: question.attemptAnswers,
      options: question.options.map((opt) => ({
        id: opt.id,
        text: opt.text,
        isCorrect: opt.isCorrect,
        explanation: opt.explanation,
        position: opt.position,
      })),
    }))

    return {
      quizSet: {
        id: quizSet.id,
        folderId: quizSet.folderId,
        title: quizSet.title,
        description: quizSet.description,
        createdAt: quizSet.createdAt.toISOString(),
        updatedAt: quizSet.updatedAt.toISOString(),
      },
      folder: {
        id: quizSet.folder.id,
        name: quizSet.folder.name,
      },
      ancestors,
      tags,
      questions,
    }
  },
)
