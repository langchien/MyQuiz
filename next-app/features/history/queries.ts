import { cache } from 'react'
import type { FlatFolderRow } from '@/features/folders/schemas'
import { getFolderAncestors } from '@/features/folders/tree'
import { fetchActiveMistakeCount } from '@/features/mistakes/queries'
import { db, type PrismaDb } from '@/lib/prisma'
import {
  DEFAULT_RECENT_ATTEMPTS_LIMIT,
  DEFAULT_STATS_TIMEZONE,
  uuidSchema,
  type AttemptsBySource,
  type LearningStatsData,
  type RecentAttemptItem,
  type StatsOverviewSummary,
  type StatsTimeRange,
} from './schemas'
import {
  buildDailyActivitySeries,
  computeOutcomeBreakdown,
  getDailyChartWindowDays,
  rankWeakQuizSets,
  rankWeakTags,
  resolveDailyWindowCutoff,
  resolveTimeRangeCutoff,
  type ActiveMistakeQuizSetInfo,
  type ActiveMistakeTagInfo,
  type RawQuizSetAnswerAgg,
  type RawTagAnswerAgg,
} from './stats-logic'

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

export interface FetchLearningStatsOptions {
  range?: StatsTimeRange
  now?: Date
  timeZone?: string
  recentLimit?: number
}

function createEmptyOverview(): StatsOverviewSummary {
  return {
    totalAttempts: 0,
    attemptsBySource: { QUIZ_SET: 0, CUSTOM_PRACTICE: 0, MISTAKE_REVIEW: 0 },
    totalQuestionsAnswered: 0,
    correctWithoutHintCount: 0,
    correctWithHintCount: 0,
    wrongCount: 0,
    accuracyPercent: 0,
    independentAccuracyPercent: 0,
    hintRatePercent: 0,
    wrongRatePercent: 0,
    struggleRatePercent: 0,
    activeMistakeCount: 0,
    resolvedMistakeCount: 0,
    activeStudyDays: 0,
    lastPracticedAtIso: null,
  }
}

async function queryQuizSetWeaknessAgg(
  dbClient: PrismaDb,
  since: Date | null,
): Promise<RawQuizSetAnswerAgg[]> {
  const rowSpec = {
    quiz_set_id: 'pg/uuid@1',
    quiz_set_title: 'pg/text@1',
    folder_id: 'pg/uuid@1',
    total_answered: 'pg/int4@1',
    correct_without_hint_count: 'pg/int4@1',
    correct_with_hint_count: 'pg/int4@1',
    wrong_count: 'pg/int4@1',
    last_practiced_at: { codecId: 'pg/timestamptz-date@1', nullable: true },
  } as const

  const plan = since
    ? dbClient.raw.sql`
        SELECT
          qs.id AS quiz_set_id,
          qs.title AS quiz_set_title,
          qs.folder_id AS folder_id,
          COUNT(aa.id)::int4 AS total_answered,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = true AND aa.used_hint = false)::int4 AS correct_without_hint_count,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = true AND aa.used_hint = true)::int4 AS correct_with_hint_count,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = false)::int4 AS wrong_count,
          MAX(qa.completed_at) AS last_practiced_at
        FROM attempt_answers aa
        INNER JOIN quiz_attempts qa ON qa.id = aa.attempt_id
        LEFT JOIN questions q ON q.id = aa.question_id
        INNER JOIN quiz_sets qs ON qs.id = COALESCE(q.quiz_set_id, qa.quiz_set_id)
        WHERE qa.completed_at >= CAST(${since.toISOString()} AS timestamptz)
        GROUP BY qs.id, qs.title, qs.folder_id
      `
        .returnsRow(rowSpec)
        .build()
    : dbClient.raw.sql`
        SELECT
          qs.id AS quiz_set_id,
          qs.title AS quiz_set_title,
          qs.folder_id AS folder_id,
          COUNT(aa.id)::int4 AS total_answered,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = true AND aa.used_hint = false)::int4 AS correct_without_hint_count,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = true AND aa.used_hint = true)::int4 AS correct_with_hint_count,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = false)::int4 AS wrong_count,
          MAX(qa.completed_at) AS last_practiced_at
        FROM attempt_answers aa
        INNER JOIN quiz_attempts qa ON qa.id = aa.attempt_id
        LEFT JOIN questions q ON q.id = aa.question_id
        INNER JOIN quiz_sets qs ON qs.id = COALESCE(q.quiz_set_id, qa.quiz_set_id)
        GROUP BY qs.id, qs.title, qs.folder_id
      `
        .returnsRow(rowSpec)
        .build()

  const rows = await dbClient.query(plan)
  return rows.map((row) => ({
    quizSetId: row.quiz_set_id,
    title: row.quiz_set_title,
    folderId: row.folder_id,
    totalAnswered: row.total_answered,
    correctWithoutHintCount: row.correct_without_hint_count,
    correctWithHintCount: row.correct_with_hint_count,
    wrongCount: row.wrong_count,
    lastPracticedAt: row.last_practiced_at,
  }))
}

async function queryTagWeaknessAgg(
  dbClient: PrismaDb,
  since: Date | null,
): Promise<RawTagAnswerAgg[]> {
  const rowSpec = {
    tag_id: 'pg/uuid@1',
    tag_name: 'pg/text@1',
    total_answered: 'pg/int4@1',
    correct_without_hint_count: 'pg/int4@1',
    correct_with_hint_count: 'pg/int4@1',
    wrong_count: 'pg/int4@1',
    last_practiced_at: { codecId: 'pg/timestamptz-date@1', nullable: true },
  } as const

  const plan = since
    ? dbClient.raw.sql`
        SELECT
          t.id AS tag_id,
          t.name AS tag_name,
          COUNT(aa.id)::int4 AS total_answered,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = true AND aa.used_hint = false)::int4 AS correct_without_hint_count,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = true AND aa.used_hint = true)::int4 AS correct_with_hint_count,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = false)::int4 AS wrong_count,
          MAX(qa.completed_at) AS last_practiced_at
        FROM attempt_answers aa
        INNER JOIN quiz_attempts qa ON qa.id = aa.attempt_id
        LEFT JOIN questions q ON q.id = aa.question_id
        INNER JOIN quiz_sets qs ON qs.id = COALESCE(q.quiz_set_id, qa.quiz_set_id)
        INNER JOIN quiz_set_tags qst ON qst.quiz_set_id = qs.id
        INNER JOIN tags t ON t.id = qst.tag_id
        WHERE qa.completed_at >= CAST(${since.toISOString()} AS timestamptz)
        GROUP BY t.id, t.name
      `
        .returnsRow(rowSpec)
        .build()
    : dbClient.raw.sql`
        SELECT
          t.id AS tag_id,
          t.name AS tag_name,
          COUNT(aa.id)::int4 AS total_answered,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = true AND aa.used_hint = false)::int4 AS correct_without_hint_count,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = true AND aa.used_hint = true)::int4 AS correct_with_hint_count,
          COUNT(aa.id) FILTER (WHERE aa.is_correct = false)::int4 AS wrong_count,
          MAX(qa.completed_at) AS last_practiced_at
        FROM attempt_answers aa
        INNER JOIN quiz_attempts qa ON qa.id = aa.attempt_id
        LEFT JOIN questions q ON q.id = aa.question_id
        INNER JOIN quiz_sets qs ON qs.id = COALESCE(q.quiz_set_id, qa.quiz_set_id)
        INNER JOIN quiz_set_tags qst ON qst.quiz_set_id = qs.id
        INNER JOIN tags t ON t.id = qst.tag_id
        GROUP BY t.id, t.name
      `
        .returnsRow(rowSpec)
        .build()

  const rows = await dbClient.query(plan)
  return rows.map((row) => ({
    tagId: row.tag_id,
    name: row.tag_name,
    totalAnswered: row.total_answered,
    correctWithoutHintCount: row.correct_without_hint_count,
    correctWithHintCount: row.correct_with_hint_count,
    wrongCount: row.wrong_count,
    lastPracticedAt: row.last_practiced_at,
  }))
}

async function queryActiveStudyDays(
  dbClient: PrismaDb,
  since: Date | null,
  timeZone: string,
): Promise<number> {
  const rowSpec = { active_days: 'pg/int4@1' } as const
  const plan = since
    ? dbClient.raw.sql`
        SELECT COUNT(DISTINCT (completed_at AT TIME ZONE ${timeZone})::date)::int4 AS active_days
        FROM quiz_attempts
        WHERE completed_at >= CAST(${since.toISOString()} AS timestamptz)
      `
        .returnsRow(rowSpec)
        .build()
    : dbClient.raw.sql`
        SELECT COUNT(DISTINCT (completed_at AT TIME ZONE ${timeZone})::date)::int4 AS active_days
        FROM quiz_attempts
      `
        .returnsRow(rowSpec)
        .build()

  const rows = await dbClient.query(plan)
  return rows[0]?.active_days ?? 0
}

export async function fetchLearningStats(
  dbClient: PrismaDb,
  options: FetchLearningStatsOptions = {},
): Promise<LearningStatsData> {
  const range: StatsTimeRange = options.range ?? 'all'
  const now = options.now ?? new Date()
  const timeZone = options.timeZone ?? DEFAULT_STATS_TIMEZONE
  const recentLimit = Math.max(
    1,
    Math.min(500, Math.floor(options.recentLimit ?? DEFAULT_RECENT_ATTEMPTS_LIMIT)),
  )

  const rangeCutoff = resolveTimeRangeCutoff(range, now, timeZone)
  const dailyWindowDays = getDailyChartWindowDays(range)
  const dailyCutoff = resolveDailyWindowCutoff(dailyWindowDays, now, timeZone)

  try {
    const [
      allTimeCountAgg,
      rangeAgg,
      sourceGroupRows,
      activeStudyDays,
      mistakeSummary,
      activeMistakeRows,
      folderRows,
      tagCountRows,
      quizSetWeaknessRows,
      tagWeaknessRows,
      recentAttemptRows,
      dailyAttemptRows,
    ] = await Promise.all([
      dbClient.orm.public.QuizAttempt.aggregate((a) => ({ count: a.count() })),
      dbClient.orm.public.QuizAttempt.with(
        (q) => rangeCutoff !== null && q.where((a) => a.completedAt.gte(rangeCutoff)),
      ).aggregate((a) => ({
        totalAttempts: a.count(),
        totalQuestionsAnswered: a.sum('totalQuestions'),
        correctWithoutHintCount: a.sum('correctWithoutHintCount'),
        correctWithHintCount: a.sum('correctWithHintCount'),
        wrongCount: a.sum('wrongCount'),
        lastPracticedAt: a.max('completedAt'),
      })),
      dbClient.orm.public.QuizAttempt.with(
        (q) => rangeCutoff !== null && q.where((a) => a.completedAt.gte(rangeCutoff)),
      )
        .groupBy('sourceType')
        .aggregate((a) => ({ count: a.count() })),
      queryActiveStudyDays(dbClient, rangeCutoff, timeZone),
      fetchActiveMistakeCount(dbClient),
      dbClient.orm.public.MistakeRecord.where({ status: 'ACTIVE' })
        .select('questionId')
        .include('question', (q) =>
          q
            .select('quizSetId')
            .include('quizSet', (s) =>
              s
                .select('id', 'title', 'folderId')
                .include('quizSetTags', (qt) =>
                  qt.select('tagId').include('tag', (t) => t.select('id', 'name')),
                ),
            ),
        )
        .all(),
      dbClient.orm.public.Folder.select('id', 'name', 'parentId', 'position').all(),
      dbClient.orm.public.Tag.select('id')
        .include('quizSetTags', (qt) => qt.count())
        .all(),
      queryQuizSetWeaknessAgg(dbClient, rangeCutoff),
      queryTagWeaknessAgg(dbClient, rangeCutoff),
      dbClient.orm.public.QuizAttempt.with(
        (q) => rangeCutoff !== null && q.where((a) => a.completedAt.gte(rangeCutoff)),
      )
        .select(
          'id',
          'quizSetId',
          'sourceType',
          'sourceTitle',
          'totalQuestions',
          'correctWithoutHintCount',
          'correctWithHintCount',
          'wrongCount',
          'completedAt',
        )
        .include('quizSet', (s) => s.select('id', 'title'))
        .orderBy([(a) => a.completedAt.desc(), (a) => a.id.desc()])
        .limit(recentLimit)
        .all(),
      dbClient.orm.public.QuizAttempt.where((a) => a.completedAt.gte(dailyCutoff))
        .select(
          'completedAt',
          'totalQuestions',
          'correctWithoutHintCount',
          'correctWithHintCount',
          'wrongCount',
        )
        .all(),
    ])

    const flatFolders: FlatFolderRow[] = folderRows.map((folder) => ({
      id: folder.id,
      name: folder.name,
      parentId: folder.parentId,
      position: folder.position,
    }))
    const folderPathById = new Map<string, string>()
    for (const folder of flatFolders) {
      const path = getFolderAncestors(flatFolders, folder.id)
        .map((item) => item.name)
        .join(' / ')
      folderPathById.set(folder.id, path)
    }

    const quizSetCountByTag = new Map<string, number>(
      tagCountRows.map((tag) => [tag.id, tag.quizSetTags]),
    )

    const activeMistakesBySet = new Map<string, ActiveMistakeQuizSetInfo>()
    const activeMistakesByTag = new Map<string, ActiveMistakeTagInfo>()

    for (const record of activeMistakeRows) {
      const quizSet = record.question?.quizSet
      if (!quizSet) continue

      const existingSet = activeMistakesBySet.get(quizSet.id)
      if (existingSet) {
        existingSet.activeMistakeCount += 1
      } else {
        activeMistakesBySet.set(quizSet.id, {
          quizSetId: quizSet.id,
          title: quizSet.title,
          folderId: quizSet.folderId,
          activeMistakeCount: 1,
        })
      }

      for (const link of quizSet.quizSetTags) {
        const tag = link.tag
        if (!tag) continue
        const existingTag = activeMistakesByTag.get(tag.id)
        if (existingTag) {
          existingTag.activeMistakeCount += 1
        } else {
          activeMistakesByTag.set(tag.id, {
            tagId: tag.id,
            name: tag.name,
            activeMistakeCount: 1,
          })
        }
      }
    }

    const attemptsBySource: AttemptsBySource = {
      QUIZ_SET: 0,
      CUSTOM_PRACTICE: 0,
      MISTAKE_REVIEW: 0,
    }
    for (const group of sourceGroupRows) {
      attemptsBySource[group.sourceType] = group.count
    }

    const totalQuestionsAnswered = rangeAgg.totalQuestionsAnswered ?? 0
    const correctWithoutHintCount = rangeAgg.correctWithoutHintCount ?? 0
    const correctWithHintCount = rangeAgg.correctWithHintCount ?? 0
    const wrongCount = rangeAgg.wrongCount ?? 0
    const breakdown = computeOutcomeBreakdown({
      total: totalQuestionsAnswered,
      correctWithoutHintCount,
      correctWithHintCount,
      wrongCount,
    })

    const overview: StatsOverviewSummary = {
      totalAttempts: rangeAgg.totalAttempts,
      attemptsBySource,
      totalQuestionsAnswered,
      correctWithoutHintCount,
      correctWithHintCount,
      wrongCount,
      ...breakdown,
      activeMistakeCount: mistakeSummary.activeCount,
      resolvedMistakeCount: mistakeSummary.resolvedCount,
      activeStudyDays,
      lastPracticedAtIso: rangeAgg.lastPracticedAt ? rangeAgg.lastPracticedAt.toISOString() : null,
    }

    const dailyActivity = buildDailyActivitySeries(dailyAttemptRows, {
      days: dailyWindowDays,
      now,
      timeZone,
    })

    const includeActiveMistakeOnly = range === 'all'
    const weakQuizSets = rankWeakQuizSets({
      answerRows: quizSetWeaknessRows,
      activeMistakesBySet,
      folderPathById,
      includeActiveMistakeOnly,
    })
    const weakTags = rankWeakTags({
      answerRows: tagWeaknessRows,
      activeMistakesByTag,
      quizSetCountByTag,
      includeActiveMistakeOnly,
    })

    const recentAttempts: RecentAttemptItem[] = recentAttemptRows.map((row) => {
      const rowBreakdown = computeOutcomeBreakdown({
        total: row.totalQuestions,
        correctWithoutHintCount: row.correctWithoutHintCount,
        correctWithHintCount: row.correctWithHintCount,
        wrongCount: row.wrongCount,
      })
      return {
        id: row.id,
        quizSetId: row.quizSetId,
        quizSetExists: Boolean(row.quizSet),
        quizSetTitleCurrent: row.quizSet?.title ?? null,
        sourceType: row.sourceType,
        sourceTitle: row.sourceTitle,
        totalQuestions: row.totalQuestions,
        correctWithoutHintCount: row.correctWithoutHintCount,
        correctWithHintCount: row.correctWithHintCount,
        wrongCount: row.wrongCount,
        accuracyPercent: rowBreakdown.accuracyPercent,
        independentAccuracyPercent: rowBreakdown.independentAccuracyPercent,
        completedAtIso: row.completedAt.toISOString(),
      }
    })

    return {
      ok: true,
      range,
      hasAnyHistoryEver: allTimeCountAgg.count > 0,
      overview,
      dailyActivity,
      weakQuizSets,
      weakTags,
      recentAttempts,
      recentAttemptsTruncated: rangeAgg.totalAttempts > recentLimit,
    }
  } catch (error) {
    return {
      ok: false,
      range,
      hasAnyHistoryEver: false,
      overview: createEmptyOverview(),
      dailyActivity: [],
      weakQuizSets: [],
      weakTags: [],
      recentAttempts: [],
      recentAttemptsTruncated: false,
      error:
        error instanceof Error
          ? error.message
          : 'Không thể tải dữ liệu thống kê học tập từ PostgreSQL.',
    }
  }
}

export const getLearningStats = cache(async (range: StatsTimeRange) =>
  fetchLearningStats(db, { range }),
)
