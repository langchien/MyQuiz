import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { createQuizSet, deleteQuestion } from '../../features/editor/service'
import { createFolder, deleteQuizSet } from '../../features/folders/service'
import { saveQuizAttempt } from '../../features/history/service'
import { MAX_BRANCH_IMPORT_BYTES } from '../../features/import-export/export-schemas'
import {
  ExportServiceError,
  exportFolderBranch,
  exportFullBackup,
  exportQuizSet,
  getBackupOverviewStats,
} from '../../features/import-export/export-service'
import {
  RestoreServiceError,
  importFolderBranch,
  restoreFullBackup,
} from '../../features/import-export/restore-service'
import { importQuizSet } from '../../features/import-export/service'
import { createTag } from '../../features/tags/service'
import { markMistakesResolved } from '../../features/mistakes/service'
import {
  EXPORT_SCHEMA_VERSION,
  validateFolderBranchJson,
  validateFullBackupJson,
} from '../../lib/export-json-schema'
import { validateQuizImportJson } from '../../lib/quiz-json-schema'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const Q_UUID_1 = '0195c000-0000-7000-8000-000000000001'
const Q_UUID_2 = '0195c000-0000-7000-8000-000000000002'
const Q_UUID_3 = '0195c000-0000-7000-8000-000000000003'
const ATTEMPT_1 = '0195c000-0000-7000-8000-000000000101'
const ATTEMPT_2 = '0195c000-0000-7000-8000-000000000102'
const ATTEMPT_LOCAL = '0195c000-0000-7000-8000-000000000103'
const MISSING_UUID = '0195c000-0000-7000-8000-999999999999'

describe('M9 export & restore integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('Level 1: exports a clean quiz set (no history), re-imports via M3 cleanly, and blocks empty set export', async () => {
    const folderA = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const folderB = await createFolder(testDb, { name: 'Bản sao', parentId: null })

    const imported = await importQuizSet(testDb, {
      folderId: folderA.id,
      rawJson: JSON.stringify({
        title: 'Kanji N4 — Biến âm',
        description: 'Đề có lịch sử nhưng xuất ra phải là đề trắng',
        questions: [
          {
            id: Q_UUID_1,
            type: 'SINGLE_CHOICE',
            question: 'Cách đọc đúng của **出発** là gì?',
            hint: 'Chú ý âm ngắt っ.',
            explanation: '出発 = しゅっぱつ.',
            imageUrl: 'https://example.com/q1.png',
            explanationImageUrl: '/api/uploads/q1-exp.png',
            options: [
              { text: 'しゅっぱつ', isCorrect: true, explanation: 'Đúng.' },
              { text: 'しゅつはつ', isCorrect: false, explanation: 'Sai.' },
            ],
          },
          {
            id: Q_UUID_2,
            type: 'SINGLE_CHOICE',
            question: 'Mã HTTP khi tạo mới tài nguyên bằng `POST`?',
            hint: 'Nhóm 2xx.',
            options: [
              { text: '`201 Created`', isCorrect: true, explanation: 'Đúng.' },
              { text: '`200 OK`', isCorrect: false, explanation: 'Sai.' },
            ],
          },
        ],
      }),
      newTagNames: ['kanji-n4', 'on-thi'],
    })

    // Record a learning attempt to prove Level 1 export stays history-free
    const q1Options = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_1 })
      .orderBy((o) => o.position.asc())
      .all()
    const q2Options = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_2 })
      .orderBy((o) => o.position.asc())
      .all()

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: imported.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: imported.title,
      answers: [
        {
          questionId: Q_UUID_1,
          selectedOptionIds: [q1Options[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T08:10:00.000Z',
        },
        {
          questionId: Q_UUID_2,
          selectedOptionIds: [q2Options[1]!.id],
          isCorrect: false,
          usedHint: true,
          answeredAtIso: '2026-12-30T08:11:00.000Z',
        },
      ],
    })

    const exported = await exportQuizSet(testDb, imported.quizSetId)
    assert.equal(exported.payload.schemaVersion, EXPORT_SCHEMA_VERSION)
    assert.equal(exported.payload.exportType, 'quiz_set')
    assert.equal(exported.payload.title, 'Kanji N4 — Biến âm')
    assert.deepEqual(exported.payload.tags, ['kanji-n4', 'on-thi'])
    assert.equal(exported.payload.questions.length, 2)
    assert.equal(exported.payload.questions[0]?.id, Q_UUID_1)
    assert.equal(exported.payload.questions[0]?.imageUrl, 'https://example.com/q1.png')
    assert.equal(exported.payload.questions[0]?.explanationImageUrl, '/api/uploads/q1-exp.png')
    assert.equal('quizAttempts' in exported.payload, false)
    assert.equal('attempts' in exported.payload, false)

    // Re-import directly via M3 validator & importQuizSet into another folder on the same DB
    const rawExported = JSON.stringify(exported.payload)
    const m3Validation = validateQuizImportJson(rawExported)
    assert.equal(m3Validation.valid, true)
    assert.equal(m3Validation.errors.length, 0)
    assert.deepEqual(m3Validation.data?.tags, ['kanji-n4', 'on-thi'])

    const reimported = await importQuizSet(testDb, {
      folderId: folderB.id,
      rawJson: rawExported,
      newTagNames: m3Validation.data?.tags ?? [],
    })
    assert.equal(reimported.questionCount, 2)
    assert.equal(reimported.regeneratedDuplicateIdCount, 2)
    assert.equal(reimported.tagCount, 2)

    // Original quiz set & attempt history remain untouched
    const originalAttempt = await testDb.orm.public.QuizAttempt.first({ id: ATTEMPT_1 })
    assert.equal(originalAttempt?.quizSetId, imported.quizSetId)
    assert.equal(originalAttempt?.wrongCount, 1)

    // Empty quiz set is blocked on Level 1 export
    const emptySet = await createQuizSet(testDb, {
      folderId: folderA.id,
      title: 'Bộ đề rỗng chưa thêm câu',
      description: null,
      tagIds: [],
      newTagNames: [],
    })
    await assert.rejects(
      () => exportQuizSet(testDb, emptySet.id),
      (err: unknown) => err instanceof ExportServiceError && err.code === 'QUIZ_SET_EMPTY',
    )

    await assert.rejects(
      () => exportQuizSet(testDb, 'not-a-uuid'),
      (err: unknown) => err instanceof ExportServiceError && err.code === 'VALIDATION_ERROR',
    )
    await assert.rejects(
      () => exportQuizSet(testDb, MISSING_UUID),
      (err: unknown) => err instanceof ExportServiceError && err.code === 'QUIZ_SET_NOT_FOUND',
    )
  })

  it('Level 2: exports a 3-level folder branch (incl. empty folder & empty set, no history) and re-imports on same DB and clean DB', async () => {
    const root = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const n4 = await createFolder(testDb, { name: 'N4', parentId: root.id })
    const kanji = await createFolder(testDb, { name: 'Kanji', parentId: n4.id })
    await createFolder(testDb, { name: 'Ngữ pháp (trống)', parentId: n4.id })

    // Empty quiz set inside root
    await createQuizSet(testDb, {
      folderId: root.id,
      title: 'Đề đang soạn dở',
      description: null,
      tagIds: [],
      newTagNames: ['jlpt'],
    })

    // Full quiz set inside depth-3 folder
    const setInKanji = await importQuizSet(testDb, {
      folderId: kanji.id,
      rawJson: JSON.stringify({
        title: 'Kanji N4 — Bài 1',
        questions: [
          {
            id: Q_UUID_1,
            question: 'Nghĩa của **出発**?',
            hint: 'Bắt đầu chuyến đi.',
            options: [
              { text: 'Khởi hành', isCorrect: true, explanation: 'Đúng.' },
              { text: 'Kết thúc', isCorrect: false, explanation: 'Sai.' },
            ],
          },
        ],
      }),
      newTagNames: ['kanji-n4', 'jlpt'],
    })

    // Save history on setInKanji to confirm Level 2 does not export or alter history
    const opts = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_1 }).all()
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: setInKanji.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: setInKanji.title,
      answers: [
        {
          questionId: Q_UUID_1,
          selectedOptionIds: [opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T09:00:00.000Z',
        },
      ],
    })

    const exported = await exportFolderBranch(testDb, root.id)
    assert.equal(exported.payload.exportType, 'folder_branch')
    assert.equal(exported.payload.rootFolder.name, 'Tiếng Nhật')
    assert.equal(exported.payload.rootFolder.quizSets.length, 1)
    assert.equal(exported.payload.rootFolder.quizSets[0]?.questions.length, 0)
    assert.equal(exported.payload.rootFolder.children.length, 1)
    assert.equal(exported.payload.rootFolder.children[0]?.name, 'N4')
    assert.equal(exported.payload.rootFolder.children[0]?.children.length, 2)
    assert.equal('quizAttempts' in exported.payload, false)

    const rawBranchJson = JSON.stringify(exported.payload)
    const branchValidation = validateFolderBranchJson(rawBranchJson)
    assert.equal(branchValidation.valid, true)
    assert.equal(branchValidation.summary.folderCount, 4)
    assert.equal(branchValidation.summary.quizSetCount, 2)
    assert.equal(branchValidation.summary.questionCount, 1)

    // 1. Re-import on the SAME DB at root level -> auto-renames root to avoid sibling collision
    const sameDbImport = await importFolderBranch(testDb, {
      kind: 'folder_branch',
      rawJson: rawBranchJson,
      targetParentFolderId: null,
    })
    assert.equal(sameDbImport.rootFolderName, 'Tiếng Nhật (Bản sao)')
    assert.equal(sameDbImport.renamedFrom, 'Tiếng Nhật')
    assert.equal(sameDbImport.folderCount, 4)
    assert.equal(sameDbImport.quizSetCount, 2)
    assert.equal(sameDbImport.questionCount, 1)
    assert.equal(sameDbImport.createdTagCount, 0)
    assert.equal(sameDbImport.reusedTagCount, 2)
    assert.equal(sameDbImport.regeneratedQuestionIdCount, 1)

    // Existing attempt history untouched
    const attemptCountSameDb = await testDb.orm.public.QuizAttempt.aggregate((a) => ({
      count: a.count(),
    }))
    assert.equal(attemptCountSameDb.count, 1)

    // 2. Re-import on a CLEAN DB -> keeps original root name & preserves fixed question UUID
    await resetTestDatabase(testDb)
    const cleanDbImport = await importFolderBranch(testDb, {
      kind: 'folder_branch',
      rawJson: rawBranchJson,
      targetParentFolderId: null,
    })
    assert.equal(cleanDbImport.rootFolderName, 'Tiếng Nhật')
    assert.equal(cleanDbImport.renamedFrom, null)
    assert.equal(cleanDbImport.folderCount, 4)
    assert.equal(cleanDbImport.quizSetCount, 2)
    assert.equal(cleanDbImport.createdTagCount, 2)
    assert.equal(cleanDbImport.preservedQuestionIdCount, 1)
    assert.equal(cleanDbImport.regeneratedQuestionIdCount, 0)

    const preservedQ = await testDb.orm.public.Question.first({ id: Q_UUID_1 })
    assert.ok(preservedQ)
    assert.equal(preservedQ.content, 'Nghĩa của **出発**?')

    // Non-existent target parent rejected cleanly
    await assert.rejects(
      () =>
        importFolderBranch(testDb, {
          kind: 'folder_branch',
          rawJson: rawBranchJson,
          targetParentFolderId: MISSING_UUID,
        }),
      (err: unknown) =>
        err instanceof RestoreServiceError && err.code === 'TARGET_FOLDER_NOT_FOUND',
    )

    // Oversized payload rejected
    await assert.rejects(
      () =>
        importFolderBranch(testDb, {
          kind: 'folder_branch',
          rawJson: 'x'.repeat(MAX_BRANCH_IMPORT_BYTES + 16),
          targetParentFolderId: null,
        }),
      (err: unknown) => err instanceof RestoreServiceError && err.code === 'PAYLOAD_TOO_LARGE',
    )
  })

  it('Level 3: full backup round-trip in replace mode preserves exact IDs, timestamps, nullable history refs, and clears stale data', async () => {
    const root = await createFolder(testDb, { name: 'Kho CNTT', parentId: null })
    const sub = await createFolder(testDb, { name: 'Mạng máy tính', parentId: root.id })

    const mainSet = await importQuizSet(testDb, {
      folderId: sub.id,
      rawJson: JSON.stringify({
        title: 'TCP & HTTP',
        description: 'Bộ đề chính',
        questions: [
          {
            id: Q_UUID_1,
            question: 'TCP thuộc tầng nào?',
            hint: 'Tầng 4.',
            options: [
              { text: 'Transport', isCorrect: true, explanation: 'Đúng.' },
              { text: 'Network', isCorrect: false, explanation: 'Sai.' },
            ],
          },
          {
            id: Q_UUID_2,
            question: 'Câu sẽ bị xóa sau khi làm bài để kiểm tra questionId=null',
            hint: 'H2',
            options: [
              { text: 'A', isCorrect: true, explanation: 'Đúng.' },
              { text: 'B', isCorrect: false, explanation: 'Sai.' },
            ],
          },
        ],
      }),
      newTagNames: ['network', 'on-thi'],
    })

    const deletedSet = await importQuizSet(testDb, {
      folderId: root.id,
      rawJson: JSON.stringify({
        title: 'Bộ đề sẽ bị xóa sau khi làm bài',
        questions: [
          {
            id: Q_UUID_3,
            question: 'Câu thuộc đề sẽ bị xóa',
            hint: 'H3',
            options: [
              { text: 'Đúng', isCorrect: true, explanation: 'OK' },
              { text: 'Sai', isCorrect: false, explanation: 'NO' },
            ],
          },
        ],
      }),
      newTagNames: ['temp'],
    })

    const q1Opts = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_1 })
      .orderBy((o) => o.position.asc())
      .all()
    const q2Opts = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_2 })
      .orderBy((o) => o.position.asc())
      .all()
    const q3Opts = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_3 })
      .orderBy((o) => o.position.asc())
      .all()

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: mainSet.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: mainSet.title,
      completedAtIso: '2026-12-28T10:30:00.000Z',
      answers: [
        {
          questionId: Q_UUID_1,
          selectedOptionIds: [q1Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-28T10:28:00.000Z',
        },
        {
          questionId: Q_UUID_2,
          selectedOptionIds: [q2Opts[1]!.id],
          isCorrect: false,
          usedHint: true,
          answeredAtIso: '2026-12-28T10:29:00.000Z',
        },
      ],
    })

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_2,
      quizSetId: deletedSet.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: deletedSet.title,
      completedAtIso: '2026-12-29T11:00:00.000Z',
      answers: [
        {
          questionId: Q_UUID_3,
          selectedOptionIds: [q3Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-29T10:59:00.000Z',
        },
      ],
    })

    // Delete Q_UUID_2 and deletedSet so historical records contain real NULL FKs
    await deleteQuestion(testDb, { questionId: Q_UUID_2 })
    await deleteQuizSet(testDb, { id: deletedSet.quizSetId })

    const exported = await exportFullBackup(testDb)
    const rawBackup = JSON.stringify(exported.payload)
    const validated = validateFullBackupJson(rawBackup)
    assert.equal(validated.valid, true)
    assert.equal(exported.payload.stats.folders, 2)
    assert.equal(exported.payload.stats.quizSets, 1)
    assert.equal(exported.payload.stats.questions, 1)
    assert.equal(exported.payload.stats.quizAttempts, 2)
    assert.equal(exported.payload.stats.attemptAnswers, 3)

    // Mutate DB with extra junk data that replace mode must wipe out
    const junkFolder = await createFolder(testDb, { name: 'Thư mục rác', parentId: null })
    await createTag(testDb, { name: 'tag-rac' })
    await createQuizSet(testDb, {
      folderId: junkFolder.id,
      title: 'Bộ đề rác',
      description: null,
      tagIds: [],
      newTagNames: [],
    })

    // Replace without confirmReplace=true must be blocked
    await assert.rejects(
      () =>
        restoreFullBackup(testDb, {
          kind: 'full_backup',
          rawJson: rawBackup,
          mode: 'replace',
          confirmReplace: false,
        }),
      (err: unknown) => err instanceof RestoreServiceError && err.code === 'CONFIRMATION_REQUIRED',
    )

    // Replace with corrupt backup must NOT wipe existing DB
    const corrupt = JSON.parse(rawBackup) as typeof exported.payload
    corrupt.data.quizSets[0]!.folderId = MISSING_UUID
    await assert.rejects(
      () =>
        restoreFullBackup(testDb, {
          kind: 'full_backup',
          rawJson: JSON.stringify(corrupt),
          mode: 'replace',
          confirmReplace: true,
        }),
      (err: unknown) => err instanceof RestoreServiceError && err.code === 'INVALID_BACKUP_JSON',
    )
    const junkStillExists = await testDb.orm.public.Folder.first({ id: junkFolder.id })
    assert.ok(junkStillExists)

    // Execute real replace restore
    const restoreRes = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: rawBackup,
      mode: 'replace',
      confirmReplace: true,
    })
    assert.equal(restoreRes.mode, 'replace')
    assert.equal(restoreRes.restored.folders, 2)
    assert.equal(restoreRes.restored.quizAttempts, 2)
    assert.equal(restoreRes.restored.attemptAnswers, 3)

    // Re-export and compare full logical equality (ignoring exportedAt)
    const afterRestore = await exportFullBackup(testDb)
    assert.deepEqual(afterRestore.payload.stats, exported.payload.stats)
    assert.deepEqual(afterRestore.payload.data, exported.payload.data)

    const overview = await getBackupOverviewStats(testDb)
    assert.equal(overview.ok, true)
    assert.equal(overview.folders, 2)
    assert.equal(overview.quizSets, 1)
    assert.equal(overview.quizAttempts, 2)
  })

  it('Level 3: merge mode preserves local data & history, merges matching folder/tag names, and is idempotent on repeat runs', async () => {
    // 1. Build backup dataset A
    const backupRoot = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const backupSub = await createFolder(testDb, { name: 'N3', parentId: backupRoot.id })
    const backupSet = await importQuizSet(testDb, {
      folderId: backupSub.id,
      rawJson: JSON.stringify({
        title: 'Từ vựng N3 từ Backup',
        questions: [
          {
            id: Q_UUID_1,
            question: 'Câu N3 trong backup',
            hint: 'Gợi ý N3',
            options: [
              { text: 'Đúng N3', isCorrect: true, explanation: 'Đúng' },
              { text: 'Sai N3', isCorrect: false, explanation: 'Sai' },
            ],
          },
        ],
      }),
      newTagNames: ['kanji-n4', 'n3-only'],
    })
    const backupOpts = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_1 }).all()
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: backupSet.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: backupSet.title,
      answers: [
        {
          questionId: Q_UUID_1,
          selectedOptionIds: [backupOpts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-25T10:00:00.000Z',
        },
      ],
    })

    const backupPayload = await exportFullBackup(testDb)
    const rawBackup = JSON.stringify(backupPayload.payload)

    // 2. Reset DB and create distinct LOCAL dataset B (with overlapping folder name "Tiếng Nhật" & tag "KANJI-N4")
    await resetTestDatabase(testDb)
    const localRoot = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const localOther = await createFolder(testDb, { name: 'CNTT Riêng', parentId: null })
    await createTag(testDb, { name: 'KANJI-N4' })

    const localSet = await importQuizSet(testDb, {
      folderId: localOther.id,
      rawJson: JSON.stringify({
        title: 'Bộ đề local không được mất',
        questions: [
          {
            id: Q_UUID_2,
            question: 'Câu hỏi local',
            hint: 'H local',
            options: [
              { text: 'Local A', isCorrect: true, explanation: 'OK' },
              { text: 'Local B', isCorrect: false, explanation: 'NO' },
            ],
          },
        ],
      }),
      newTagNames: ['local-tag'],
    })
    const localOpts = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_2 }).all()
    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_LOCAL,
      quizSetId: localSet.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: localSet.title,
      answers: [
        {
          questionId: Q_UUID_2,
          selectedOptionIds: [localOpts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-30T07:00:00.000Z',
        },
      ],
    })

    // 3. First merge restore
    const merge1 = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: rawBackup,
      mode: 'merge',
    })
    assert.equal(merge1.mode, 'merge')
    assert.equal(merge1.skipped.mergedFolders, 1) // "Tiếng Nhật" merged into localRoot
    assert.equal(merge1.restored.folders, 1) // "N3" added under localRoot
    assert.equal(merge1.skipped.tags, 1) // "kanji-n4" reused local "KANJI-N4"
    assert.equal(merge1.restored.tags, 1) // "n3-only" added
    assert.equal(merge1.restored.quizSets, 1)
    assert.equal(merge1.restored.questions, 1)
    assert.equal(merge1.restored.quizAttempts, 1)

    // Verify N3 folder is attached under localRoot and local data + history remain intact
    const mergedSub = await testDb.orm.public.Folder.first({ id: backupSub.id })
    assert.equal(mergedSub?.parentId, localRoot.id)

    const allAttempts = await testDb.orm.public.QuizAttempt.select('id').all()
    assert.equal(allAttempts.length, 2)
    assert.ok(allAttempts.some((a) => a.id === ATTEMPT_LOCAL))
    assert.ok(allAttempts.some((a) => a.id === ATTEMPT_1))

    // 4. Second merge restore with same backup -> completely idempotent (0 new rows)
    const merge2 = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: rawBackup,
      mode: 'merge',
    })
    assert.equal(merge2.restored.folders, 0)
    assert.equal(merge2.restored.tags, 0)
    assert.equal(merge2.restored.quizSets, 0)
    assert.equal(merge2.restored.questions, 0)
    assert.equal(merge2.restored.quizAttempts, 0)
    assert.equal(merge2.restored.attemptAnswers, 0)
    assert.equal(merge2.skipped.quizSets, 1)
    assert.equal(merge2.skipped.quizAttempts, 1)

    const overviewAfterRepeat = await getBackupOverviewStats(testDb)
    assert.equal(overviewAfterRepeat.folders, 3)
    assert.equal(overviewAfterRepeat.quizSets, 2)
    assert.equal(overviewAfterRepeat.quizAttempts, 2)
  })

  it('Level 3 (M10 v2 + v1 compat): backs up & restores MistakeRecords in replace/merge and replays legacy v1 history', async () => {
    const folder = await createFolder(testDb, { name: 'Ôn thi', parentId: null })
    const set = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: JSON.stringify({
        title: 'Đề ôn Kho câu sai',
        questions: [
          {
            id: Q_UUID_1,
            question: 'Câu 1 sai sẽ còn ACTIVE',
            hint: 'Gợi ý 1',
            options: [
              { text: 'Đúng 1', isCorrect: true, explanation: 'OK' },
              { text: 'Sai 1', isCorrect: false, explanation: 'NO' },
            ],
          },
          {
            id: Q_UUID_2,
            question: 'Câu 2 sai rồi đúng không gợi ý -> RESOLVED',
            hint: 'Gợi ý 2',
            options: [
              { text: 'Đúng 2', isCorrect: true, explanation: 'OK' },
              { text: 'Sai 2', isCorrect: false, explanation: 'NO' },
            ],
          },
        ],
      }),
    })

    const q1Opts = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_1 })
      .orderBy((o) => o.position.asc())
      .all()
    const q2Opts = await testDb.orm.public.QuestionOption.where({ questionId: Q_UUID_2 })
      .orderBy((o) => o.position.asc())
      .all()

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_1,
      quizSetId: set.quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: set.title,
      answers: [
        {
          questionId: Q_UUID_1,
          selectedOptionIds: [q1Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-28T08:00:00.000Z',
        },
        {
          questionId: Q_UUID_2,
          selectedOptionIds: [q2Opts[1]!.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: '2026-12-28T08:01:00.000Z',
        },
      ],
    })

    await saveQuizAttempt(testDb, {
      attemptId: ATTEMPT_2,
      quizSetId: null,
      sourceType: 'MISTAKE_REVIEW',
      sourceTitle: 'Ôn Kho câu sai',
      answers: [
        {
          questionId: Q_UUID_1,
          selectedOptionIds: [q1Opts[0]!.id],
          isCorrect: true,
          usedHint: true,
          answeredAtIso: '2026-12-29T08:00:00.000Z',
        },
        {
          questionId: Q_UUID_2,
          selectedOptionIds: [q2Opts[0]!.id],
          isCorrect: true,
          usedHint: false,
          answeredAtIso: '2026-12-29T08:01:00.000Z',
        },
      ],
    })

    // Export current-version backup (with MistakeRecords)
    const v2Export = await exportFullBackup(testDb)
    assert.equal(v2Export.payload.schemaVersion, EXPORT_SCHEMA_VERSION)
    assert.equal(v2Export.payload.stats.mistakeRecords, 2)

    // 1. Replace restore v2 preserves both MistakeRecords identically
    await resetTestDatabase(testDb)
    const replaceV2 = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: JSON.stringify(v2Export.payload),
      mode: 'replace',
      confirmReplace: true,
    })
    assert.equal(replaceV2.restored.mistakeRecords, 2)
    const m1AfterReplace = await testDb.orm.public.MistakeRecord.first({ questionId: Q_UUID_1 })
    const m2AfterReplace = await testDb.orm.public.MistakeRecord.first({ questionId: Q_UUID_2 })
    assert.equal(m1AfterReplace?.status, 'ACTIVE')
    assert.equal(m2AfterReplace?.status, 'RESOLVED')
    assert.equal(m2AfterReplace?.resolvedReason, 'AUTO_CORRECT')

    // 2. Merge restore v2 preserves newer local status (mark Q1 resolved locally, then merge old backup where Q1 was ACTIVE)
    await markMistakesResolved(testDb, { questionIds: [Q_UUID_1] })
    const mergeV2 = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: JSON.stringify(v2Export.payload),
      mode: 'merge',
    })
    assert.equal(mergeV2.restored.mistakeRecords, 0)
    assert.equal(mergeV2.skipped.mistakeRecords, 2)
    const m1StillManual = await testDb.orm.public.MistakeRecord.first({ questionId: Q_UUID_1 })
    assert.equal(m1StillManual?.status, 'RESOLVED')
    assert.equal(m1StillManual?.resolvedReason, 'MANUAL')

    // 3. Legacy v1 backup (without mistakeRecords) automatically replays AttemptAnswer on replace
    const v1Tables = Object.fromEntries(
      Object.entries(v2Export.payload.data).filter(([key]) => key !== 'mistakeRecords'),
    )
    const legacyV1Raw = JSON.stringify({
      schemaVersion: 1,
      exportType: 'full_backup',
      exportedAt: v2Export.payload.exportedAt,
      app: 'GeminiQuiz',
      data: v1Tables,
    })

    await resetTestDatabase(testDb)
    const replaceV1 = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: legacyV1Raw,
      mode: 'replace',
      confirmReplace: true,
    })
    assert.equal(replaceV1.schemaVersion, 1)
    assert.equal(replaceV1.restored.mistakeRecords, 2)
    const v1M1 = await testDb.orm.public.MistakeRecord.first({ questionId: Q_UUID_1 })
    const v1M2 = await testDb.orm.public.MistakeRecord.first({ questionId: Q_UUID_2 })
    assert.equal(v1M1?.status, 'ACTIVE')
    assert.equal(v1M2?.status, 'RESOLVED')
    assert.equal(v1M2?.resolvedReason, 'AUTO_CORRECT')
  })
})
