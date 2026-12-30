import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { fetchEditableQuizSet } from '../../features/editor/queries'
import {
  EditorServiceError,
  createQuestion,
  createQuizSet,
  deleteQuestion,
  reorderQuestions,
  updateQuestion,
  updateQuizSetMeta,
} from '../../features/editor/service'
import { createFolder } from '../../features/folders/service'
import { fetchQuizAttemptById } from '../../features/history/queries'
import { saveQuizAttempt } from '../../features/history/service'
import { importQuizSet } from '../../features/import-export/service'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const MISSING_UUID = '0195d000-0000-7000-8000-999999999999'
const ATTEMPT_1 = '0195d000-0000-7000-8000-000000000001'
const ATTEMPT_2 = '0195d000-0000-7000-8000-000000000002'

describe('editor integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('creates an empty quiz set, updates metadata, and fetches nested ancestors', async () => {
    const parent = await createFolder(testDb, { name: 'JLPT', parentId: null })
    const child = await createFolder(testDb, { name: 'N3 Ngữ pháp', parentId: parent.id })

    const created = await createQuizSet(testDb, {
      folderId: child.id,
      title: '  Bộ đề soạn tay đầu tiên  ',
      description: '  Mô tả ban đầu  ',
    })

    assert.equal(created.folderId, child.id)
    assert.equal(created.title, 'Bộ đề soạn tay đầu tiên')
    assert.equal(created.description, 'Mô tả ban đầu')

    const loaded = await fetchEditableQuizSet(testDb, created.id)
    assert.ok(loaded)
    assert.equal(loaded.quizSet.id, created.id)
    assert.equal(loaded.folder.id, child.id)
    assert.equal(loaded.folder.name, 'N3 Ngữ pháp')
    assert.deepEqual(loaded.ancestors, [
      { id: parent.id, name: 'JLPT' },
      { id: child.id, name: 'N3 Ngữ pháp' },
    ])
    assert.deepEqual(loaded.questions, [])

    const updated = await updateQuizSetMeta(testDb, {
      quizSetId: created.id,
      title: 'Bộ đề đã đổi tên',
      description: '   ',
    })
    assert.equal(updated.title, 'Bộ đề đã đổi tên')
    assert.equal(updated.description, null)
    assert.ok(Date.parse(updated.updatedAt) >= Date.parse(created.updatedAt))

    assert.equal(await fetchEditableQuizSet(testDb, 'bad-uuid'), null)
    assert.equal(await fetchEditableQuizSet(testDb, MISSING_UUID), null)

    await assert.rejects(
      () => createQuizSet(testDb, { folderId: MISSING_UUID, title: 'Không có thư mục' }),
      (err: unknown) => err instanceof EditorServiceError && err.code === 'FOLDER_NOT_FOUND',
    )
    await assert.rejects(
      () => updateQuizSetMeta(testDb, { quizSetId: MISSING_UUID, title: 'Không có bộ đề' }),
      (err: unknown) => err instanceof EditorServiceError && err.code === 'QUIZ_SET_NOT_FOUND',
    )
  })

  it('appends new questions with sequential positions and touches QuizSet.updatedAt', async () => {
    const folder = await createFolder(testDb, { name: 'CNTT', parentId: null })
    const quizSet = await createQuizSet(testDb, { folderId: folder.id, title: 'SQL Cơ bản' })

    const q1 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu hỏi 1: `SELECT` dùng để làm gì?',
      hint: 'Đọc dữ liệu',
      explanation: 'Dùng để truy vấn dữ liệu từ bảng.',
      options: [
        { text: 'Truy vấn dữ liệu', isCorrect: true, explanation: 'Đúng' },
        { text: 'Xóa bảng', isCorrect: false, explanation: 'Sai, đó là DROP TABLE' },
      ],
    })

    const q2 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu hỏi 2: Khóa chính là gì?',
      options: [
        { text: 'Định danh duy nhất mỗi dòng', isCorrect: true },
        { text: 'Cột luôn cho phép NULL', isCorrect: false },
        { text: 'Tên của database', isCorrect: false },
      ],
    })

    assert.equal(q1.position, 0)
    assert.equal(q1.attemptAnswerCount, 0)
    assert.equal(q1.type, 'SINGLE_CHOICE')
    assert.equal(q1.imageUrl, null)
    assert.equal(q1.options.length, 2)
    assert.deepEqual(
      q1.options.map((o) => o.position),
      [0, 1],
    )

    assert.equal(q2.position, 1)
    assert.equal(q2.hint, null)
    assert.equal(q2.explanation, null)
    assert.equal(q2.options.length, 3)

    const loaded = await fetchEditableQuizSet(testDb, quizSet.id)
    assert.ok(loaded)
    assert.equal(loaded.questions.length, 2)
    assert.deepEqual(
      loaded.questions.map((q) => q.id),
      [q1.id, q2.id],
    )
    assert.ok(Date.parse(loaded.quizSet.updatedAt) >= Date.parse(quizSet.updatedAt))

    await assert.rejects(
      () =>
        createQuestion(testDb, {
          quizSetId: MISSING_UUID,
          content: 'Không tồn tại',
          options: [
            { text: 'A', isCorrect: true },
            { text: 'B', isCorrect: false },
          ],
        }),
      (err: unknown) => err instanceof EditorServiceError && err.code === 'QUIZ_SET_NOT_FOUND',
    )
  })

  it('updateQuestion preserves Question.id, retained QuestionOption.ids, imageUrl/explanationImageUrl, foreign option isolation, and AttemptAnswer history', async () => {
    const folder = await createFolder(testDb, { name: 'Bảo toàn dữ liệu', parentId: null })
    const imported = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: JSON.stringify({
        title: 'Đề có ảnh & lịch sử',
        questions: [
          {
            question: 'Câu 1 gốc',
            hint: 'Gợi ý gốc',
            explanation: 'Giải thích gốc',
            imageUrl: 'https://example.com/question-1.png',
            explanationImageUrl: '/api/uploads/explain-1.png',
            options: [
              { text: 'Đáp án A gốc', isCorrect: true, explanation: 'Giải thích A' },
              { text: 'Đáp án B gốc', isCorrect: false, explanation: 'Giải thích B' },
              { text: 'Đáp án C sẽ bị xóa', isCorrect: false, explanation: 'Giải thích C' },
            ],
          },
          {
            question: 'Câu 2 độc lập',
            options: [
              { text: 'Câu 2 - A', isCorrect: true },
              { text: 'Câu 2 - B', isCorrect: false },
            ],
          },
        ],
      }),
    })

    const before = await fetchEditableQuizSet(testDb, imported.quizSetId)
    assert.ok(before)
    const q1Before = before.questions[0]!
    const q2Before = before.questions[1]!
    const [optA, optB, optC] = q1Before.options
    const foreignOptFromQ2 = q2Before.options[0]!

    // Record a completed attempt referencing q1 and optA
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: imported.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: imported.title,
      completedAtIso: '2026-12-30T04:00:00.000Z',
      answers: [
        {
          questionId: q1Before.id,
          selectedOptionIds: [optA!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T03:59:00.000Z',
        },
      ],
    })

    // Update q1:
    // - swap order of optB & optA, flip correct answer to optB
    // - remove optC
    // - add a brand new option (id: null)
    // - pass foreignOptFromQ2.id (must NOT hijack q2's option; should create a new option on q1)
    const updated = await updateQuestion(testDb, {
      questionId: q1Before.id,
      content: 'Câu 1 đã chỉnh sửa **Markdown**',
      hint: null,
      explanation: 'Giải thích mới chi tiết hơn',
      options: [
        {
          id: optB!.id.toUpperCase(),
          text: 'Đáp án B mới (đúng)',
          isCorrect: true,
          explanation: 'Nay B mới đúng',
        },
        {
          id: optA!.id,
          text: 'Đáp án A mới (sai)',
          isCorrect: false,
          explanation: 'A không còn đúng',
        },
        {
          id: null,
          text: 'Đáp án D mới thêm',
          isCorrect: false,
          explanation: 'Giải thích D',
        },
        {
          id: foreignOptFromQ2.id,
          text: 'Đáp án dùng ID lạ',
          isCorrect: false,
          explanation: null,
        },
      ],
    })

    // 1. Question identity & media URLs preserved
    assert.equal(updated.id, q1Before.id)
    assert.equal(updated.type, 'SINGLE_CHOICE')
    assert.equal(updated.imageUrl, 'https://example.com/question-1.png')
    assert.equal(updated.explanationImageUrl, '/api/uploads/explain-1.png')
    assert.equal(updated.content, 'Câu 1 đã chỉnh sửa **Markdown**')
    assert.equal(updated.hint, null)
    assert.equal(updated.explanation, 'Giải thích mới chi tiết hơn')
    assert.equal(updated.attemptAnswerCount, 1)

    // 2. Retained QuestionOption IDs preserved at their new positions
    assert.equal(updated.options.length, 4)
    assert.equal(updated.options[0]?.id, optB!.id)
    assert.equal(updated.options[0]?.isCorrect, true)
    assert.equal(updated.options[0]?.position, 0)
    assert.equal(updated.options[1]?.id, optA!.id)
    assert.equal(updated.options[1]?.isCorrect, false)
    assert.equal(updated.options[1]?.position, 1)

    // 3. Removed option C is gone, new options got fresh IDs (never hijacking q2's option)
    const optionIds = updated.options.map((o) => o.id)
    assert.equal(optionIds.includes(optC!.id), false)
    assert.equal(optionIds.includes(foreignOptFromQ2.id), false)

    // 4. Question 2's option was completely untouched
    const q2AfterOpt = await testDb.orm.public.QuestionOption.first({ id: foreignOptFromQ2.id })
    assert.ok(q2AfterOpt)
    assert.equal(q2AfterOpt.questionId, q2Before.id)
    assert.equal(q2AfterOpt.text, 'Câu 2 - A')

    // 5. History remains linked and completely intact
    const attempt = await fetchQuizAttemptById(testDb, ATTEMPT_1)
    assert.ok(attempt)
    assert.equal(attempt.correctWithoutHintCount, 1)
    assert.equal(attempt.wrongCount, 0)
    assert.equal(attempt.answers.length, 1)
    assert.equal(attempt.answers[0]?.questionId, q1Before.id)
    assert.deepEqual(attempt.answers[0]?.selectedOptionIds, [optA!.id])
    assert.equal(attempt.answers[0]?.isCorrect, true)

    await assert.rejects(
      () =>
        updateQuestion(testDb, {
          questionId: MISSING_UUID,
          content: 'Không tồn tại',
          options: [
            { text: 'A', isCorrect: true },
            { text: 'B', isCorrect: false },
          ],
        }),
      (err: unknown) => err instanceof EditorServiceError && err.code === 'QUESTION_NOT_FOUND',
    )
  })

  it('deleteQuestion preserves QuizAttempt/AttemptAnswer via SET NULL, re-indexes positions, and allows deleting down to 0 questions', async () => {
    const folder = await createFolder(testDb, { name: 'Xóa câu hỏi', parentId: null })
    const quizSet = await createQuizSet(testDb, { folderId: folder.id, title: 'Bộ đề 3 câu' })

    const q0 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu 0',
      options: [
        { text: 'Đúng 0', isCorrect: true },
        { text: 'Sai 0', isCorrect: false },
      ],
    })
    const q1 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu 1',
      options: [
        { text: 'Đúng 1', isCorrect: true },
        { text: 'Sai 1', isCorrect: false },
      ],
    })
    const q2 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu 2',
      options: [
        { text: 'Đúng 2', isCorrect: true },
        { text: 'Sai 2', isCorrect: false },
      ],
    })

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_2,
      quizSetId: quizSet.id,
      sourceType: 'QUIZ_SET',
      sourceTitle: quizSet.title,
      completedAtIso: '2026-12-30T05:00:00.000Z',
      answers: [
        {
          questionId: q0.id,
          selectedOptionIds: [q0.options[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T04:58:00.000Z',
        },
        {
          questionId: q1.id,
          selectedOptionIds: [q1.options[1]!.id],
          isCorrect: false,
          usedHint: true,
          answeredAtIso: '2026-12-30T04:59:00.000Z',
        },
      ],
    })

    // Delete first question (q0) which has 1 history answer
    const del0 = await deleteQuestion(testDb, { questionId: q0.id })
    assert.deepEqual(del0, {
      deletedQuestionId: q0.id,
      quizSetId: quizSet.id,
      detachedHistoryCount: 1,
      remainingQuestionCount: 2,
    })

    // Check cascaded options are gone
    const orphanOptions = await testDb.orm.public.QuestionOption.where({ questionId: q0.id }).all()
    assert.equal(orphanOptions.length, 0)

    // Check history preserved with questionId = null for q0, still linked for q1
    const attempt = await fetchQuizAttemptById(testDb, ATTEMPT_2)
    assert.ok(attempt)
    assert.equal(attempt.totalQuestions, 2)
    assert.equal(attempt.correctWithoutHintCount, 1)
    assert.equal(attempt.wrongCount, 1)
    assert.equal(attempt.answers.length, 2)
    assert.equal(attempt.answers[0]?.questionId, null)
    assert.equal(attempt.answers[0]?.isCorrect, true)
    assert.equal(attempt.answers[1]?.questionId, q1.id)
    assert.equal(attempt.answers[1]?.usedHint, true)

    // Check remaining questions re-indexed continuously to 0, 1
    const afterFirstDelete = await fetchEditableQuizSet(testDb, quizSet.id)
    assert.ok(afterFirstDelete)
    assert.deepEqual(
      afterFirstDelete.questions.map((q) => ({ id: q.id, position: q.position })),
      [
        { id: q1.id, position: 0 },
        { id: q2.id, position: 1 },
      ],
    )

    // Delete remaining questions all the way down to 0
    const del1 = await deleteQuestion(testDb, { questionId: q1.id })
    assert.equal(del1.detachedHistoryCount, 1)
    assert.equal(del1.remainingQuestionCount, 1)

    const del2 = await deleteQuestion(testDb, { questionId: q2.id })
    assert.equal(del2.detachedHistoryCount, 0)
    assert.equal(del2.remainingQuestionCount, 0)

    const emptySet = await fetchEditableQuizSet(testDb, quizSet.id)
    assert.ok(emptySet)
    assert.deepEqual(emptySet.questions, [])

    // Adding a question after clearing to 0 restarts at position 0
    const recreated = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu mới sau khi xóa sạch',
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    })
    assert.equal(recreated.position, 0)

    await assert.rejects(
      () => deleteQuestion(testDb, { questionId: MISSING_UUID }),
      (err: unknown) => err instanceof EditorServiceError && err.code === 'QUESTION_NOT_FOUND',
    )
  })

  it('reorderQuestions updates positions accurately and rejects REORDER_MISMATCH', async () => {
    const folder = await createFolder(testDb, { name: 'Sắp xếp', parentId: null })
    const quizSet = await createQuizSet(testDb, { folderId: folder.id, title: 'Bộ đề sắp xếp' })
    const otherSet = await createQuizSet(testDb, { folderId: folder.id, title: 'Bộ đề khác' })

    const q0 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu 0',
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    })
    const q1 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu 1',
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    })
    const q2 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu 2',
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    })
    const foreignQuestion = await createQuestion(testDb, {
      quizSetId: otherSet.id,
      content: 'Câu của bộ đề khác',
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    })

    const reordered = await reorderQuestions(testDb, {
      quizSetId: quizSet.id,
      orderedQuestionIds: [q2.id, q0.id, q1.id],
    })

    assert.equal(reordered.quizSetId, quizSet.id)
    assert.deepEqual(reordered.positions, [
      { id: q2.id, position: 0 },
      { id: q0.id, position: 1 },
      { id: q1.id, position: 2 },
    ])

    const loaded = await fetchEditableQuizSet(testDb, quizSet.id)
    assert.ok(loaded)
    assert.deepEqual(
      loaded.questions.map((q) => ({ id: q.id, position: q.position })),
      [
        { id: q2.id, position: 0 },
        { id: q0.id, position: 1 },
        { id: q1.id, position: 2 },
      ],
    )

    // Subset (missing one ID) -> REORDER_MISMATCH
    await assert.rejects(
      () =>
        reorderQuestions(testDb, {
          quizSetId: quizSet.id,
          orderedQuestionIds: [q2.id, q0.id],
        }),
      (err: unknown) => err instanceof EditorServiceError && err.code === 'REORDER_MISMATCH',
    )

    // Same length but contains foreign question ID -> REORDER_MISMATCH
    await assert.rejects(
      () =>
        reorderQuestions(testDb, {
          quizSetId: quizSet.id,
          orderedQuestionIds: [q2.id, q0.id, foreignQuestion.id],
        }),
      (err: unknown) => err instanceof EditorServiceError && err.code === 'REORDER_MISMATCH',
    )

    // Non-existent quiz set -> QUIZ_SET_NOT_FOUND
    await assert.rejects(
      () =>
        reorderQuestions(testDb, {
          quizSetId: MISSING_UUID,
          orderedQuestionIds: [q0.id],
        }),
      (err: unknown) => err instanceof EditorServiceError && err.code === 'QUIZ_SET_NOT_FOUND',
    )
  })
})
