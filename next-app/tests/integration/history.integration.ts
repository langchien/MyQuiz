import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { createFolder } from '../../features/folders/service'
import {
  fetchQuizAttemptById,
  fetchRecentQuizSetAttempts,
} from '../../features/history/queries'
import { HistoryServiceError, saveQuizAttempt } from '../../features/history/service'
import { importQuizSet } from '../../features/import-export/service'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const ATTEMPT_1 = '0195b000-0000-7000-8000-000000000001'
const ATTEMPT_2 = '0195b000-0000-7000-8000-000000000002'
const ATTEMPT_3 = '0195b000-0000-7000-8000-000000000003'
const ATTEMPT_4 = '0195b000-0000-7000-8000-000000000004'
const MISSING_QUIZ_SET_ID = '0195b000-0000-7000-8000-999999999998'
const MISSING_QUESTION_ID = '0195b000-0000-7000-8000-999999999999'

async function seedFourQuestionQuizSet() {
  const folder = await createFolder(testDb, { name: 'Lịch sử làm bài', parentId: null })
  const imported = await importQuizSet(testDb, {
    folderId: folder.id,
    rawJson: JSON.stringify({
      title: 'Bộ đề kiểm thử M5',
      questions: [1, 2, 3, 4].map((num) => ({
        question: `Câu hỏi số ${num}`,
        hint: `Gợi ý câu ${num}`,
        options: [
          { text: `Đúng ${num}`, isCorrect: true, explanation: 'Đúng' },
          { text: `Sai ${num}`, isCorrect: false, explanation: 'Sai' },
        ],
      })),
    }),
  })

  const questions = await testDb.orm.public.Question.where({ quizSetId: imported.quizSetId })
    .include('options', (o) => o.orderBy((opt) => opt.position.asc()))
    .orderBy((q) => q.position.asc())
    .all()

  return { folder, quizSetId: imported.quizSetId, title: imported.title, questions }
}

describe('history integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('saves all 4 answer outcomes accurately and reads them back in chronological order', async () => {
    const { quizSetId, title, questions } = await seedFourQuestionQuizSet()
    const [q1, q2, q3, q4] = questions

    const saved = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: title,
      completedAtIso: '2026-12-30T03:00:00.000Z',
      answers: [
        {
          questionId: q4!.id,
          selectedOptionIds: [q4!.options[1]!.id],
          isCorrect: false,
          usedHint: true,
          answeredAtIso: '2026-12-30T02:54:00.000Z',
        },
        {
          questionId: q1!.id,
          selectedOptionIds: [q1!.options[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T02:51:00.000Z',
        },
        {
          questionId: q2!.id,
          selectedOptionIds: [q2!.options[0]!.id],
          isCorrect: true,
          usedHint: true,
          answeredAtIso: '2026-12-30T02:52:00.000Z',
        },
        {
          questionId: q3!.id,
          selectedOptionIds: [q3!.options[1]!.id],
          submittedText: 'ghi chú thử nghiệm',
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T02:53:00.000Z',
        },
      ],
    })

    assert.equal(saved.attemptId, ATTEMPT_1)
    assert.equal(saved.deduplicated, false)
    assert.equal(saved.totalQuestions, 4)
    assert.equal(saved.correctWithoutHintCount, 1)
    assert.equal(saved.correctWithHintCount, 1)
    assert.equal(saved.wrongCount, 2)
    assert.equal(saved.completedAtIso, '2026-12-30T03:00:00.000Z')

    const loaded = await fetchQuizAttemptById(testDb, ATTEMPT_1)
    assert.ok(loaded)
    assert.equal(loaded.quizSetId, quizSetId)
    assert.equal(loaded.sourceType, 'QUIZ_SET')
    assert.equal(loaded.sourceTitle, title)
    assert.equal(loaded.answers.length, 4)
    assert.deepEqual(
      loaded.answers.map((a) => ({
        questionId: a.questionId,
        isCorrect: a.isCorrect,
        usedHint: a.usedHint,
        submittedText: a.submittedText,
      })),
      [
        { questionId: q1!.id, isCorrect: true, usedHint: false, submittedText: null },
        { questionId: q2!.id, isCorrect: true, usedHint: true, submittedText: null },
        {
          questionId: q3!.id,
          isCorrect: false,
          usedHint: false,
          submittedText: 'ghi chú thử nghiệm',
        },
        { questionId: q4!.id, isCorrect: false, usedHint: true, submittedText: null },
      ],
    )

    assert.equal(await fetchQuizAttemptById(testDb, 'invalid-uuid'), null)
    assert.equal(await fetchQuizAttemptById(testDb, ATTEMPT_2), null)
  })

  it('guarantees sequential and concurrent idempotency for the same attemptId', async () => {
    const { quizSetId, title, questions } = await seedFourQuestionQuizSet()
    const q1 = questions[0]!

    const payload = {
      attemptId: ATTEMPT_2,
      quizSetId,
      sourceType: 'QUIZ_SET' as const,
      sourceTitle: title,
      completedAtIso: '2026-12-30T03:05:00.000Z',
      answers: [
        {
          questionId: q1.id,
          selectedOptionIds: [q1.options[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T03:04:00.000Z',
        },
      ],
    }

    const concurrentResults = await Promise.all([
      saveQuizAttempt(testDb, payload),
      saveQuizAttempt(testDb, payload),
      saveQuizAttempt(testDb, payload),
    ])

    const createdCount = concurrentResults.filter((r) => !r.deduplicated).length
    const dedupCount = concurrentResults.filter((r) => r.deduplicated).length
    assert.equal(createdCount, 1)
    assert.equal(dedupCount, 2)

    const sequentialRepeat = await saveQuizAttempt(testDb, payload)
    assert.equal(sequentialRepeat.deduplicated, true)
    assert.equal(sequentialRepeat.attemptId, ATTEMPT_2)

    const attemptAgg = await testDb.orm.public.QuizAttempt.aggregate((a) => ({ count: a.count() }))
    const answerAgg = await testDb.orm.public.AttemptAnswer.aggregate((a) => ({ count: a.count() }))
    assert.equal(attemptAgg.count, 1)
    assert.equal(answerAgg.count, 1)
  })

  it('stores full and subset retry attempts on the same QuizSet and sorts recent attempts newest first', async () => {
    const { quizSetId, title, questions } = await seedFourQuestionQuizSet()
    const [q1, q2] = questions

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: title,
      completedAtIso: '2026-12-30T02:00:00.000Z',
      answers: [
        {
          questionId: q1!.id,
          selectedOptionIds: [q1!.options[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T01:58:00.000Z',
        },
        {
          questionId: q2!.id,
          selectedOptionIds: [q2!.options[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T01:59:00.000Z',
        },
      ],
    })

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_3,
      quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: title,
      completedAtIso: '2026-12-30T04:00:00.000Z',
      answers: [
        {
          questionId: q2!.id,
          selectedOptionIds: [q2!.options[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T03:59:00.000Z',
        },
      ],
    })

    const recent = await fetchRecentQuizSetAttempts(testDb, quizSetId, 20)
    assert.equal(recent.length, 2)
    assert.equal(recent[0]?.id, ATTEMPT_3)
    assert.equal(recent[0]?.totalQuestions, 1)
    assert.equal(recent[1]?.id, ATTEMPT_1)
    assert.equal(recent[1]?.totalQuestions, 2)

    const limited = await fetchRecentQuizSetAttempts(testDb, quizSetId, 1)
    assert.equal(limited.length, 1)
    assert.equal(limited[0]?.id, ATTEMPT_3)
    assert.deepEqual(await fetchRecentQuizSetAttempts(testDb, 'bad-uuid'), [])
  })

  it('falls back quizSetId and questionId to null when referenced records were deleted before saving', async () => {
    const { questions } = await seedFourQuestionQuizSet()
    const q1 = questions[0]!

    const saved = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_4,
      quizSetId: MISSING_QUIZ_SET_ID,
      sourceType: 'QUIZ_SET',
      sourceTitle: 'Bộ đề đã bị xóa ở tab khác',
      completedAtIso: '2026-12-30T05:00:00.000Z',
      answers: [
        {
          questionId: q1.id,
          selectedOptionIds: [q1.options[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T04:58:00.000Z',
        },
        {
          questionId: MISSING_QUESTION_ID,
          selectedOptionIds: [q1.options[1]!.id],
          isCorrect: false,
          usedHint: true,
          answeredAtIso: '2026-12-30T04:59:00.000Z',
        },
      ],
    })

    assert.equal(saved.deduplicated, false)
    assert.equal(saved.totalQuestions, 2)
    assert.equal(saved.correctWithoutHintCount, 1)
    assert.equal(saved.wrongCount, 1)

    const loaded = await fetchQuizAttemptById(testDb, ATTEMPT_4)
    assert.ok(loaded)
    assert.equal(loaded.quizSetId, null)
    assert.equal(loaded.answers[0]?.questionId, q1.id)
    assert.equal(loaded.answers[1]?.questionId, null)
    assert.equal(loaded.answers[1]?.usedHint, true)
  })

  it('rejects invalid input with HistoryServiceError VALIDATION_ERROR', async () => {
    await assert.rejects(
      () =>
        saveQuizAttempt(testDb, {
          attemptId: ATTEMPT_1,
          quizSetId: null,
          sourceType: 'QUIZ_SET',
          sourceTitle: '   ',
          answers: [],
        }),
      (error: unknown) =>
        error instanceof HistoryServiceError && error.code === 'VALIDATION_ERROR',
    )
  })
})
