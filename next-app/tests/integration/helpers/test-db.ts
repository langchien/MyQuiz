import 'dotenv/config'
import { all } from '@prisma/orm-postgres/orm-client'
import { createDbClient, type PrismaDb } from '../../../lib/prisma'

export function resolveTestDatabaseUrl(): string {
  const testUrl = process.env['TEST_DATABASE_URL']
  if (!testUrl || testUrl.trim().length === 0) {
    throw new Error(
      'Thiếu biến môi trường TEST_DATABASE_URL. Hãy cấu hình TEST_DATABASE_URL trỏ tới database test riêng (ví dụ gemini_quiz_test).',
    )
  }

  const devUrl = process.env['DATABASE_URL']
  const isCi = Boolean(process.env['CI'] && process.env['CI'] !== 'false')
  if (!isCi && devUrl && testUrl === devUrl) {
    throw new Error(
      'An toàn dữ liệu: TEST_DATABASE_URL không được trùng với DATABASE_URL trên máy local. Hãy trỏ TEST_DATABASE_URL sang database test riêng (gemini_quiz_test).',
    )
  }

  return testUrl
}

export function createTestDb(): PrismaDb {
  return createDbClient(resolveTestDatabaseUrl())
}

export async function resetTestDatabase(testDb: PrismaDb): Promise<void> {
  await testDb.transaction(async (tx) => {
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
