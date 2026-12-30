import { cache } from 'react'
import { db, type PrismaDb } from '@/lib/prisma'
import {
  isValidQuizUuid,
  type PracticeOption,
  type PracticeQuestion,
  type PracticeQuizData,
} from './schemas'

export async function fetchPracticeQuizSet(
  dbClient: PrismaDb,
  quizSetId: string,
): Promise<PracticeQuizData | null> {
  if (!isValidQuizUuid(quizSetId)) {
    return null
  }

  const quizSet = await dbClient.orm.public.QuizSet.select('id', 'folderId', 'title', 'description')
    .include('folder', (f) => f.select('id', 'name'))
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

  if (!quizSet || !quizSet.folder) {
    return null
  }

  const questions: PracticeQuestion[] = []
  let skippedInvalidQuestionCount = 0

  for (const question of quizSet.questions) {
    const correctCount = question.options.reduce(
      (count, option) => (option.isCorrect ? count + 1 : count),
      0,
    )
    const isValidSingleChoice =
      question.type === 'SINGLE_CHOICE' && question.options.length >= 2 && correctCount === 1

    if (!isValidSingleChoice) {
      skippedInvalidQuestionCount += 1
      continue
    }

    const options: PracticeOption[] = question.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
      isCorrect: opt.isCorrect,
      explanation: opt.explanation,
      position: opt.position,
    }))

    questions.push({
      id: question.id,
      type: 'SINGLE_CHOICE',
      content: question.content,
      hint: question.hint,
      explanation: question.explanation,
      imageUrl: question.imageUrl,
      explanationImageUrl: question.explanationImageUrl,
      position: question.position,
      options,
    })
  }

  return {
    sourceType: 'QUIZ_SET',
    quizSetId: quizSet.id,
    title: quizSet.title,
    description: quizSet.description,
    folderId: quizSet.folder.id,
    folderName: quizSet.folder.name,
    backHref: `/sets/${quizSet.id}`,
    questions,
    skippedInvalidQuestionCount,
  }
}

export const getPracticeQuizSet = cache(async (quizSetId: string) =>
  fetchPracticeQuizSet(db, quizSetId),
)
