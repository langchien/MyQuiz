import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import {
  FolderServiceError,
  createFolder,
  deleteFolder,
  deleteQuizSet,
  moveFolder,
  moveQuizSet,
  renameFolder,
} from '../../features/folders/service'
import { buildFolderTree, getFolderAncestors } from '../../features/folders/tree'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

async function seedQuizSetWithHistory(folderId: string, title: string) {
  const quizSet = await testDb.orm.public.QuizSet.create({
    folderId,
    title,
    description: 'Bộ đề mẫu phục vụ integration test',
  })

  const question = await testDb.orm.public.Question.create({
    quizSetId: quizSet.id,
    type: 'SINGLE_CHOICE',
    content: 'Cách đọc đúng của 出発 là gì?',
    hint: 'Biến âm hàng は sau っ.',
    position: 0,
  })

  const optionCorrect = await testDb.orm.public.QuestionOption.create({
    questionId: question.id,
    text: 'しゅっぱつ',
    isCorrect: true,
    explanation: 'Đúng.',
    position: 0,
  })

  await testDb.orm.public.QuestionOption.create({
    questionId: question.id,
    text: 'しゅつはつ',
    isCorrect: false,
    explanation: 'Sai.',
    position: 1,
  })

  const attempt = await testDb.orm.public.QuizAttempt.create({
    quizSetId: quizSet.id,
    sourceType: 'QUIZ_SET',
    sourceTitle: quizSet.title,
    totalQuestions: 1,
    correctWithoutHintCount: 1,
    correctWithHintCount: 0,
    wrongCount: 0,
  })

  const answer = await testDb.orm.public.AttemptAnswer.create({
    attemptId: attempt.id,
    questionId: question.id,
    selectedOptionIds: [optionCorrect.id],
    isCorrect: true,
    usedHint: false,
  })

  return { quizSet, question, optionCorrect, attempt, answer }
}

describe('folders integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('creates multi-level folders (4 levels), assigns positions, and builds tree accurately', async () => {
    const jp = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const it = await createFolder(testDb, { name: 'CNTT', parentId: null })
    const n4 = await createFolder(testDb, { name: 'N4', parentId: jp.id })
    const n3 = await createFolder(testDb, { name: 'N3', parentId: jp.id })
    const kanji = await createFolder(testDb, { name: 'Kanji', parentId: n4.id })
    const compound = await createFolder(testDb, { name: 'Từ ghép', parentId: kanji.id })

    assert.equal(jp.position, 0)
    assert.equal(it.position, 1)
    assert.equal(n4.position, 0)
    assert.equal(n3.position, 1)

    const allFolders = await testDb.orm.public.Folder.select(
      'id',
      'name',
      'parentId',
      'position',
    ).all()
    const tree = buildFolderTree(allFolders, [])

    assert.equal(tree.length, 2)
    assert.equal(tree[0]?.name, 'Tiếng Nhật')
    assert.equal(tree[0]?.children[0]?.name, 'N4')
    assert.equal(tree[0]?.children[0]?.children[0]?.name, 'Kanji')
    assert.equal(tree[0]?.children[0]?.children[0]?.children[0]?.name, 'Từ ghép')

    const breadcrumb = getFolderAncestors(allFolders, compound.id)
    assert.deepEqual(
      breadcrumb.map((item) => item.name),
      ['Tiếng Nhật', 'N4', 'Kanji', 'Từ ghép'],
    )
  })

  it('enforces sibling duplicate name checks while allowing same name in different branches', async () => {
    const jp = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const n4 = await createFolder(testDb, { name: 'N4', parentId: jp.id })
    const n3 = await createFolder(testDb, { name: 'N3', parentId: jp.id })

    const vocabN4 = await createFolder(testDb, { name: 'Từ vựng', parentId: n4.id })
    const vocabN3 = await createFolder(testDb, { name: 'Từ vựng', parentId: n3.id })
    assert.equal(vocabN4.name, 'Từ vựng')
    assert.equal(vocabN3.name, 'Từ vựng')

    // Case-insensitive duplicate in same parent should be rejected
    await assert.rejects(
      () => createFolder(testDb, { name: '  từ vựng  ', parentId: n4.id }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'DUPLICATE_NAME',
    )

    // Renaming to same name with different case is allowed
    const recased = await renameFolder(testDb, { id: vocabN4.id, name: 'TỪ VỰNG' })
    assert.equal(recased.name, 'TỪ VỰNG')

    // Renaming to collide with sibling is rejected
    await createFolder(testDb, { name: 'Ngữ pháp', parentId: n4.id })
    await assert.rejects(
      () => renameFolder(testDb, { id: vocabN4.id, name: 'ngữ pháp' }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'DUPLICATE_NAME',
    )
  })

  it('moves folders across branches/root and blocks self or descendant cycles', async () => {
    const jp = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const it = await createFolder(testDb, { name: 'CNTT', parentId: null })
    const n4 = await createFolder(testDb, { name: 'N4', parentId: jp.id })
    const kanji = await createFolder(testDb, { name: 'Kanji', parentId: n4.id })
    const compound = await createFolder(testDb, { name: 'Từ ghép', parentId: kanji.id })

    // Block moving into self
    await assert.rejects(
      () => moveFolder(testDb, { id: jp.id, targetParentId: jp.id }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'CYCLE_DETECTED',
    )

    // Block moving into direct child
    await assert.rejects(
      () => moveFolder(testDb, { id: jp.id, targetParentId: n4.id }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'CYCLE_DETECTED',
    )

    // Block moving into deep descendant (3 levels down)
    await assert.rejects(
      () => moveFolder(testDb, { id: jp.id, targetParentId: compound.id }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'CYCLE_DETECTED',
    )

    // Move Kanji branch under CNTT
    const movedToIt = await moveFolder(testDb, { id: kanji.id, targetParentId: it.id })
    assert.equal(movedToIt.parentId, it.id)

    // Verify descendant stays attached to Kanji
    const compoundRow = await testDb.orm.public.Folder.first({ id: compound.id })
    assert.equal(compoundRow?.parentId, kanji.id)

    // Move Kanji up to root
    const movedToRoot = await moveFolder(testDb, { id: kanji.id, targetParentId: null })
    assert.equal(movedToRoot.parentId, null)

    // No-op move to current parent succeeds cleanly
    const noop = await moveFolder(testDb, { id: kanji.id, targetParentId: null })
    assert.equal(noop.parentId, null)
  })

  it('moves and deletes quiz sets while preserving QuizAttempt and AttemptAnswer history', async () => {
    const folderA = await createFolder(testDb, { name: 'Thư mục A', parentId: null })
    const folderB = await createFolder(testDb, { name: 'Thư mục B', parentId: null })

    const seeded = await seedQuizSetWithHistory(folderA.id, 'Đề Kanji N4 #1')

    const moved = await moveQuizSet(testDb, {
      id: seeded.quizSet.id,
      targetFolderId: folderB.id,
    })
    assert.equal(moved.folderId, folderB.id)

    const reloadedSet = await testDb.orm.public.QuizSet.first({ id: seeded.quizSet.id })
    assert.equal(reloadedSet?.folderId, folderB.id)

    // Delete quiz set and verify learning history stays intact (Invariant #1)
    const deleted = await deleteQuizSet(testDb, { id: seeded.quizSet.id })
    assert.equal(deleted.folderId, folderB.id)

    assert.equal(await testDb.orm.public.QuizSet.first({ id: seeded.quizSet.id }), null)
    assert.equal(await testDb.orm.public.Question.first({ id: seeded.question.id }), null)

    const preservedAttempt = await testDb.orm.public.QuizAttempt.first({ id: seeded.attempt.id })
    assert.ok(preservedAttempt)
    assert.equal(preservedAttempt.quizSetId, null)
    assert.equal(preservedAttempt.sourceTitle, 'Đề Kanji N4 #1')

    const preservedAnswer = await testDb.orm.public.AttemptAnswer.first({ id: seeded.answer.id })
    assert.ok(preservedAnswer)
    assert.equal(preservedAnswer.questionId, null)
    assert.equal(preservedAnswer.isCorrect, true)
  })

  it('deletes empty folders directly and enforces restrict / move_to_parent / delete_recursive safely', async () => {
    // 1. Empty folder deletes cleanly with default restrict mode
    const emptyFolder = await createFolder(testDb, { name: 'Trống', parentId: null })
    const emptyRes = await deleteFolder(testDb, { id: emptyFolder.id, mode: 'restrict' })
    assert.equal(emptyRes.deletedFolderCount, 1)
    assert.equal(await testDb.orm.public.Folder.first({ id: emptyFolder.id }), null)

    // 2. Non-empty folder blocked in restrict mode
    const jp = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const n4 = await createFolder(testDb, { name: 'N4', parentId: jp.id })
    const kanji = await createFolder(testDb, { name: 'Kanji', parentId: n4.id })
    const n4Set = await seedQuizSetWithHistory(n4.id, 'Đề tổng hợp N4')

    await assert.rejects(
      () => deleteFolder(testDb, { id: n4.id, mode: 'restrict' }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'FOLDER_NOT_EMPTY',
    )

    // 3. move_to_parent on non-root folder promotes child folder + direct quiz set up to parent (jp)
    const moveUpRes = await deleteFolder(testDb, { id: n4.id, mode: 'move_to_parent' })
    assert.equal(moveUpRes.deletedFolderCount, 1)
    assert.equal(moveUpRes.movedFolderCount, 1)
    assert.equal(moveUpRes.movedQuizSetCount, 1)
    assert.equal(moveUpRes.parentId, jp.id)

    assert.equal(await testDb.orm.public.Folder.first({ id: n4.id }), null)
    assert.equal((await testDb.orm.public.Folder.first({ id: kanji.id }))?.parentId, jp.id)
    assert.equal((await testDb.orm.public.QuizSet.first({ id: n4Set.quizSet.id }))?.folderId, jp.id)

    // 4. move_to_parent on root folder with direct quiz sets requires reassignQuizSetsToFolderId
    await assert.rejects(
      () => deleteFolder(testDb, { id: jp.id, mode: 'move_to_parent' }),
      (error: unknown) =>
        error instanceof FolderServiceError && error.code === 'REASSIGN_TARGET_REQUIRED',
    )

    await assert.rejects(
      () =>
        deleteFolder(testDb, {
          id: jp.id,
          mode: 'move_to_parent',
          reassignQuizSetsToFolderId: jp.id,
        }),
      (error: unknown) =>
        error instanceof FolderServiceError && error.code === 'INVALID_REASSIGN_TARGET',
    )

    const archive = await createFolder(testDb, { name: 'Lưu trữ', parentId: null })
    const rootMoveRes = await deleteFolder(testDb, {
      id: jp.id,
      mode: 'move_to_parent',
      reassignQuizSetsToFolderId: archive.id,
    })
    assert.equal(rootMoveRes.deletedFolderCount, 1)
    assert.equal(rootMoveRes.movedFolderCount, 1)
    assert.equal(rootMoveRes.movedQuizSetCount, 1)
    assert.equal((await testDb.orm.public.Folder.first({ id: kanji.id }))?.parentId, null)
    assert.equal(
      (await testDb.orm.public.QuizSet.first({ id: n4Set.quizSet.id }))?.folderId,
      archive.id,
    )

    // 5. delete_recursive wipes an entire multi-level branch without touching sibling branches or history
    const subA = await createFolder(testDb, { name: 'Nhánh con A', parentId: kanji.id })
    const subB = await createFolder(testDb, { name: 'Nhánh cháu B', parentId: subA.id })
    const deepSeeded = await seedQuizSetWithHistory(subB.id, 'Đề cháu sâu')

    const recursiveRes = await deleteFolder(testDb, { id: kanji.id, mode: 'delete_recursive' })
    assert.equal(recursiveRes.deletedFolderCount, 3)
    assert.equal(recursiveRes.deletedQuizSetCount, 1)

    // Deleted branch is gone
    assert.equal(await testDb.orm.public.Folder.first({ id: kanji.id }), null)
    assert.equal(await testDb.orm.public.Folder.first({ id: subA.id }), null)
    assert.equal(await testDb.orm.public.Folder.first({ id: subB.id }), null)
    assert.equal(await testDb.orm.public.QuizSet.first({ id: deepSeeded.quizSet.id }), null)

    // Sibling branch & its quiz set are untouched
    assert.ok(await testDb.orm.public.Folder.first({ id: archive.id }))
    assert.ok(await testDb.orm.public.QuizSet.first({ id: n4Set.quizSet.id }))

    // Historical attempt for deleted deep quiz set is preserved
    const preservedDeepAttempt = await testDb.orm.public.QuizAttempt.first({
      id: deepSeeded.attempt.id,
    })
    assert.ok(preservedDeepAttempt)
    assert.equal(preservedDeepAttempt.quizSetId, null)
  })

  it('rejects name collisions on move/promote and missing IDs gracefully', async () => {
    const missingId = '01950000-0000-7000-8000-999999999999'

    await assert.rejects(
      () => createFolder(testDb, { name: 'Con mồ côi', parentId: missingId }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'PARENT_NOT_FOUND',
    )

    await assert.rejects(
      () => renameFolder(testDb, { id: missingId, name: 'Tên mới' }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'FOLDER_NOT_FOUND',
    )

    await assert.rejects(
      () => moveQuizSet(testDb, { id: missingId, targetFolderId: missingId }),
      (error: unknown) =>
        error instanceof FolderServiceError && error.code === 'QUIZ_SET_NOT_FOUND',
    )

    const branchA = await createFolder(testDb, { name: 'Nhánh A', parentId: null })
    const branchB = await createFolder(testDb, { name: 'Nhánh B', parentId: null })
    const dupInA = await createFolder(testDb, { name: 'Kanji', parentId: branchA.id })
    await createFolder(testDb, { name: 'kanji', parentId: branchB.id })

    // Moving Kanji from A into B collides with existing kanji in B
    await assert.rejects(
      () => moveFolder(testDb, { id: dupInA.id, targetParentId: branchB.id }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'DUPLICATE_NAME',
    )

    // Deleting branchA with move_to_parent when a child collides with an existing root folder name
    await createFolder(testDb, { name: 'Trùng gốc', parentId: null })
    await createFolder(testDb, { name: 'trùng gốc', parentId: branchA.id })

    await assert.rejects(
      () => deleteFolder(testDb, { id: branchA.id, mode: 'move_to_parent' }),
      (error: unknown) => error instanceof FolderServiceError && error.code === 'DUPLICATE_NAME',
    )
  })
})
