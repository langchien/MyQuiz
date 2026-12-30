import { all } from '@prisma/orm-postgres/orm-client'
import type { PrismaDb } from '../../lib/prisma'

export async function resetE2eDatabase(db: PrismaDb): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.orm.public.QuestionFlashcardProgress.where(all()).deleteAll()
    await tx.orm.public.FlashcardProgress.where(all()).deleteAll()
    await tx.orm.public.Flashcard.where(all()).deleteAll()
    await tx.orm.public.FlashcardDeckTag.where(all()).deleteAll()
    await tx.orm.public.FlashcardDeck.where(all()).deleteAll()
    await tx.orm.public.MistakeRecord.where(all()).deleteAll()
    await tx.orm.public.AttemptAnswer.where(all()).deleteAll()
    await tx.orm.public.QuizAttempt.where(all()).deleteAll()
    await tx.orm.public.QuizSetTag.where(all()).deleteAll()
    await tx.orm.public.Tag.where(all()).deleteAll()
    await tx.orm.public.QuestionOption.where(all()).deleteAll()
    await tx.orm.public.Question.where(all()).deleteAll()
    await tx.orm.public.QuizSet.where(all()).deleteAll()
    await tx.orm.public.Folder.where(all()).updateAll({ parentId: null })
    await tx.orm.public.Folder.where(all()).deleteAll()
  })
}
