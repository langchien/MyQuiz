import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { deleteQuestion } from '../../features/editor/service'
import { createFolder, deleteQuizSet } from '../../features/folders/service'
import { fetchLearningStats } from '../../features/history/queries'
import { DEFAULT_STATS_TIMEZONE } from '../../features/history/schemas'
import { saveQuizAttempt } from '../../features/history/service'
import { importQuizSet } from '../../features/import-export/service'
import { markMistakesResolved } from '../../features/mistakes/service'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const Q_A1 = '0195c000-0000-7000-8000-000000000001'
const Q_A2 = '0195c000-0000-7000-8000-000000000002'
const Q_B1 = '0195c000-0000-7000-8000-000000000003'
const Q_B2 = '0195c000-0000-7000-8000-000000000004'
const Q_C1 = '0195c000-0000-7000-8000-000000000005'

const ATTEMPT_1 = '0195c000-0000-7000-8000-000000000101'
const ATTEMPT_2 = '0195c000-0000-7000-8000-000000000102'
const ATTEMPT_3 = '0195c000-0000-7000-8000-000000000103'
const ATTEMPT_4 = '0195c000-0000-7000-8000-000000000104'

const FIXED_NOW = new Date('2026-12-30T10:00:00.000Z') // 17:00 VN on 2026-12-30

async function loadOptions(questionId: string) {
  return testDb.orm.public.QuestionOption.where({ questionId })
    .orderBy((o) => o.position.asc())
    .all()
}

async function seedStatsFixture() {
  const rootJp = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
  const subN4 = await createFolder(testDb, { name: 'N4', parentId: rootJp.id })
  const rootIt = await createFolder(testDb, { name: 'CNTT', parentId: null })

  // Set A: tags #kanji-n4, #on-thi
  const setA = await importQuizSet(testDb, {
    folderId: subN4.id,
    rawJson: JSON.stringify({
      title: 'Kanji N4 — Bài 1',
      questions: [
        {
          id: Q_A1,
          question: 'Cách đọc **出発**?',
          hint: 'Chú ý っ',
          options: [
            { text: 'しゅっぱつ', isCorrect: true, explanation: 'Đúng' },
            { text: 'しゅつはつ', isCorrect: false, explanation: 'Sai' },
          ],
        },
        {
          id: Q_A2,
          question: 'Nghĩa của **到着**?',
          hint: 'Đến nơi',
          options: [
            { text: 'Đến nơi', isCorrect: true, explanation: 'Đúng' },
            { text: 'Rời đi', isCorrect: false, explanation: 'Sai' },
          ],
        },
      ],
    }),
    newTagNames: ['kanji-n4', 'on-thi'],
  })

  // Set B: tags #mang-may-tinh, #on-thi
  const setB = await importQuizSet(testDb, {
    folderId: rootIt.id,
    rawJson: JSON.stringify({
      title: 'Mạng máy tính — TCP/UDP',
      questions: [
        {
          id: Q_B1,
          question: 'TCP thuộc tầng nào trong OSI?',
          hint: 'Tầng 4',
          options: [
            { text: 'Transport', isCorrect: true, explanation: 'Đúng' },
            { text: 'Network', isCorrect: false, explanation: 'Sai' },
          ],
        },
        {
          id: Q_B2,
          question: 'Giao thức nào không kết nối?',
          hint: 'Nhanh nhưng không đảm bảo thứ tự',
          options: [
            { text: 'UDP', isCorrect: true, explanation: 'Đúng' },
            { text: 'TCP', isCorrect: false, explanation: 'Sai' },
          ],
        },
      ],
    }),
    newTagNames: ['mang-may-tinh', 'on-thi'],
  })

  // Set C: tag #hoan-hao (will be answered 100% correctly without hint)
  const setC = await importQuizSet(testDb, {
    folderId: rootIt.id,
    rawJson: JSON.stringify({
      title: 'Hệ điều hành — Cơ bản',
      questions: [
        {
          id: Q_C1,
          question: 'Process có vùng nhớ riêng không?',
          options: [
            { text: 'Có', isCorrect: true, explanation: 'Đúng' },
            { text: 'Không', isCorrect: false, explanation: 'Sai' },
          ],
        },
      ],
    }),
    newTagNames: ['hoan-hao'],
  })

  return { setA, setB, setC }
}

describe('M12 learning stats integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('returns clean empty state when no attempts exist yet', async () => {
    const stats = await fetchLearningStats(testDb, {
      range: 'all',
      now: FIXED_NOW,
      timeZone: DEFAULT_STATS_TIMEZONE,
    })

    assert.equal(stats.ok, true)
    assert.equal(stats.hasAnyHistoryEver, false)
    assert.equal(stats.overview.totalAttempts, 0)
    assert.equal(stats.overview.totalQuestionsAnswered, 0)
    assert.equal(stats.overview.accuracyPercent, 0)
    assert.equal(stats.overview.independentAccuracyPercent, 0)
    assert.equal(stats.overview.activeMistakeCount, 0)
    assert.equal(stats.overview.resolvedMistakeCount, 0)
    assert.equal(stats.overview.activeStudyDays, 0)
    assert.equal(stats.overview.lastPracticedAtIso, null)
    assert.equal(stats.dailyActivity.length, 14)
    assert.equal(stats.weakQuizSets.length, 0)
    assert.equal(stats.weakTags.length, 0)
    assert.equal(stats.recentAttempts.length, 0)
  })

  it('computes overview KPIs, time ranges, daily activity, and quiz-set/tag weaknesses across all 3 source types', async () => {
    const { setA, setB, setC } = await seedStatsFixture()
    const [a1Opts, a2Opts, b1Opts, b2Opts, c1Opts] = await Promise.all([
      loadOptions(Q_A1),
      loadOptions(Q_A2),
      loadOptions(Q_B1),
      loadOptions(Q_B2),
      loadOptions(Q_C1),
    ])

    // Attempt 1 (40 days ago -> outside 30d & 7d): QUIZ_SET on Set A
    // Q_A1 wrong (enters ACTIVE mistake bank), Q_A2 correct with hint
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: setA.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: setA.title,
      completedAtIso: '2026-11-20T08:00:00.000Z',
      answers: [
        {
          questionId: Q_A1,
          selectedOptionIds: [a1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-11-20T07:58:00.000Z',
        },
        {
          questionId: Q_A2,
          selectedOptionIds: [a2Opts[0]!.id],
          isCorrect: true,
          usedHint: true,
          answeredAtIso: '2026-11-20T07:59:00.000Z',
        },
      ],
    })

    // Attempt 2 (10 days ago -> inside 30d, outside 7d): CUSTOM_PRACTICE across Set B & Set C
    // quizSetId is null, but AttemptAnswers point to Q_B1 (wrong with hint), Q_B2 (correct no hint), Q_C1 (correct no hint)
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_2,
      quizSetId: null,
      sourceType: 'CUSTOM_PRACTICE',
      sourceTitle: 'Ôn tổng hợp · CNTT',
      completedAtIso: '2026-12-20T09:00:00.000Z',
      answers: [
        {
          questionId: Q_B1,
          selectedOptionIds: [b1Opts[1]!.id],
          isCorrect: false,
          usedHint: true,
          answeredAtIso: '2026-12-20T08:57:00.000Z',
        },
        {
          questionId: Q_B2,
          selectedOptionIds: [b2Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-20T08:58:00.000Z',
        },
        {
          questionId: Q_C1,
          selectedOptionIds: [c1Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-20T08:59:00.000Z',
        },
      ],
    })

    // Attempt 3 (today, 2026-12-30 VN): MISTAKE_REVIEW reviewing Q_A1 (still wrong) and Q_B1 (correct without hint -> auto-resolved!)
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_3,
      quizSetId: null,
      sourceType: 'MISTAKE_REVIEW',
      sourceTitle: 'Ôn Kho câu sai',
      completedAtIso: '2026-12-30T03:00:00.000Z',
      answers: [
        {
          questionId: Q_A1,
          selectedOptionIds: [a1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T02:58:00.000Z',
        },
        {
          questionId: Q_B1,
          selectedOptionIds: [b1Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T02:59:00.000Z',
        },
      ],
    })

    // --- Verify ALL TIME ---
    // Total: 3 attempts, 7 answers = 3 correct without hint (Q_B2, Q_C1, Q_B1@A3), 1 correct with hint (Q_A2@A1), 3 wrong (Q_A1@A1, Q_B1@A2, Q_A1@A3)
    // Mistakes: Q_A1 is ACTIVE, Q_B1 was AUTO_CORRECT -> RESOLVED
    const allStats = await fetchLearningStats(testDb, {
      range: 'all',
      now: FIXED_NOW,
      timeZone: DEFAULT_STATS_TIMEZONE,
    })

    assert.equal(allStats.ok, true)
    assert.equal(allStats.hasAnyHistoryEver, true)
    assert.equal(allStats.overview.totalAttempts, 3)
    assert.deepEqual(allStats.overview.attemptsBySource, {
      QUIZ_SET: 1,
      CUSTOM_PRACTICE: 1,
      MISTAKE_REVIEW: 1,
    })
    assert.equal(allStats.overview.totalQuestionsAnswered, 7)
    assert.equal(allStats.overview.correctWithoutHintCount, 3)
    assert.equal(allStats.overview.correctWithHintCount, 1)
    assert.equal(allStats.overview.wrongCount, 3)
    assert.equal(allStats.overview.accuracyPercent, 57) // 4/7
    assert.equal(allStats.overview.independentAccuracyPercent, 43) // 3/7
    assert.equal(allStats.overview.hintRatePercent, 14) // 1/7
    assert.equal(allStats.overview.wrongRatePercent, 43) // 3/7
    assert.equal(allStats.overview.activeMistakeCount, 1)
    assert.equal(allStats.overview.resolvedMistakeCount, 1)
    assert.equal(allStats.overview.activeStudyDays, 3)
    assert.equal(allStats.overview.lastPracticedAtIso, '2026-12-30T03:00:00.000Z')

    // Weak quiz sets:
    // - Set A: 3 answers (0 correct, 1 hint, 2 wrong -> 100% struggle), activeMistakeCount=1, folderPath='Tiếng Nhật / N4'
    // - Set B: 3 answers (2 correct, 0 hint, 1 wrong -> 33% struggle), activeMistakeCount=0, folderPath='CNTT'
    // - Set C: 1 answer (1 correct, 0 hint, 0 wrong, 0 active mistakes) -> EXCLUDED
    assert.equal(
      allStats.weakQuizSets.some((s) => s.quizSetId === setC.quizSetId),
      false,
    )
    assert.deepEqual(
      allStats.weakQuizSets.map((s) => ({
        id: s.quizSetId,
        folderPath: s.folderPath,
        total: s.totalAnswered,
        wrong: s.wrongCount,
        hint: s.correctWithHintCount,
        strugglePct: s.struggleRatePercent,
        activeMistakes: s.activeMistakeCount,
      })),
      [
        {
          id: setA.quizSetId,
          folderPath: 'Tiếng Nhật / N4',
          total: 3,
          wrong: 2,
          hint: 1,
          strugglePct: 100,
          activeMistakes: 1,
        },
        {
          id: setB.quizSetId,
          folderPath: 'CNTT',
          total: 3,
          wrong: 1,
          hint: 0,
          strugglePct: 33,
          activeMistakes: 0,
        },
      ],
    )

    // Weak tags:
    // - kanji-n4 (Set A): 3 answers, 2 wrong, 1 hint -> 100% struggle, activeMistakes=1, quizSetCount=1
    // - on-thi (Set A + Set B): 6 answers, 3 wrong, 1 hint -> 67% struggle, activeMistakes=1, quizSetCount=2
    // - mang-may-tinh (Set B): 3 answers, 1 wrong, 0 hint -> 33% struggle, activeMistakes=0, quizSetCount=1
    // - hoan-hao (Set C): 0 wrong, 0 hint, 0 active -> EXCLUDED
    assert.deepEqual(
      allStats.weakTags.map((t) => ({
        name: t.name,
        quizSetCount: t.quizSetCount,
        total: t.totalAnswered,
        wrong: t.wrongCount,
        hint: t.correctWithHintCount,
        strugglePct: t.struggleRatePercent,
        activeMistakes: t.activeMistakeCount,
      })),
      [
        {
          name: 'kanji-n4',
          quizSetCount: 1,
          total: 3,
          wrong: 2,
          hint: 1,
          strugglePct: 100,
          activeMistakes: 1,
        },
        {
          name: 'on-thi',
          quizSetCount: 2,
          total: 6,
          wrong: 3,
          hint: 1,
          strugglePct: 67,
          activeMistakes: 1,
        },
        {
          name: 'mang-may-tinh',
          quizSetCount: 1,
          total: 3,
          wrong: 1,
          hint: 0,
          strugglePct: 33,
          activeMistakes: 0,
        },
      ],
    )

    // Recent attempts sorted newest first
    assert.deepEqual(
      allStats.recentAttempts.map((a) => ({
        id: a.id,
        sourceType: a.sourceType,
        quizSetExists: a.quizSetExists,
      })),
      [
        { id: ATTEMPT_3, sourceType: 'MISTAKE_REVIEW', quizSetExists: false },
        { id: ATTEMPT_2, sourceType: 'CUSTOM_PRACTICE', quizSetExists: false },
        { id: ATTEMPT_1, sourceType: 'QUIZ_SET', quizSetExists: true },
      ],
    )

    // Daily activity (14 days): 2026-12-20 has 1 attempt (3 q), 2026-12-30 has 1 attempt (2 q)
    const dec20 = allStats.dailyActivity.find((p) => p.dateKey === '2026-12-20')
    const dec30 = allStats.dailyActivity.find((p) => p.dateKey === '2026-12-30')
    assert.equal(dec20?.attemptCount, 1)
    assert.equal(dec20?.totalQuestions, 3)
    assert.equal(dec30?.attemptCount, 1)
    assert.equal(dec30?.totalQuestions, 2)

    // --- Verify 7D RANGE ---
    // Only Attempt 3 (today) is inside 7d: 2 answers (Q_A1 wrong, Q_B1 correct no hint)
    const stats7d = await fetchLearningStats(testDb, {
      range: '7d',
      now: FIXED_NOW,
      timeZone: DEFAULT_STATS_TIMEZONE,
    })

    assert.equal(stats7d.hasAnyHistoryEver, true)
    assert.equal(stats7d.overview.totalAttempts, 1)
    assert.equal(stats7d.overview.totalQuestionsAnswered, 2)
    assert.equal(stats7d.overview.correctWithoutHintCount, 1)
    assert.equal(stats7d.overview.wrongCount, 1)
    assert.equal(stats7d.overview.activeMistakeCount, 1) // current snapshot
    assert.equal(stats7d.overview.resolvedMistakeCount, 1)
    assert.equal(stats7d.overview.activeStudyDays, 1)
    assert.equal(stats7d.dailyActivity.length, 7)
    // In 7d, Set B had 1 answer (Q_B1 correct no hint) and 0 active mistakes -> excluded from 7d weak sets
    assert.deepEqual(
      stats7d.weakQuizSets.map((s) => s.quizSetId),
      [setA.quizSetId],
    )

    // Mark Q_A1 manually resolved -> activeMistakeCount immediately becomes 0, resolved becomes 2
    await markMistakesResolved(testDb, { questionIds: [Q_A1] })
    const afterResolve = await fetchLearningStats(testDb, {
      range: 'all',
      now: FIXED_NOW,
      timeZone: DEFAULT_STATS_TIMEZONE,
    })
    assert.equal(afterResolve.overview.activeMistakeCount, 0)
    assert.equal(afterResolve.overview.resolvedMistakeCount, 2)
  })

  it('preserves KPIs and history when questions or entire quiz sets are deleted while excluding deleted sets from weakness recommendations', async () => {
    const { setA, setB } = await seedStatsFixture()
    const [a1Opts, a2Opts, b1Opts] = await Promise.all([
      loadOptions(Q_A1),
      loadOptions(Q_A2),
      loadOptions(Q_B1),
    ])

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: setA.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: setA.title,
      completedAtIso: '2026-12-29T05:00:00.000Z',
      answers: [
        {
          questionId: Q_A1,
          selectedOptionIds: [a1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-29T04:58:00.000Z',
        },
        {
          questionId: Q_A2,
          selectedOptionIds: [a2Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-29T04:59:00.000Z',
        },
      ],
    })

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_4,
      quizSetId: setB.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: setB.title,
      completedAtIso: '2026-12-30T05:00:00.000Z',
      answers: [
        {
          questionId: Q_B1,
          selectedOptionIds: [b1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T04:59:00.000Z',
        },
      ],
    })

    // 1. Delete single question Q_A1 from Set A (AttemptAnswer.questionId -> null, MistakeRecord cascades)
    await deleteQuestion(testDb, { questionId: Q_A1 })
    // 2. Delete entire Set B (QuizAttempt.quizSetId -> null, AttemptAnswer.questionId -> null)
    await deleteQuizSet(testDb, { id: setB.quizSetId })

    const stats = await fetchLearningStats(testDb, {
      range: 'all',
      now: FIXED_NOW,
      timeZone: DEFAULT_STATS_TIMEZONE,
    })

    // Overview KPIs remain 100% intact across both attempts (2 attempts, 3 questions: 1 correct, 2 wrong)
    assert.equal(stats.overview.totalAttempts, 2)
    assert.equal(stats.overview.totalQuestionsAnswered, 3)
    assert.equal(stats.overview.correctWithoutHintCount, 1)
    assert.equal(stats.overview.wrongCount, 2)
    assert.equal(stats.overview.activeMistakeCount, 0)

    // Set A still gets its deleted question's answer via COALESCE(q.quiz_set_id, qa.quiz_set_id) -> 2 answers, 1 wrong
    // Set B is deleted -> excluded from weakQuizSets
    assert.equal(stats.weakQuizSets.length, 1)
    assert.equal(stats.weakQuizSets[0]?.quizSetId, setA.quizSetId)
    assert.equal(stats.weakQuizSets[0]?.totalAnswered, 2)
    assert.equal(stats.weakQuizSets[0]?.wrongCount, 1)

    // Recent attempts keep Set B's snapshot title with quizSetExists = false (no broken link)
    const deletedSetAttempt = stats.recentAttempts.find((a) => a.id === ATTEMPT_4)
    assert.ok(deletedSetAttempt)
    assert.equal(deletedSetAttempt.quizSetId, null)
    assert.equal(deletedSetAttempt.quizSetExists, false)
    assert.equal(deletedSetAttempt.sourceTitle, setB.title)
  })

  it('supports recentAttempts truncation flag when totalAttempts exceeds recentLimit', async () => {
    const { setC } = await seedStatsFixture()
    const c1Opts = await loadOptions(Q_C1)

    for (const [id, iso] of [
      [ATTEMPT_1, '2026-12-28T05:00:00.000Z'],
      [ATTEMPT_2, '2026-12-29T05:00:00.000Z'],
      [ATTEMPT_3, '2026-12-30T05:00:00.000Z'],
    ] as const) {
      await saveQuizAttempt(testDb, {
        attemptId: id,
        quizSetId: setC.quizSetId,
        sourceType: 'QUIZ_SET',
        sourceTitle: setC.title,
        completedAtIso: iso,
        answers: [
          {
            questionId: Q_C1,
            selectedOptionIds: [c1Opts[0]!.id],
            isCorrect: true,
            usedHint: false,
            answeredAtIso: iso,
          },
        ],
      })
    }

    const stats = await fetchLearningStats(testDb, {
      range: 'all',
      now: FIXED_NOW,
      timeZone: DEFAULT_STATS_TIMEZONE,
      recentLimit: 2,
    })

    assert.equal(stats.overview.totalAttempts, 3)
    assert.equal(stats.recentAttempts.length, 2)
    assert.equal(stats.recentAttemptsTruncated, true)
    assert.deepEqual(
      stats.recentAttempts.map((a) => a.id),
      [ATTEMPT_3, ATTEMPT_2],
    )
  })
})
