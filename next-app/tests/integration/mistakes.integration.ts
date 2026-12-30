import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { all } from '@prisma/orm-postgres/orm-client'
import { deleteQuestion, updateQuestion } from '../../features/editor/service'
import { createFolder } from '../../features/folders/service'
import { saveQuizAttempt } from '../../features/history/service'
import { importQuizSet } from '../../features/import-export/service'
import {
  fetchActiveMistakeCount,
  fetchMistakePracticeQuiz,
  fetchMistakeWorkspaceData,
} from '../../features/mistakes/queries'
import { markMistakesResolved, reopenMistakes } from '../../features/mistakes/service'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const Q1 = '0195f000-0000-7000-8000-000000000001'
const Q2 = '0195f000-0000-7000-8000-000000000002'
const Q3 = '0195f000-0000-7000-8000-000000000003'
const ATTEMPT_1 = '0195f000-0000-7000-8000-000000000101'
const ATTEMPT_2 = '0195f000-0000-7000-8000-000000000102'
const ATTEMPT_3 = '0195f000-0000-7000-8000-000000000103'
const ATTEMPT_4 = '0195f000-0000-7000-8000-000000000104'
const MISSING_UUID = '0195f000-0000-7000-8000-999999999999'

async function loadOptions(questionId: string) {
  return testDb.orm.public.QuestionOption.where({ questionId })
    .orderBy((o) => o.position.asc())
    .all()
}

describe('M10 mistake bank integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('tracks full lifecycle: wrong -> in bank -> M6 edit keeps link -> correct with hint stays ACTIVE -> correct without hint auto-resolves -> wrong again reopens & increments', async () => {
    const folder = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const set = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: JSON.stringify({
        title: 'Kanji N4',
        questions: [
          {
            id: Q1,
            question: 'Cách đọc của **出発**?',
            hint: 'Chú ý âm ngắt っ',
            options: [
              { text: 'しゅっぱつ', isCorrect: true, explanation: 'Đúng' },
              { text: 'しゅつはつ', isCorrect: false, explanation: 'Sai' },
            ],
          },
          {
            id: Q2,
            question: 'Nghĩa của **到着**?',
            hint: 'Ngược với khởi hành',
            options: [
              { text: 'Đến nơi', isCorrect: true, explanation: 'Đúng' },
              { text: 'Rời đi', isCorrect: false, explanation: 'Sai' },
            ],
          },
        ],
      }),
      newTagNames: ['kanji-n4'],
    })

    const q1Opts = await loadOptions(Q1)
    const q2Opts = await loadOptions(Q2)

    // 1. Attempt 1: Q1 wrong, Q2 correct without hint -> only Q1 enters ACTIVE mistake bank
    const save1 = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: set.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: set.title,
      completedAtIso: '2026-12-28T10:00:00.000Z',
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-28T09:58:00.000Z',
        },
        {
          questionId: Q2,
          selectedOptionIds: [q2Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-28T09:59:00.000Z',
        },
      ],
    })
    assert.equal(save1.deduplicated, false)
    assert.equal(save1.mistakeSync?.addedCount, 1)
    assert.equal(save1.mistakeSync?.autoResolvedCount, 0)

    // Deduplicated repeat submit must NOT increment wrongCount again
    const dupSave = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: set.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: set.title,
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-28T09:58:00.000Z',
        },
      ],
    })
    assert.equal(dupSave.deduplicated, true)
    assert.equal(dupSave.mistakeSync, null)

    const countAfter1 = await fetchActiveMistakeCount(testDb)
    assert.equal(countAfter1.activeCount, 1)
    assert.equal(countAfter1.resolvedCount, 0)

    // 2. Edit Q1 via M6 editor -> content updates in mistake bank without losing wrongCount or duplicating
    await updateQuestion(testDb, {
      questionId: Q1,
      content: 'Cách đọc chuẩn của **出発** (đã sửa chính tả)?',
      hint: 'Chú ý っ',
      explanation: 'しゅっぱつ',
      options: [
        { id: q1Opts[0]!.id, text: 'しゅっぱつ', isCorrect: true, explanation: 'Đúng' },
        { id: q1Opts[1]!.id, text: 'しゅつはつ', isCorrect: false, explanation: 'Sai' },
      ],
    })

    const workspaceAfterEdit = await fetchMistakeWorkspaceData(testDb)
    assert.equal(workspaceAfterEdit.ok, true)
    assert.equal(workspaceAfterEdit.items.length, 1)
    assert.equal(workspaceAfterEdit.items[0]?.questionId, Q1)
    assert.equal(workspaceAfterEdit.items[0]?.wrongCount, 1)
    assert.equal(
      workspaceAfterEdit.items[0]?.question.content,
      'Cách đọc chuẩn của **出発** (đã sửa chính tả)?',
    )

    // 3. Attempt 2 (MISTAKE_REVIEW): Q1 answered correctly WITH hint -> MUST stay ACTIVE
    const save2 = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_2,
      quizSetId: null,
      sourceType: 'MISTAKE_REVIEW',
      sourceTitle: 'Ôn Kho câu sai',
      completedAtIso: '2026-12-29T10:00:00.000Z',
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[0]!.id],
          isCorrect: true,
          usedHint: true,
          answeredAtIso: '2026-12-29T09:59:00.000Z',
        },
      ],
    })
    assert.equal(save2.mistakeSync?.keptWithHintCount, 1)
    assert.equal(save2.mistakeSync?.autoResolvedCount, 0)

    const stillActive = await testDb.orm.public.MistakeRecord.first({ questionId: Q1 })
    assert.equal(stillActive?.status, 'ACTIVE')
    assert.equal(stillActive?.wrongCount, 1)

    // 4. Attempt 3 (MISTAKE_REVIEW): Q1 answered correctly WITHOUT hint -> auto-resolved
    const save3 = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_3,
      quizSetId: null,
      sourceType: 'MISTAKE_REVIEW',
      sourceTitle: 'Ôn Kho câu sai',
      completedAtIso: '2026-12-30T08:00:00.000Z',
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T07:59:00.000Z',
        },
      ],
    })
    assert.equal(save3.mistakeSync?.autoResolvedCount, 1)

    const resolvedRec = await testDb.orm.public.MistakeRecord.first({ questionId: Q1 })
    assert.equal(resolvedRec?.status, 'RESOLVED')
    assert.equal(resolvedRec?.resolvedReason, 'AUTO_CORRECT')
    assert.ok(resolvedRec?.resolvedAt)
    assert.equal(resolvedRec?.wrongCount, 1)

    // 5. Attempt 4: Q1 answered wrong again -> reopens to ACTIVE and increments wrongCount to 2
    const save4 = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_4,
      quizSetId: set.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: set.title,
      completedAtIso: '2026-12-30T11:00:00.000Z',
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T10:59:00.000Z',
        },
      ],
    })
    assert.equal(save4.mistakeSync?.reopenedCount, 1)

    const reopenedRec = await testDb.orm.public.MistakeRecord.first({ questionId: Q1 })
    assert.equal(reopenedRec?.status, 'ACTIVE')
    assert.equal(reopenedRec?.wrongCount, 2)
    assert.equal(reopenedRec?.resolvedAt, null)
    assert.equal(reopenedRec?.resolvedReason, null)
  })

  it('supports manual resolve/reopen, recursive folder + tag filtering, sort order preservation, selected IDs, and cascade delete', async () => {
    const jpRoot = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const jpN4 = await createFolder(testDb, { name: 'N4', parentId: jpRoot.id })
    const itRoot = await createFolder(testDb, { name: 'CNTT', parentId: null })

    const setJp = await importQuizSet(testDb, {
      folderId: jpN4.id,
      rawJson: JSON.stringify({
        title: 'Kanji N4',
        questions: [
          {
            id: Q1,
            question: 'Kanji câu 1',
            options: [
              { text: 'A1', isCorrect: true },
              { text: 'B1', isCorrect: false },
            ],
          },
          {
            id: Q2,
            question: 'Kanji câu 2',
            options: [
              { text: 'A2', isCorrect: true },
              { text: 'B2', isCorrect: false },
            ],
          },
        ],
      }),
      newTagNames: ['kanji-n4', 'on-thi'],
    })

    await importQuizSet(testDb, {
      folderId: itRoot.id,
      rawJson: JSON.stringify({
        title: 'Mạng máy tính',
        questions: [
          {
            id: Q3,
            question: 'TCP thuộc tầng nào?',
            options: [
              { text: 'Transport', isCorrect: true },
              { text: 'Network', isCorrect: false },
            ],
          },
        ],
      }),
      newTagNames: ['on-thi'],
    })

    const q1Opts = await loadOptions(Q1)
    const q2Opts = await loadOptions(Q2)
    const q3Opts = await loadOptions(Q3)

    // Make Q1 wrong twice (older), Q2 wrong once (newest), Q3 wrong once (middle)
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: setJp.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: setJp.title,
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-28T08:00:00.000Z',
        },
        {
          questionId: Q2,
          selectedOptionIds: [q2Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T10:00:00.000Z',
        },
      ],
    })

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_2,
      quizSetId: null,
      sourceType: 'CUSTOM_PRACTICE',
      sourceTitle: 'Tổng hợp',
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-28T09:00:00.000Z',
        },
        {
          questionId: Q3,
          selectedOptionIds: [q3Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-29T09:00:00.000Z',
        },
      ],
    })

    // 1. Recursive parent folder query (jpRoot includes jpN4) + sort by wrongCount desc keeps table order when shuffle=false
    const byParent = await fetchMistakePracticeQuiz(testDb, {
      folderId: jpRoot.id,
      sortField: 'wrongCount',
      sortDirection: 'desc',
      shuffleQuestions: false,
    })
    assert.equal(byParent.ok, true)
    assert.equal(byParent.data.sourceType, 'MISTAKE_REVIEW')
    assert.deepEqual(
      byParent.data.questions.map((q) => q.id),
      [Q1, Q2],
    )

    // 2. Tag AND vs OR filter
    const tags = await testDb.orm.public.Tag.select('id', 'normalizedName').all()
    const kanjiTagId = tags.find((t) => t.normalizedName === 'kanji-n4')!.id
    const examTagId = tags.find((t) => t.normalizedName === 'on-thi')!.id

    const orQuiz = await fetchMistakePracticeQuiz(testDb, {
      tagIds: [kanjiTagId, examTagId],
      tagMatchMode: 'any',
      sortField: 'lastWrongAt',
      sortDirection: 'desc',
      shuffleQuestions: false,
    })
    assert.equal(orQuiz.ok, true)
    assert.deepEqual(
      orQuiz.data.questions.map((q) => q.id),
      [Q2, Q3, Q1],
    )

    const andQuiz = await fetchMistakePracticeQuiz(testDb, {
      tagIds: [kanjiTagId, examTagId],
      tagMatchMode: 'all',
      limit: 1,
      sortField: 'wrongCount',
      sortDirection: 'desc',
      shuffleQuestions: false,
    })
    assert.equal(andQuiz.ok, true)
    assert.equal(andQuiz.poolQuestionCount, 2)
    assert.deepEqual(
      andQuiz.data.questions.map((q) => q.id),
      [Q1],
    )

    // 3. Explicit selectedQuestionIds
    const selectedQuiz = await fetchMistakePracticeQuiz(testDb, {
      selectedQuestionIds: [Q3],
      shuffleQuestions: false,
    })
    assert.equal(selectedQuiz.ok, true)
    assert.deepEqual(
      selectedQuiz.data.questions.map((q) => q.id),
      [Q3],
    )

    // 3b. Shuffle + limit samples exact non-duplicate subset from pool
    const shuffledSubset = await fetchMistakePracticeQuiz(
      testDb,
      {
        limit: 2,
        shuffleQuestions: true,
      },
      { rng: () => 0.25 },
    )
    assert.equal(shuffledSubset.ok, true)
    assert.equal(shuffledSubset.poolQuestionCount, 3)
    assert.equal(shuffledSubset.data.questions.length, 2)
    assert.equal(new Set(shuffledSubset.data.questions.map((q) => q.id)).size, 2)

    // 4. Missing folder returns FOLDER_NOT_FOUND
    const badFolder = await fetchMistakePracticeQuiz(testDb, {
      folderId: MISSING_UUID,
    })
    assert.equal(badFolder.ok, false)
    assert.equal(badFolder.code, 'FOLDER_NOT_FOUND')

    // 5. Manual mark resolved (bulk) & reopen
    const resolved = await markMistakesResolved(testDb, { questionIds: [Q1, Q2] })
    assert.equal(resolved.updatedCount, 2)
    const countsAfterResolve = await fetchActiveMistakeCount(testDb)
    assert.equal(countsAfterResolve.activeCount, 1)
    assert.equal(countsAfterResolve.resolvedCount, 2)

    const jpEmpty = await fetchMistakePracticeQuiz(testDb, { folderId: jpRoot.id })
    assert.equal(jpEmpty.ok, false)
    assert.equal(jpEmpty.code, 'NO_MATCHING_MISTAKES')

    const reopened = await reopenMistakes(testDb, { questionIds: [Q1] })
    assert.equal(reopened.updatedCount, 1)
    const q1Rec = await testDb.orm.public.MistakeRecord.first({ questionId: Q1 })
    assert.equal(q1Rec?.status, 'ACTIVE')
    assert.equal(q1Rec?.wrongCount, 2)
    assert.equal(q1Rec?.resolvedAt, null)

    // 6. Deleting original question cascades deletion of its MistakeRecord
    await deleteQuestion(testDb, { questionId: Q3 })
    const q3Rec = await testDb.orm.public.MistakeRecord.first({ questionId: Q3 })
    assert.equal(q3Rec, null)
  })

  it('verifies migration backfill SQL reproduces identical ACTIVE/RESOLVED states from historical AttemptAnswers', async () => {
    const folder = await createFolder(testDb, { name: 'Backfill Test', parentId: null })
    const set = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: JSON.stringify({
        title: 'Đề lịch sử cũ',
        questions: [
          {
            id: Q1,
            question: 'Câu 1 sai 2 lần rồi đúng có gợi ý -> ACTIVE',
            hint: 'Gợi ý 1',
            options: [
              { text: 'Đúng', isCorrect: true },
              { text: 'Sai', isCorrect: false },
            ],
          },
          {
            id: Q2,
            question: 'Câu 2 sai 1 lần rồi đúng không gợi ý -> RESOLVED',
            options: [
              { text: 'Đúng', isCorrect: true },
              { text: 'Sai', isCorrect: false },
            ],
          },
        ],
      }),
    })

    const q1Opts = await loadOptions(Q1)
    const q2Opts = await loadOptions(Q2)

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: set.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: set.title,
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-27T08:00:00.000Z',
        },
        {
          questionId: Q2,
          selectedOptionIds: [q2Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-27T08:05:00.000Z',
        },
      ],
    })

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_2,
      quizSetId: set.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: set.title,
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-28T08:00:00.000Z',
        },
        {
          questionId: Q2,
          selectedOptionIds: [q2Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-28T08:05:00.000Z',
        },
      ],
    })

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_3,
      quizSetId: set.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: set.title,
      answers: [
        {
          questionId: Q1,
          selectedOptionIds: [q1Opts[0]!.id],
          isCorrect: true,
          usedHint: true,
          answeredAtIso: '2026-12-29T08:00:00.000Z',
        },
      ],
    })

    // Wipe MistakeRecord to simulate a pre-M10 DB and run the exact backfill SQL
    await testDb.orm.public.MistakeRecord.where(all()).deleteAll()

    const precheck = await testDb.query(
      testDb.raw.sql`
        SELECT aa.question_id AS id
        FROM public.attempt_answers aa
        INNER JOIN public.questions q ON q.id = aa.question_id
        WHERE aa.is_correct = false
          AND NOT EXISTS (
            SELECT 1
            FROM public.mistake_records mr
            WHERE mr.question_id = aa.question_id
          )
        LIMIT 1
      `
        .returnsRow({ id: 'pg/uuid@1' })
        .build(),
    )
    assert.equal(precheck.length, 1)

    await testDb.execute(
      testDb.raw.sql`
        WITH valid_answers AS (
          SELECT aa.id, aa.question_id, aa.is_correct, aa.used_hint, aa.answered_at
          FROM public.attempt_answers aa
          INNER JOIN public.questions q ON q.id = aa.question_id
        ),
        wrong_stats AS (
          SELECT
            question_id,
            COUNT(*)::int4 AS wrong_count,
            MIN(answered_at) AS first_wrong_at,
            MAX(answered_at) AS last_wrong_at
          FROM valid_answers
          WHERE is_correct = false
          GROUP BY question_id
        ),
        latest_wrong AS (
          SELECT DISTINCT ON (question_id)
            question_id,
            answered_at AS last_wrong_at,
            id AS last_wrong_id
          FROM valid_answers
          WHERE is_correct = false
          ORDER BY question_id, answered_at DESC, id DESC
        ),
        resolved_after_last_wrong AS (
          SELECT
            va.question_id,
            MIN(va.answered_at) AS resolved_at
          FROM valid_answers va
          INNER JOIN latest_wrong lw ON lw.question_id = va.question_id
          WHERE va.is_correct = true
            AND va.used_hint = false
            AND (
              va.answered_at > lw.last_wrong_at
              OR (va.answered_at = lw.last_wrong_at AND va.id > lw.last_wrong_id)
            )
          GROUP BY va.question_id
        )
        INSERT INTO public.mistake_records (
          id, question_id, status, wrong_count, first_wrong_at, last_wrong_at,
          resolved_at, resolved_reason, created_at, updated_at
        )
        SELECT
          gen_random_uuid(),
          ws.question_id,
          CASE WHEN r.resolved_at IS NOT NULL THEN 'RESOLVED' ELSE 'ACTIVE' END,
          ws.wrong_count,
          ws.first_wrong_at,
          ws.last_wrong_at,
          r.resolved_at,
          CASE WHEN r.resolved_at IS NOT NULL THEN 'AUTO_CORRECT' ELSE NULL END,
          ws.first_wrong_at,
          COALESCE(r.resolved_at, ws.last_wrong_at)
        FROM wrong_stats ws
        LEFT JOIN resolved_after_last_wrong r ON r.question_id = ws.question_id
        ON CONFLICT (question_id) DO NOTHING
      `
        .affectedCount()
        .build(),
    )

    const postcheck = await testDb.query(
      testDb.raw.sql`
        SELECT aa.question_id AS id
        FROM public.attempt_answers aa
        INNER JOIN public.questions q ON q.id = aa.question_id
        WHERE aa.is_correct = false
          AND NOT EXISTS (
            SELECT 1
            FROM public.mistake_records mr
            WHERE mr.question_id = aa.question_id
          )
        LIMIT 1
      `
        .returnsRow({ id: 'pg/uuid@1' })
        .build(),
    )
    assert.equal(postcheck.length, 0)

    const m1 = await testDb.orm.public.MistakeRecord.first({ questionId: Q1 })
    const m2 = await testDb.orm.public.MistakeRecord.first({ questionId: Q2 })
    assert.equal(m1?.status, 'ACTIVE')
    assert.equal(m1?.wrongCount, 2)
    assert.equal(m1?.resolvedAt, null)
    assert.equal(m2?.status, 'RESOLVED')
    assert.equal(m2?.wrongCount, 1)
    assert.equal(m2?.resolvedReason, 'AUTO_CORRECT')
    assert.equal(m2?.resolvedAt?.toISOString(), '2026-12-28T08:05:00.000Z')
  })
})
