import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import {
  fetchDueFlashcardCount,
  fetchFlashcardDeckDetail,
  fetchFlashcardOverviewData,
} from '../../features/flashcards/queries'
import {
  fetchQuizFlashcardDetail,
  fetchQuizFlashcardStudyData,
  fetchQuizSetFlashcardSummary,
} from '../../features/flashcards/quiz-queries'
import {
  createFlashcard,
  createFlashcardDeck,
  deleteFlashcard,
  deleteFlashcardDeck,
  exportFlashcardDeck,
  importFlashcardDeck,
  moveFlashcardDeck,
  recordFlashcardReview,
  reorderFlashcards,
  resetDeckProgress,
  resetQuizSetFlashcardProgress,
  setFlashcardDeckTags,
  setQuizSetFlashcardEnabled,
  updateFlashcard,
} from '../../features/flashcards/service'
import { updateQuestion } from '../../features/editor/service'
import { createFolder, deleteFolder } from '../../features/folders/service'
import { buildFolderTree } from '../../features/folders/tree'
import { saveQuizAttempt } from '../../features/history/service'
import { exportFolderBranch, exportFullBackup } from '../../features/import-export/export-service'
import { importFolderBranch, restoreFullBackup } from '../../features/import-export/restore-service'
import { importQuizSet } from '../../features/import-export/service'
import { fetchSidebarTags } from '../../features/tags/queries'
import { deleteTag } from '../../features/tags/service'
import { EXPORT_SCHEMA_VERSION } from '../../lib/export-json-schema'
import {
  cleanupUnreferencedUploads,
  deleteUploadedImageIfUnreferenced,
  isUploadUrlReferencedInDb,
} from '../../lib/image-cleanup'
import { saveUploadedImageBuffer } from '../../lib/image-storage'
import type { PrismaDb } from '../../lib/prisma'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

// Valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

let testDb: PrismaDb
let tmpUploadDir: string

describe('Flashcards Integration (M14)', () => {
  before(async () => {
    testDb = createTestDb()
    tmpUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gemini-quiz-m14-uploads-'))
    await resetTestDatabase(testDb)
  })

  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    if (testDb) {
      await resetTestDatabase(testDb)
      await testDb.close()
    }
    if (tmpUploadDir) {
      await fs.rm(tmpUploadDir, { recursive: true, force: true })
    }
  })

  it('supports Deck/Card CRUD, preserves card ID & SRS progress on edit, and handles SRS lifecycle', async () => {
    const folderA = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const folderB = await createFolder(testDb, { name: 'Lưu trữ', parentId: null })

    const deck = await createFlashcardDeck(testDb, {
      folderId: folderA.id,
      title: 'Kanji N4',
      description: 'Từ ghép thông dụng',
      newTagNames: ['kanji-n4', 'on-thi'],
    })

    const card1 = await createFlashcard(testDb, {
      deckId: deck.id,
      front: '出発',
      back: 'しゅっぱつ',
      hint: 'Xuất phát',
    })
    const card2 = await createFlashcard(testDb, {
      deckId: deck.id,
      front: '到着',
      back: 'とうちゃく',
      hint: null,
    })

    // Initially both cards are due
    const dueStart = await fetchDueFlashcardCount(testDb)
    assert.equal(dueStart.dueCount, 2)

    // Review card1: AGAIN -> still due, lapseCount = 1
    const t0 = new Date('2026-12-30T10:00:00.000Z')
    const afterAgain = await recordFlashcardReview(
      testDb,
      { cardId: card1.id, rating: 'AGAIN', hadAgainInSession: false },
      { now: t0 },
    )
    assert.equal(afterAgain.progress.status, 'LEARNING')
    assert.equal(afterAgain.progress.lapseCount, 1)
    assert.equal(afterAgain.progress.isDue, true)

    // Graduate card1 in same session -> 1 day interval, no longer due at t0
    const afterPass = await recordFlashcardReview(
      testDb,
      { cardId: card1.id, rating: 'GOOD', hadAgainInSession: true },
      { now: t0 },
    )
    assert.equal(afterPass.progress.intervalDays, 1)
    assert.equal(afterPass.progress.isDue, false)

    // Edit card1 content -> MUST preserve card.id and FlashcardProgress!
    const edited = await updateFlashcard(testDb, {
      cardId: card1.id,
      front: '**出発** (đã sửa)',
      back: '**しゅっぱつ** — Khởi hành',
      hint: 'Xuất + Phát',
      frontImageUrl: null,
      backImageUrl: null,
    })
    assert.equal(edited.id, card1.id)
    assert.equal(edited.progress.intervalDays, 1)
    assert.equal(edited.progress.lapseCount, 1)
    assert.equal(edited.progress.reviewCount, 2)

    // Reorder cards and move deck to folderB
    await reorderFlashcards(testDb, { deckId: deck.id, orderedCardIds: [card2.id, card1.id] })
    await moveFlashcardDeck(testDb, { deckId: deck.id, targetFolderId: folderB.id })

    const detail = await fetchFlashcardDeckDetail(testDb, deck.id, undefined, t0)
    assert.equal(detail?.folder.id, folderB.id)
    assert.equal(detail?.cards[0]?.id, card2.id)
    assert.equal(detail?.cards[1]?.id, card1.id)
    assert.equal(detail?.stats.dueCards, 1)
    assert.equal(detail?.tags.length, 2)

    // Deleting a Tag detaches from FlashcardDeck without deleting the deck
    const firstTagId = detail!.tags[0]!.id
    const tagDel = await deleteTag(testDb, { id: firstTagId })
    assert.equal(tagDel.detachedFlashcardDeckCount, 1)

    // Reset deck progress restores all cards to NEW / due
    const resetRes = await resetDeckProgress(testDb, { deckId: deck.id })
    assert.equal(resetRes.resetCount, 1)
    const afterReset = await fetchDueFlashcardCount(testDb, t0)
    assert.equal(afterReset.dueCount, 2)

    // Delete single card re-packs remaining positions
    await deleteFlashcard(testDb, { cardId: card2.id })
    const afterCardDel = await fetchFlashcardDeckDetail(testDb, deck.id, undefined, t0)
    assert.equal(afterCardDel?.cards.length, 1)
    assert.equal(afterCardDel?.cards[0]?.position, 0)

    // Update tags via setFlashcardDeckTags & delete deck
    await setFlashcardDeckTags(testDb, { deckId: deck.id, newTagNames: ['jlpt'] })
    await deleteFlashcardDeck(testDb, { deckId: deck.id })
    assert.equal(await fetchFlashcardDeckDetail(testDb, deck.id), null)
  })

  it('protects local images referenced by Flashcards and coordinates Folder deletion with QuizSet + FlashcardDeck', async () => {
    const rootFolder = await createFolder(testDb, { name: 'Kho Gốc', parentId: null })
    const childFolder = await createFolder(testDb, { name: 'Nhánh Con', parentId: rootFolder.id })
    const destFolder = await createFolder(testDb, { name: 'Đích', parentId: null })

    const uploaded = await saveUploadedImageBuffer(TINY_PNG, { uploadDir: tmpUploadDir })
    const deck = await createFlashcardDeck(testDb, {
      folderId: childFolder.id,
      title: 'Bộ thẻ có ảnh',
    })
    await createFlashcard(testDb, {
      deckId: deck.id,
      front: 'Sơ đồ TCP',
      back: '3-way handshake',
      frontImageUrl: uploaded.url,
    })

    // Image MUST be reported as referenced and blocked from deletion
    assert.equal(await isUploadUrlReferencedInDb(testDb, uploaded.url), true)
    const blockedDel = await deleteUploadedImageIfUnreferenced(testDb, uploaded.filename, {
      uploadDir: tmpUploadDir,
    })
    assert.equal(blockedDel.ok, false)

    // Restrict delete on folder with FlashcardDeck MUST fail
    await assert.rejects(
      () => deleteFolder(testDb, { id: childFolder.id, mode: 'restrict' }),
      /bộ thẻ Flashcard/,
    )

    // move_to_parent moves FlashcardDeck up to rootFolder cleanly
    const moveDel = await deleteFolder(testDb, {
      id: childFolder.id,
      mode: 'move_to_parent',
    })
    assert.equal(moveDel.movedFlashcardDeckCount, 1)

    const movedDetail = await fetchFlashcardDeckDetail(testDb, deck.id)
    assert.equal(movedDetail?.folder.id, rootFolder.id)

    // Also add a QuizSet to rootFolder and test delete_recursive cleans up both + image file
    await importQuizSet(testDb, {
      folderId: rootFolder.id,
      rawJson: JSON.stringify({
        title: 'Quiz trong Root',
        questions: [
          {
            type: 'SINGLE_CHOICE',
            question: 'Q1?',
            options: [
              { text: 'A', isCorrect: true },
              { text: 'B', isCorrect: false },
            ],
          },
        ],
      }),
    })

    const recDel = await deleteFolder(
      testDb,
      { id: rootFolder.id, mode: 'delete_recursive' },
      { uploadDir: tmpUploadDir },
    )
    assert.equal(recDel.deletedQuizSetCount, 1)
    assert.equal(recDel.deletedFlashcardDeckCount, 1)
    assert.equal(await isUploadUrlReferencedInDb(testDb, uploaded.url), false)

    // Image file should already be cleaned up by delete_recursive
    const cleanupAgain = await cleanupUnreferencedUploads(testDb, [uploaded.url], {
      uploadDir: tmpUploadDir,
    })
    assert.equal(cleanupAgain.deletedFilenames.length, 0)
    assert.ok(destFolder.id)
  })

  it('round-trips Level 1 Flashcard export, Level 2 Folder Branch with Flashcards, and Level 3 Full Backup v5 (merge & replace)', async () => {
    const root = await createFolder(testDb, { name: 'Kho Tổng Hợp', parentId: null })
    const uploaded = await saveUploadedImageBuffer(TINY_PNG, { uploadDir: tmpUploadDir })

    const imported = await importFlashcardDeck(testDb, {
      folderId: root.id,
      rawJson: JSON.stringify({
        exportType: 'flashcard_deck',
        title: 'CNTT Flashcards',
        description: 'Ghi nhớ thuật ngữ',
        tags: ['cntt', 'http'],
        cards: [
          {
            front: '401 vs 403',
            hint: 'AuthN vs AuthZ',
            back: '401 chưa xác thực, 403 không đủ quyền',
            frontImageUrl: uploaded.url,
          },
          {
            front: 'TCP',
            back: 'Kết nối tin cậy',
          },
        ],
      }),
    })
    assert.equal(imported.cardCount, 2)
    assert.equal(imported.tagCount, 2)

    const deckDetail = await fetchFlashcardDeckDetail(testDb, imported.deckId)
    const firstCardId = deckDetail!.cards[0]!.id
    const t0 = new Date('2026-12-30T10:00:00.000Z')
    await recordFlashcardReview(
      testDb,
      { cardId: firstCardId, rating: 'GOOD', hadAgainInSession: false },
      { now: t0 },
    )

    // Level 1 Export strips progress and re-imports cleanly (regenerating colliding card IDs)
    const exportedDeck = await exportFlashcardDeck(testDb, imported.deckId)
    assert.equal(exportedDeck.payload.exportType, 'flashcard_deck')
    assert.equal(exportedDeck.payload.cards.length, 2)
    const reimported = await importFlashcardDeck(testDb, {
      folderId: root.id,
      rawJson: JSON.stringify(exportedDeck.payload),
    })
    assert.equal(reimported.regeneratedDuplicateIdCount, 2)

    // Level 2 Folder Branch Export & Import preserves flashcardDecks
    const exportedBranch = await exportFolderBranch(testDb, root.id)
    assert.equal(exportedBranch.payload.rootFolder.flashcardDecks?.length, 2)
    const importedBranch = await importFolderBranch(testDb, {
      kind: 'folder_branch',
      rawJson: JSON.stringify(exportedBranch.payload),
      targetParentFolderId: null,
    })
    assert.equal(importedBranch.flashcardDeckCount, 2)
    assert.equal(importedBranch.flashcardCount, 4)

    // Level 3 Full Backup v5 embeds Flashcard tables + local Flashcard image asset
    const backup = await exportFullBackup(testDb, {
      includeAssets: true,
      uploadDir: tmpUploadDir,
    })
    assert.equal(backup.payload.schemaVersion, EXPORT_SCHEMA_VERSION)
    assert.equal(backup.payload.stats.flashcardDecks, 4)
    assert.equal(backup.payload.stats.flashcards, 8)
    assert.equal(backup.payload.stats.flashcardProgresses, 1)
    assert.ok(backup.payload.assets?.[uploaded.filename])

    const backupJson = JSON.stringify(backup.payload)

    // Wipe DB + delete local image file -> Restore via replace -> verify DB & image file restored!
    await resetTestDatabase(testDb)
    await fs.rm(path.join(tmpUploadDir, uploaded.filename), { force: true })

    const restoredReplace = await restoreFullBackup(
      testDb,
      { kind: 'full_backup', rawJson: backupJson, mode: 'replace', confirmReplace: true },
      { uploadDir: tmpUploadDir },
    )
    assert.equal(restoredReplace.restored.flashcardDecks, 4)
    assert.equal(restoredReplace.restored.flashcards, 8)
    assert.equal(restoredReplace.restored.flashcardProgresses, 1)
    assert.equal(restoredReplace.assets.restored, 1)

    const restoredDetail = await fetchFlashcardDeckDetail(testDb, imported.deckId, undefined, t0)
    assert.equal(restoredDetail?.cards[0]?.progress.intervalDays, 1)
    assert.equal(restoredDetail?.cards[0]?.progress.isDue, false)

    // Idempotent merge on already-populated DB skips existing Flashcard records
    const mergedAgain = await restoreFullBackup(
      testDb,
      { kind: 'full_backup', rawJson: backupJson, mode: 'merge' },
      { uploadDir: tmpUploadDir },
    )
    assert.equal(mergedAgain.restored.flashcardDecks, 0)
    assert.equal(mergedAgain.skipped.flashcardDecks, 4)
    assert.equal(mergedAgain.skipped.flashcardProgresses, 1)
  })

  it('supports Hybrid QuizSet opt-in Flashcard (shared content, independent SRS, disable preserves SRS, backup v6 round-trip)', async () => {
    const folder = await createFolder(testDb, { name: 'Kho Hybrid', parentId: null })
    const importedQuiz = await importQuizSet(testDb, {
      folderId: folder.id,
      newTagNames: ['hybrid-tag'],
      rawJson: JSON.stringify({
        title: 'Đề Hybrid 4 dạng bài',
        description: 'Kiểm thử bật/tắt Flashcard trên QuizSet',
        tags: ['hybrid-tag'],
        questions: [
          {
            type: 'SINGLE_CHOICE',
            question: 'Q1: Mã 201 có nghĩa là gì?',
            hint: 'Liên quan đến tạo mới',
            options: [
              { text: 'Created', isCorrect: true, explanation: 'Đã tạo mới.' },
              { text: 'Accepted', isCorrect: false, explanation: 'Chưa xong.' },
            ],
          },
          {
            type: 'FILL_BLANK',
            question: 'Q2: Header trả URI mới là ____.',
            acceptedAnswers: ['Location'],
            caseSensitive: false,
            explanation: 'Dùng với 201.',
          },
        ],
      }),
    })

    const quizSetId = importedQuiz.quizSetId
    const t0 = new Date('2026-12-30T10:00:00.000Z')

    // By default flashcardEnabled = false -> NOT counted in Flashcard due count or tags
    const beforeSummary = await fetchQuizSetFlashcardSummary(testDb, quizSetId, t0)
    assert.equal(beforeSummary?.flashcardEnabled, false)
    assert.equal(beforeSummary?.eligibleCardCount, 2)
    assert.equal((await fetchDueFlashcardCount(testDb, t0)).dueCount, 0)
    const tagsBefore = await fetchSidebarTags(testDb)
    assert.equal(tagsBefore.tags[0]?.flashcardDeckCount, 0)

    // Enable Flashcard opt-in on this QuizSet
    const enabled = await setQuizSetFlashcardEnabled(testDb, { quizSetId, enabled: true })
    assert.equal(enabled.flashcardEnabled, true)

    assert.equal((await fetchDueFlashcardCount(testDb, t0)).dueCount, 2)
    const tagsAfter = await fetchSidebarTags(testDb)
    assert.equal(tagsAfter.tags[0]?.flashcardDeckCount, 1)

    const flatFolders = [{ id: folder.id, name: folder.name, parentId: null, position: 0 }]
    const overview = await fetchFlashcardOverviewData(
      testDb,
      buildFolderTree(flatFolders, [], []),
      flatFolders,
      t0,
    )
    assert.equal(overview.totalDecks, 1)
    assert.equal(overview.totalCards, 2)
    assert.equal(overview.dueCards, 2)
    assert.equal(overview.recentDueDecks[0]?.sourceKind, 'quiz_set')
    assert.equal(overview.recentDueDecks[0]?.href, `/flashcards/quiz/${quizSetId}`)

    // Study projection hides choices on front, exposes choiceOptions for SINGLE_CHOICE and [] for FILL_BLANK
    const studyData = await fetchQuizFlashcardStudyData(testDb, quizSetId, 'due', t0)
    assert.equal(studyData?.flashcardEnabled, true)
    assert.equal(studyData?.session.cards.length, 2)
    const q1Card = studyData!.session.cards[0]!
    const q2Card = studyData!.session.cards[1]!
    assert.equal(q1Card.cardKind, 'quiz_question')
    assert.equal(q1Card.front.includes('Created'), false)
    assert.equal(q1Card.choiceOptions?.length, 2)
    assert.deepEqual(q2Card.choiceOptions, [])

    // Record SRS review on Q1 -> stored in QuestionFlashcardProgress, independent of QuizAttempt & MistakeRecord
    const reviewRes = await recordFlashcardReview(
      testDb,
      { cardId: q1Card.id, cardKind: 'quiz_question', rating: 'GOOD', hadAgainInSession: false },
      { now: t0 },
    )
    assert.equal(reviewRes.progress.intervalDays, 1)
    assert.equal(reviewRes.progress.isDue, false)
    assert.equal((await fetchDueFlashcardCount(testDb, t0)).dueCount, 1)
    assert.equal((await testDb.orm.public.QuizAttempt.select('id').all()).length, 0)
    assert.equal((await testDb.orm.public.MistakeRecord.select('id').all()).length, 0)

    // Save a wrong QuizAttempt on Q1 -> MistakeRecord becomes ACTIVE, SRS progress stays UNCHANGED (independent!)
    const q1Opts = await testDb.orm.public.QuestionOption.where({ questionId: q1Card.id })
      .select('id', 'isCorrect')
      .all()
    const wrongOpt = q1Opts.find((o) => !o.isCorrect)!
    await saveQuizAttempt(testDb, {
      attemptId: crypto.randomUUID(),
      quizSetId,
      sourceType: 'QUIZ_SET',
      sourceTitle: 'Đề Hybrid 4 dạng bài',
      completedAtIso: t0.toISOString(),
      answers: [
        {
          questionId: q1Card.id,
          selectedOptionIds: [wrongOpt.id],
          isCorrect: false,
          usedHint: false,
          answeredAtIso: t0.toISOString(),
        },
      ],
    })

    // Edit Q1 via Quiz Editor -> Flashcard detail updates content immediately while keeping SRS progress!
    const q1FullOpts = await testDb.orm.public.QuestionOption.where({ questionId: q1Card.id })
      .select('id', 'text', 'isCorrect', 'explanation')
      .all()
    await updateQuestion(testDb, {
      questionId: q1Card.id,
      type: 'SINGLE_CHOICE',
      content: 'Q1 (Đã sửa): Mã HTTP 201 nghĩa là gì?',
      hint: 'Tạo mới tài nguyên',
      explanation: 'Giải thích mới.',
      imageUrl: null,
      explanationImageUrl: null,
      caseSensitive: false,
      options: q1FullOpts.map((o) => ({
        id: o.id,
        text: o.text,
        isCorrect: o.isCorrect,
        explanation: o.explanation,
      })),
    })

    const detailAfterEdit = await fetchQuizFlashcardDetail(testDb, quizSetId, flatFolders, t0)
    assert.equal(detailAfterEdit?.cards[0]?.front, 'Q1 (Đã sửa): Mã HTTP 201 nghĩa là gì?')
    assert.equal(detailAfterEdit?.cards[0]?.progress.intervalDays, 1)
    assert.equal(detailAfterEdit?.cards[0]?.progress.isDue, false)

    // Disable Flashcard -> hidden from due count & tags, but SRS progress is PRESERVED on re-enable!
    await setQuizSetFlashcardEnabled(testDb, { quizSetId, enabled: false })
    assert.equal((await fetchDueFlashcardCount(testDb, t0)).dueCount, 0)
    assert.equal((await fetchSidebarTags(testDb)).tags[0]?.flashcardDeckCount, 0)

    await setQuizSetFlashcardEnabled(testDb, { quizSetId, enabled: true })
    assert.equal((await fetchDueFlashcardCount(testDb, t0)).dueCount, 1)
    const detailAfterReenable = await fetchQuizFlashcardDetail(testDb, quizSetId, flatFolders, t0)
    assert.equal(detailAfterReenable?.cards[0]?.progress.intervalDays, 1)

    // Level 2 Folder Branch preserves flashcardEnabled=true
    const branch = await exportFolderBranch(testDb, folder.id)
    assert.equal(branch.payload.rootFolder.quizSets[0]?.flashcardEnabled, true)

    // Level 3 Backup v6 round-trips flashcardEnabled & questionFlashcardProgresses (replace & merge)
    const backup = await exportFullBackup(testDb, { includeAssets: false })
    assert.equal(backup.payload.schemaVersion, EXPORT_SCHEMA_VERSION)
    assert.equal(backup.payload.stats.questionFlashcardProgresses, 1)
    const backupRaw = JSON.stringify(backup.payload)

    await resetTestDatabase(testDb)
    const replaced = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: backupRaw,
      mode: 'replace',
      confirmReplace: true,
    })
    assert.equal(replaced.restored.questionFlashcardProgresses, 1)
    const restoredDetail = await fetchQuizFlashcardDetail(testDb, quizSetId, flatFolders, t0)
    assert.equal(restoredDetail?.quizSet.flashcardEnabled, true)
    assert.equal(restoredDetail?.cards[0]?.progress.intervalDays, 1)

    const merged = await restoreFullBackup(testDb, {
      kind: 'full_backup',
      rawJson: backupRaw,
      mode: 'merge',
    })
    assert.equal(merged.restored.questionFlashcardProgresses, 0)
    assert.equal(merged.skipped.questionFlashcardProgresses, 1)

    // Reset SRS clears ONLY QuestionFlashcardProgress while preserving MistakeRecord & QuizAttempt
    const resetRes = await resetQuizSetFlashcardProgress(testDb, { quizSetId })
    assert.equal(resetRes.resetCount, 1)
    assert.equal((await fetchDueFlashcardCount(testDb, t0)).dueCount, 2)
    assert.equal((await testDb.orm.public.QuizAttempt.select('id').all()).length, 1)
    assert.equal((await testDb.orm.public.MistakeRecord.select('id').all()).length, 1)
  })
})
