import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { createQuizSet } from '../../features/editor/service'
import { createFolder, deleteFolder, deleteQuizSet } from '../../features/folders/service'
import { ImportServiceError, importQuizSet } from '../../features/import-export/service'
import { fetchSidebarTags, fetchTagDetail } from '../../features/tags/queries'
import { MAX_TAGS_PER_QUIZ_SET } from '../../features/tags/schemas'
import {
  TagServiceError,
  addTagToQuizSet,
  createAndAttachTag,
  createTag,
  deleteTag,
  removeTagFromQuizSet,
  renameTag,
  setQuizSetTags,
} from '../../features/tags/service'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const SAMPLE_JSON_WITH_TAGS = JSON.stringify({
  title: 'Bộ đề Import kèm Tag',
  description: 'Kiểm thử luồng Import gắn Tag trong cùng transaction',
  tags: ['Kanji-N4', 'Ôn thi'],
  questions: [
    {
      type: 'SINGLE_CHOICE',
      question: 'Cách đọc đúng của **出発** là gì?',
      hint: 'Biến âm hàng は sau っ.',
      explanation: '出発（しゅっぱつ）= khởi hành.',
      options: [
        { text: 'しゅっぱつ', isCorrect: true, explanation: 'Đúng.' },
        { text: 'しゅつはつ', isCorrect: false, explanation: 'Sai.' },
        { text: 'しゅっはつ', isCorrect: false, explanation: 'Sai.' },
        { text: 'でぱつ', isCorrect: false, explanation: 'Sai.' },
      ],
    },
  ],
})

const SAMPLE_LEGACY_JSON_NO_TAGS = JSON.stringify({
  title: 'Bộ đề JSON cũ không có trường tags',
  questions: [
    {
      question: '2 + 2 = ?',
      hint: 'Số chẵn.',
      options: [
        { text: '4', isCorrect: true, explanation: 'Đúng.' },
        { text: '3', isCorrect: false, explanation: 'Sai.' },
        { text: '5', isCorrect: false, explanation: 'Sai.' },
        { text: '6', isCorrect: false, explanation: 'Sai.' },
      ],
    },
  ],
})

describe('tags integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('creates, normalizes, prevents case-insensitive duplicates, renames (including self-casing), and deletes tags without deleting quiz sets', async () => {
    const folder = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const quizSet = await createQuizSet(testDb, {
      folderId: folder.id,
      title: 'Kanji N4 — Bài 1',
      description: null,
    })

    // Create with leading # and spaces
    const tag1 = await createTag(testDb, { name: '  ##kanji-n4  ' })
    assert.equal(tag1.name, 'kanji-n4')
    assert.equal(tag1.normalizedName, 'kanji-n4')
    assert.equal(tag1.quizSetCount, 0)

    // Case-insensitive duplicate is blocked
    await assert.rejects(
      () => createTag(testDb, { name: '#Kanji-N4' }),
      (error: unknown) => error instanceof TagServiceError && error.code === 'DUPLICATE_NAME',
    )

    // Preserves interior/trailing # (e.g. C#)
    const tagCSharp = await createTag(testDb, { name: '#C#' })
    assert.equal(tagCSharp.name, 'C#')
    assert.equal(tagCSharp.normalizedName, 'c#')

    // Self-casing rename is allowed and preserves tag id
    const renamedSelf = await renameTag(testDb, { id: tag1.id, name: 'Kanji-N4' })
    assert.equal(renamedSelf.id, tag1.id)
    assert.equal(renamedSelf.name, 'Kanji-N4')
    assert.equal(renamedSelf.normalizedName, 'kanji-n4')

    // Renaming into another existing tag's normalized name is blocked
    await assert.rejects(
      () => renameTag(testDb, { id: tagCSharp.id, name: 'KANJI-N4' }),
      (error: unknown) => error instanceof TagServiceError && error.code === 'DUPLICATE_NAME',
    )

    // Attach tag to quiz set, then delete tag -> link removed, quiz set intact
    await addTagToQuizSet(testDb, { quizSetId: quizSet.id, tagId: tag1.id })
    const deleted = await deleteTag(testDb, { id: tag1.id })
    assert.equal(deleted.id, tag1.id)
    assert.equal(deleted.detachedQuizSetCount, 1)

    const stillExistsQuizSet = await testDb.orm.public.QuizSet.select('id', 'title').first({
      id: quizSet.id,
    })
    assert.ok(stillExistsQuizSet)
    assert.equal(stillExistsQuizSet.title, 'Kanji N4 — Bài 1')

    const remainingLinks = await testDb.orm.public.QuizSetTag.where({ quizSetId: quizSet.id })
      .select('tagId')
      .all()
    assert.equal(remainingLinks.length, 0)
  })

  it('supports many-to-many Tag <-> QuizSet, filtering via fetchTagDetail with folder paths, and retains empty tags on detach', async () => {
    const jp = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
    const n4 = await createFolder(testDb, { name: 'N4', parentId: jp.id })
    const it = await createFolder(testDb, { name: 'CNTT', parentId: null })

    const setA = await createQuizSet(testDb, {
      folderId: n4.id,
      title: 'Từ vựng N4',
      description: 'Bài 1–5',
    })
    const setB = await createQuizSet(testDb, {
      folderId: it.id,
      title: 'Mạng máy tính',
      description: 'TCP/UDP',
    })

    const tagOnThi = await createTag(testDb, { name: 'Ôn thi' })
    const tagKanji = await createTag(testDb, { name: 'Kanji-N4' })
    const tagMang = await createTag(testDb, { name: 'Mạng' })

    // Attach multiple tags to setA and share tagOnThi across both folders
    await addTagToQuizSet(testDb, { quizSetId: setA.id, tagId: tagOnThi.id })
    await addTagToQuizSet(testDb, { quizSetId: setA.id, tagId: tagKanji.id })
    // Idempotent duplicate attach
    const dupAttach = await addTagToQuizSet(testDb, { quizSetId: setA.id, tagId: tagOnThi.id })
    assert.equal(dupAttach.attached, false)

    await addTagToQuizSet(testDb, { quizSetId: setB.id, tagId: tagOnThi.id })
    await addTagToQuizSet(testDb, { quizSetId: setB.id, tagId: tagMang.id })

    // Sidebar tags are sorted A-Z with accurate counts
    const sidebar = await fetchSidebarTags(testDb)
    assert.equal(sidebar.ok, true)
    assert.deepEqual(
      sidebar.tags.map((t) => ({ name: t.name, count: t.quizSetCount })),
      [
        { name: 'Kanji-N4', count: 1 },
        { name: 'Mạng', count: 1 },
        { name: 'Ôn thi', count: 2 },
      ],
    )

    // Filter by shared tag returns both quiz sets with full nested folder paths & sibling tags
    const detail = await fetchTagDetail(testDb, tagOnThi.id)
    assert.ok(detail)
    assert.equal(detail.tag.quizSetCount, 2)
    assert.equal(detail.quizSets.length, 2)

    const foundSetA = detail.quizSets.find((s) => s.id === setA.id)
    const foundSetB = detail.quizSets.find((s) => s.id === setB.id)
    assert.ok(foundSetA)
    assert.ok(foundSetB)
    assert.equal(foundSetA.folderPath, 'Tiếng Nhật / N4')
    assert.deepEqual(
      foundSetA.tags.map((t) => t.name),
      ['Kanji-N4', 'Ôn thi'],
    )
    assert.equal(foundSetB.folderPath, 'CNTT')
    assert.deepEqual(
      foundSetB.tags.map((t) => t.name),
      ['Mạng', 'Ôn thi'],
    )

    // Removing tag from its last quiz set retains the tag with count 0
    const detached = await removeTagFromQuizSet(testDb, {
      quizSetId: setA.id,
      tagId: tagKanji.id,
    })
    assert.equal(detached.detached, true)

    const kanjiDetailAfter = await fetchTagDetail(testDb, tagKanji.id)
    assert.ok(kanjiDetailAfter)
    assert.equal(kanjiDetailAfter.tag.quizSetCount, 0)
    assert.equal(kanjiDetailAfter.quizSets.length, 0)

    // Invalid or non-existent UUID returns null cleanly
    assert.equal(await fetchTagDetail(testDb, 'invalid-uuid'), null)
    assert.equal(await fetchTagDetail(testDb, '0194f3a2-7b1c-7000-8000-000000000099'), null)
  })

  it('supports createAndAttachTag idempotently, setQuizSetTags sync, and enforces MAX_TAGS_PER_QUIZ_SET', async () => {
    const folder = await createFolder(testDb, { name: 'Kho đề', parentId: null })
    const quizSet = await createQuizSet(testDb, {
      folderId: folder.id,
      title: 'Đề kiểm tra giới hạn Tag',
      description: null,
    })

    // First createAndAttachTag creates and attaches
    const first = await createAndAttachTag(testDb, { quizSetId: quizSet.id, name: '#N3-Grammar' })
    assert.equal(first.created, true)
    assert.equal(first.attached, true)
    assert.equal(first.tag.name, 'N3-Grammar')

    // Calling again with different casing reuses existing tag without error
    const second = await createAndAttachTag(testDb, { quizSetId: quizSet.id, name: 'n3-grammar' })
    assert.equal(second.created, false)
    assert.equal(second.attached, false)
    assert.equal(second.tag.id, first.tag.id)

    // Fill up to MAX_TAGS_PER_QUIZ_SET via setQuizSetTags
    const extraNewNames = Array.from(
      { length: MAX_TAGS_PER_QUIZ_SET - 1 },
      (_, idx) => `tag-${idx + 1}`,
    )
    const synced = await setQuizSetTags(testDb, {
      quizSetId: quizSet.id,
      tagIds: [first.tag.id],
      newTagNames: extraNewNames,
    })
    assert.equal(synced.tags.length, MAX_TAGS_PER_QUIZ_SET)

    // Attempting to attach one more tag fails with TAG_LIMIT_EXCEEDED
    const overflowTag = await createTag(testDb, { name: 'overflow-tag' })
    await assert.rejects(
      () => addTagToQuizSet(testDb, { quizSetId: quizSet.id, tagId: overflowTag.id }),
      (error: unknown) => error instanceof TagServiceError && error.code === 'TAG_LIMIT_EXCEEDED',
    )
    await assert.rejects(
      () => createAndAttachTag(testDb, { quizSetId: quizSet.id, name: 'another-overflow' }),
      (error: unknown) => error instanceof TagServiceError && error.code === 'TAG_LIMIT_EXCEEDED',
    )
  })

  it('cascades QuizSetTag links on QuizSet or recursive Folder deletion while keeping Tag records intact', async () => {
    const root = await createFolder(testDb, { name: 'Root', parentId: null })
    const child = await createFolder(testDb, { name: 'Child', parentId: root.id })
    const tag = await createTag(testDb, { name: 'Important' })

    const set1 = await createQuizSet(testDb, {
      folderId: root.id,
      title: 'Set 1',
      description: null,
      tagIds: [tag.id],
    })
    await createQuizSet(testDb, {
      folderId: child.id,
      title: 'Set 2',
      description: null,
      tagIds: [tag.id],
    })

    await deleteQuizSet(testDb, { id: set1.id })
    const afterSetDelete = await fetchTagDetail(testDb, tag.id)
    assert.equal(afterSetDelete?.tag.quizSetCount, 1)

    await deleteFolder(testDb, { id: root.id, mode: 'delete_recursive' })
    const afterFolderDelete = await fetchTagDetail(testDb, tag.id)
    assert.ok(afterFolderDelete)
    assert.equal(afterFolderDelete.tag.quizSetCount, 0)
  })

  it('attaches existing and new tags atomically during importQuizSet and createQuizSet while keeping legacy JSON compatible', async () => {
    const folder = await createFolder(testDb, { name: 'Import Folder', parentId: null })
    const existingTag = await createTag(testDb, { name: 'Kanji-N4' })

    // Import with mix of existing tagId and newTagNames (including case-insensitive overlap with existingTag)
    const imported = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: SAMPLE_JSON_WITH_TAGS,
      tagIds: [existingTag.id],
      newTagNames: ['kanji-n4', 'Ôn thi', 'JLPT'],
    })

    assert.equal(imported.questionCount, 1)
    assert.equal(imported.tagCount, 3)

    const sidebarAfterImport = await fetchSidebarTags(testDb)
    assert.deepEqual(
      sidebarAfterImport.tags.map((t) => ({ name: t.name, count: t.quizSetCount })),
      [
        { name: 'JLPT', count: 1 },
        { name: 'Kanji-N4', count: 1 },
        { name: 'Ôn thi', count: 1 },
      ],
    )

    // Legacy JSON without tags imports cleanly with tagCount = 0
    const legacyImported = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: SAMPLE_LEGACY_JSON_NO_TAGS,
    })
    assert.equal(legacyImported.tagCount, 0)

    // createQuizSet attaches existing tagIds and creates newTagNames in one transaction
    const createdManual = await createQuizSet(testDb, {
      folderId: folder.id,
      title: 'Bộ đề soạn tay kèm Tag mới',
      description: null,
      tagIds: [existingTag.id],
      newTagNames: ['#Ngữ-Pháp-N3'],
    })
    assert.deepEqual(
      createdManual.tags.map((t) => t.name),
      ['Kanji-N4', 'Ngữ-Pháp-N3'],
    )

    // Concurrent createAndAttachTag on the same new tag resolves cleanly via savepoint without 25P02
    const concurrentResults = await Promise.all([
      createAndAttachTag(testDb, { quizSetId: createdManual.id, name: '#Race-Safe-Tag' }),
      createAndAttachTag(testDb, { quizSetId: createdManual.id, name: 'race-safe-tag' }),
    ])
    assert.equal(concurrentResults[0].tag.id, concurrentResults[1].tag.id)
    assert.equal(
      concurrentResults.filter((r) => r.attached).length,
      1,
      'exactly one concurrent attach should insert the link while the other stays idempotent',
    )

    // Rollback atomicity: invalid tagId during import leaves no orphaned QuizSet
    const countBeforeFailed = (await testDb.orm.public.QuizSet.select('id').all()).length
    await assert.rejects(
      () =>
        importQuizSet(testDb, {
          folderId: folder.id,
          rawJson: SAMPLE_LEGACY_JSON_NO_TAGS,
          tagIds: ['0194f3a2-7b1c-7000-8000-000000000099'],
        }),
      (error: unknown) => error instanceof ImportServiceError && error.code === 'TAG_NOT_FOUND',
    )
    const countAfterFailed = (await testDb.orm.public.QuizSet.select('id').all()).length
    assert.equal(countAfterFailed, countBeforeFailed)
  })
})
