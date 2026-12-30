import type { PrismaDb } from '@/lib/prisma'
import { uuidSchema } from './schemas'

export async function fetchQuizAttemptById(dbClient: PrismaDb, attemptId: string) {
  const parsed = uuidSchema.safeParse(attemptId)
  if (!parsed.success) {
    return null
  }

  return dbClient.orm.public.QuizAttempt.include('answers', (a) =>
    a.orderBy((item) => item.answeredAt.asc()),
  ).first({ id: parsed.data })
}

export async function fetchRecentQuizSetAttempts(
  dbClient: PrismaDb,
  quizSetId: string,
  limit = 20,
) {
  const parsed = uuidSchema.safeParse(quizSetId)
  if (!parsed.success || !Number.isFinite(limit) || limit <= 0) {
    return []
  }

  const safeLimit = Math.min(100, Math.floor(limit))

  return dbClient.orm.public.QuizAttempt.where({ quizSetId: parsed.data })
    .orderBy([(a) => a.completedAt.desc(), (a) => a.id.desc()])
    .limit(safeLimit)
    .all()
}
