import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import {
  fetchDueFlashcardCount,
  fetchFlashcardDeckDetail,
} from '../../features/flashcards/queries'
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
  setFlashcardDeckTags,
  updateFlashcard,
} from '../../features/flashcards/service'
import { createFolder, deleteFolder } from '../../features/folders/service'
import { exportFolderBranch, exportFullBackup } from '../../features/import-export/export-service'
import { importFolderBranch, restoreFullBackup } from '../../features/import-export/restore-service'
import { importQuizSet } from '../../features/import-export/service'
import { deleteTag } from '../../features/tags/service'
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
    assert.equal(backup.payload.schemaVersion, 5)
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
})
