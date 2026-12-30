import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { fetchEditableQuizSet } from '../../features/editor/queries'
import { createQuestion, updateQuestion } from '../../features/editor/service'
import { createFolder } from '../../features/folders/service'
import { saveQuizAttempt } from '../../features/history/service'
import {
  exportFolderBranch,
  exportFullBackup,
  exportQuizSet,
} from '../../features/import-export/export-service'
import { importFolderBranch, restoreFullBackup } from '../../features/import-export/restore-service'
import { importQuizSet } from '../../features/import-export/service'
import {
  fetchMistakePracticeQuiz,
  fetchMistakeWorkspaceData,
} from '../../features/mistakes/queries'
import { fetchPracticeQuizSet } from '../../features/quiz/queries'
import { fetchCustomPracticeQuiz } from '../../features/search/queries'
import { EXPORT_SCHEMA_VERSION } from '../../lib/export-json-schema'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const Q_SC = '0196a000-0000-7000-8000-000000000001'
const Q_MC = '0196a000-0000-7000-8000-000000000002'
const Q_TF = '0196a000-0000-7000-8000-000000000003'
const Q_TF_SHORT = '0196a000-0000-7000-8000-000000000004'
const Q_FB = '0196a000-0000-7000-8000-000000000005'
const ATTEMPT_1 = '0196a000-0000-7000-8000-000000000101'
const ATTEMPT_2 = '0196a000-0000-7000-8000-000000000102'

function buildMixedQuizJson() {
  return JSON.stringify({
    title: 'Đề hỗn hợp 4 dạng bài M13',
    description: 'Kiểm thử toàn trình SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, FILL_BLANK',
    tags: ['m13', 'postgresql'],
    questions: [
      {
        id: Q_SC,
        // Legacy M1 format (no "type" property -> SINGLE_CHOICE)
        question: 'Mã HTTP khi tạo mới tài nguyên thành công?',
        hint: 'Nhóm 2xx',
        explanation: '201 Created',
        options: [
          { text: '201 Created', isCorrect: true, explanation: 'Đúng.' },
          { text: '200 OK', isCorrect: false, explanation: 'Sai.' },
          { text: '204 No Content', isCorrect: false, explanation: 'Sai.' },
          { text: '400 Bad Request', isCorrect: false, explanation: 'Sai.' },
        ],
      },
      {
        id: Q_MC,
        type: 'MULTIPLE_CHOICE',
        question: 'Chọn các phương thức HTTP có tính idempotent:',
        hint: 'Loại trừ POST',
        explanation: 'GET, PUT và DELETE là idempotent.',
        options: [
          { text: 'GET', isCorrect: true, explanation: 'Đúng.' },
          { text: 'PUT', isCorrect: true, explanation: 'Đúng.' },
          { text: 'DELETE', isCorrect: true, explanation: 'Đúng.' },
          { text: 'POST', isCorrect: false, explanation: 'Sai.' },
        ],
      },
      {
        id: Q_TF,
        type: 'TRUE_FALSE',
        question: 'PostgreSQL hỗ trợ kiểu dữ liệu `jsonb`.',
        hint: 'Nhớ các kiểu JSON của Postgres',
        options: [
          { text: 'Đúng', isCorrect: true, explanation: 'Đúng.' },
          { text: 'Sai', isCorrect: false, explanation: 'Sai.' },
        ],
      },
      {
        id: Q_TF_SHORT,
        type: 'TRUE_FALSE',
        question: 'HTTP 401 và 403 có ý nghĩa giống hệt nhau.',
        hint: 'AuthN vs AuthZ',
        correctAnswer: false,
        explanation: '401 là chưa xác thực, 403 là không đủ quyền.',
      },
      {
        id: Q_FB,
        type: 'FILL_BLANK',
        question: 'Lệnh đo thời gian thực thi thật trong PostgreSQL là `____`.',
        hint: 'EXPLAIN + ...',
        acceptedAnswers: ['EXPLAIN ANALYZE', 'EXPLAIN (ANALYZE)'],
        caseSensitive: true,
        explanation: 'EXPLAIN ANALYZE chạy thật truy vấn.',
      },
    ],
  })
}

describe('M13 multi-question-types integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('supports Import -> Practice -> Custom Practice -> Editor CRUD (preserving ID) across all 4 question types', async () => {
    const folder = await createFolder(testDb, { name: 'CNTT M13', parentId: null })
    const imported = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: buildMixedQuizJson(),
      newTagNames: ['m13'],
    })
    assert.equal(imported.questionCount, 5)
    assert.equal(imported.preservedQuestionIdCount, 5)

    // 1. Practice query loads all 5 questions without skipping any
    const practice = await fetchPracticeQuizSet(testDb, imported.quizSetId)
    assert.ok(practice)
    assert.equal(practice.skippedInvalidQuestionCount, 0)
    assert.equal(practice.questions.length, 5)
    assert.deepEqual(
      practice.questions.map((q) => ({ id: q.id, type: q.type, caseSensitive: q.caseSensitive })),
      [
        { id: Q_SC, type: 'SINGLE_CHOICE', caseSensitive: false },
        { id: Q_MC, type: 'MULTIPLE_CHOICE', caseSensitive: false },
        { id: Q_TF, type: 'TRUE_FALSE', caseSensitive: false },
        { id: Q_TF_SHORT, type: 'TRUE_FALSE', caseSensitive: false },
        { id: Q_FB, type: 'FILL_BLANK', caseSensitive: true },
      ],
    )

    // 2. Custom practice collects all 4 types across folders
    const customRes = await fetchCustomPracticeQuiz(testDb, {
      folderId: folder.id,
      tagIds: [],
      tagMatchMode: 'any',
      limit: null,
      shuffleQuestions: false,
    })
    assert.equal(customRes.ok, true)
    if (customRes.ok) {
      assert.equal(customRes.data.skippedInvalidQuestionCount, 0)
      assert.equal(customRes.data.questions.length, 5)
      assert.equal(customRes.data.questions.find((q) => q.id === Q_FB)?.caseSensitive, true)
    }

    // 3. Editor creates a new FILL_BLANK question and updates Q_FB preserving its fixed ID
    const createdFb = await createQuestion(testDb, {
      quizSetId: imported.quizSetId,
      type: 'FILL_BLANK',
      caseSensitive: false,
      content: 'Cách đọc Hiragana của 図書館?',
      hint: 'Thư viện',
      explanation: 'としょかん',
      options: [
        { text: 'としょかん', isCorrect: true },
        { text: '図書館', isCorrect: true },
      ],
    })
    assert.equal(createdFb.type, 'FILL_BLANK')
    assert.equal(createdFb.caseSensitive, false)
    assert.equal(createdFb.options.length, 2)

    const updatedFb = await updateQuestion(testDb, {
      questionId: Q_FB,
      type: 'FILL_BLANK',
      caseSensitive: false,
      content: 'Lệnh đo thời gian chạy thật của SQL trên PostgreSQL là `____`.',
      hint: 'EXPLAIN + ANALYZE',
      explanation: 'Đã cập nhật giải thích.',
      options: [
        { text: 'EXPLAIN ANALYZE', isCorrect: true },
        { text: 'EXPLAIN (ANALYZE)', isCorrect: true },
        { text: 'EXPLAIN (ANALYZE, BUFFERS)', isCorrect: true },
      ],
    })
    assert.equal(updatedFb.id, Q_FB)
    assert.equal(updatedFb.type, 'FILL_BLANK')
    assert.equal(updatedFb.caseSensitive, false)
    assert.equal(updatedFb.options.length, 3)

    const editable = await fetchEditableQuizSet(testDb, imported.quizSetId)
    assert.ok(editable)
    assert.equal(editable.questions.length, 6)
    assert.equal(editable.questions.find((q) => q.id === Q_FB)?.caseSensitive, false)
  })

  it('tracks History and Mistake Bank lifecycle for MULTIPLE_CHOICE, TRUE_FALSE, and FILL_BLANK (including empty selectedOptionIds when FILL_BLANK is wrong)', async () => {
    const folder = await createFolder(testDb, { name: 'Ôn tập', parentId: null })
    const imported = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: buildMixedQuizJson(),
    })

    const practice = await fetchPracticeQuizSet(testDb, imported.quizSetId)
    assert.ok(practice)
    const mcQ = practice.questions.find((q) => q.id === Q_MC)!
    const tfQ = practice.questions.find((q) => q.id === Q_TF)!
    const fbQ = practice.questions.find((q) => q.id === Q_FB)!

    const mcWrongOpt = mcQ.options.find((o) => !o.isCorrect)!
    const mcCorrectOpts = mcQ.options.filter((o) => o.isCorrect)
    const tfWrongOpt = tfQ.options.find((o) => !o.isCorrect)!
    const tfCorrectOpt = tfQ.options.find((o) => o.isCorrect)!
    const fbPrimaryOpt = fbQ.options[0]!

    // 1. Attempt 1: MC wrong, TF wrong, FILL_BLANK wrong (empty selectedOptionIds + submittedText)
    const save1 = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: imported.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: imported.title,
      answers: [
        {
          questionId: Q_MC,
          selectedOptionIds: [mcCorrectOpts[0]!.id, mcWrongOpt.id],
          submittedText: null,
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T10:00:00.000Z',
        },
        {
          questionId: Q_TF,
          selectedOptionIds: [tfWrongOpt.id],
          submittedText: null,
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T10:01:00.000Z',
        },
        {
          questionId: Q_FB,
          selectedOptionIds: [],
          submittedText: 'EXPLAIN ONLY',
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-30T10:02:00.000Z',
        },
      ],
    })
    assert.equal(save1.wrongCount, 3)
    assert.equal(save1.mistakeSync?.addedCount, 3)

    // 2. Mistake Bank workspace & practice session include all 3 types cleanly
    const workspace = await fetchMistakeWorkspaceData(testDb)
    assert.equal(workspace.ok, true)
    assert.equal(workspace.activeCount, 3)
    assert.equal(
      workspace.items.every((item) => item.isValidForPractice),
      true,
    )
    const fbMistake = workspace.items.find((item) => item.questionId === Q_FB)
    assert.equal(fbMistake?.question.type, 'FILL_BLANK')
    assert.equal(fbMistake?.question.caseSensitive, true)

    const mistakePractice = await fetchMistakePracticeQuiz(testDb, {
      shuffleQuestions: false,
    })
    assert.equal(mistakePractice.ok, true)
    if (mistakePractice.ok) {
      assert.equal(mistakePractice.data.questions.length, 3)
      assert.equal(mistakePractice.data.skippedInvalidQuestionCount, 0)
    }

    // 3. Edit Q_FB while in Mistake Bank -> link preserved
    await updateQuestion(testDb, {
      questionId: Q_FB,
      type: 'FILL_BLANK',
      caseSensitive: false,
      content: 'Câu điền từ đã sửa chính tả',
      hint: 'EXPLAIN + ANALYZE',
      explanation: 'Giải thích mới',
      options: [{ id: fbPrimaryOpt.id, text: 'EXPLAIN ANALYZE', isCorrect: true }],
    })

    const workspaceAfterEdit = await fetchMistakeWorkspaceData(testDb)
    assert.equal(workspaceAfterEdit.activeCount, 3)
    assert.equal(
      workspaceAfterEdit.items.find((i) => i.questionId === Q_FB)?.question.content,
      'Câu điền từ đã sửa chính tả',
    )

    // 4. Attempt 2 (Mistake Review): answer all 3 correctly without hint -> auto-resolved
    const save2 = await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_2,
      quizSetId: null,
      sourceType: 'MISTAKE_REVIEW',
      sourceTitle: 'Ôn Kho câu sai',
      answers: [
        {
          questionId: Q_MC,
          selectedOptionIds: mcCorrectOpts.map((o) => o.id),
          submittedText: null,
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T11:00:00.000Z',
        },
        {
          questionId: Q_TF,
          selectedOptionIds: [tfCorrectOpt.id],
          submittedText: null,
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T11:01:00.000Z',
        },
        {
          questionId: Q_FB,
          selectedOptionIds: [fbPrimaryOpt.id],
          submittedText: 'explain analyze',
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T11:02:00.000Z',
        },
      ],
    })
    assert.equal(save2.mistakeSync?.autoResolvedCount, 3)

    const workspaceAfterResolve = await fetchMistakeWorkspaceData(testDb)
    assert.equal(workspaceAfterResolve.activeCount, 0)
    assert.equal(workspaceAfterResolve.resolvedCount, 3)
  })

  it('round-trips Export Level 1, Level 2, Level 3 (v4) for all 4 types and restores legacy v3 backup cleanly', async () => {
    const folderA = await createFolder(testDb, { name: 'Nguồn M13', parentId: null })
    const folderB = await createFolder(testDb, { name: 'Đích M13', parentId: null })

    const imported = await importQuizSet(testDb, {
      folderId: folderA.id,
      rawJson: buildMixedQuizJson(),
    })

    // Save 1 attempt with FILL_BLANK wrong answer to test backup preservation
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: imported.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: imported.title,
      answers: [
        {
          questionId: Q_FB,
          selectedOptionIds: [],
          submittedText: 'wrong text',
          isCorrect: false,
          usedHint: true,
          answeredAtIso: '2026-12-30T10:00:00.000Z',
        },
      ],
    })

    // 1. Level 1 Export -> verify FILL_BLANK uses acceptedAnswers + caseSensitive -> re-import into folderB
    const lv1 = await exportQuizSet(testDb, imported.quizSetId)
    assert.equal(lv1.payload.schemaVersion, EXPORT_SCHEMA_VERSION)
    const exportedFb = lv1.payload.questions.find((q) => q.id === Q_FB)
    assert.ok(exportedFb && exportedFb.type === 'FILL_BLANK')
    assert.deepEqual(exportedFb.acceptedAnswers, ['EXPLAIN ANALYZE', 'EXPLAIN (ANALYZE)'])
    assert.equal(exportedFb.caseSensitive, true)

    const reimportedLv1 = await importQuizSet(testDb, {
      folderId: folderB.id,
      rawJson: JSON.stringify(lv1.payload),
    })
    assert.equal(reimportedLv1.questionCount, 5)
    const practiceB = await fetchPracticeQuizSet(testDb, reimportedLv1.quizSetId)
    assert.equal(practiceB?.questions.length, 5)
    assert.equal(practiceB?.questions.find((q) => q.type === 'FILL_BLANK')?.caseSensitive, true)

    // 2. Level 2 Folder Branch Export -> Import back cleanly
    const lv2 = await exportFolderBranch(testDb, folderA.id)
    const branchRes = await importFolderBranch(testDb, {
      kind: 'folder_branch',
      rawJson: JSON.stringify(lv2.payload),
      targetParentFolderId: null,
    })
    assert.equal(branchRes.quizSetCount, 1)
    assert.equal(branchRes.questionCount, 5)

    // 3. Level 3 Full Backup (latest schemaVersion) -> Replace restore -> verify full fidelity
    const lv3 = await exportFullBackup(testDb, { includeAssets: false })
    assert.equal(lv3.payload.schemaVersion, EXPORT_SCHEMA_VERSION)

    await resetTestDatabase(testDb)
    const restoredV4 = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: JSON.stringify(lv3.payload),
      mode: 'replace',
      confirmReplace: true,
    })
    assert.equal(restoredV4.restored.questions, 15) // 5 in folderA + 5 in folderB + 5 in branch copy
    assert.equal(restoredV4.restored.attemptAnswers, 1)
    assert.equal(restoredV4.restored.mistakeRecords, 1)

    const restoredPractice = await fetchPracticeQuizSet(testDb, imported.quizSetId)
    assert.equal(restoredPractice?.questions.length, 5)
    assert.equal(restoredPractice?.questions.find((q) => q.id === Q_FB)?.caseSensitive, true)

    const restoredAnswer = await testDb.orm.public.AttemptAnswer.where({
      attemptId: ATTEMPT_1,
    }).first()
    assert.equal(restoredAnswer?.submittedText, 'wrong text')
    assert.deepEqual(restoredAnswer?.selectedOptionIds, [])

    // 4. Regression: Restore a legacy v3 backup where questions omit "caseSensitive"
    const legacyV3Raw = JSON.parse(JSON.stringify(lv3.payload)) as Record<string, unknown>
    legacyV3Raw['schemaVersion'] = 3
    const legacyData = legacyV3Raw['data'] as Record<string, unknown>
    const legacyQuestions = legacyData['questions'] as Array<Record<string, unknown>>
    for (const q of legacyQuestions) {
      delete q['caseSensitive']
    }

    await resetTestDatabase(testDb)
    const restoredV3 = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: JSON.stringify(legacyV3Raw),
      mode: 'replace',
      confirmReplace: true,
    })
    assert.equal(restoredV3.schemaVersion, 3)
    const qAfterV3 = await fetchPracticeQuizSet(testDb, imported.quizSetId)
    assert.equal(qAfterV3?.questions.find((q) => q.id === Q_FB)?.caseSensitive, false)
  })
})
