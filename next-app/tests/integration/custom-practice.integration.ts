import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { createQuestion, createQuizSet, updateQuestion } from '../../features/editor/service'
import { createFolder } from '../../features/folders/service'
import { fetchQuizAttemptById } from '../../features/history/queries'
import { saveQuizAttempt } from '../../features/history/service'
import { importQuizSet } from '../../features/import-export/service'
import { fetchCustomPracticePreview, fetchCustomPracticeQuiz } from '../../features/search/queries'
import { addTagToQuizSet, createTag } from '../../features/tags/service'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const MISSING_UUID = '0195c000-0000-7000-8000-999999999999'
const ATTEMPT_CUSTOM_1 = '0195c000-0000-7000-8000-000000000101'

function createSeqRng(values: number[]): () => number {
  let index = 0
  return () => {
    const value = values[index % values.length] ?? 0
    index += 1
    return value
  }
}

function makeImportJson(title: string, questionCount: number, prefix: string): string {
  return JSON.stringify({
    title,
    questions: Array.from({ length: questionCount }, (_, idx) => ({
      type: 'SINGLE_CHOICE',
      question: `${prefix} — Câu ${idx + 1}`,
      hint: `Gợi ý ${prefix} #${idx + 1}`,
      explanation: `Giải thích ${prefix} #${idx + 1}`,
      options: [
        { text: `Đúng ${idx + 1}`, isCorrect: true, explanation: 'Chính xác.' },
        { text: `Sai ${idx + 1}A`, isCorrect: false, explanation: 'Sai A.' },
        { text: `Sai ${idx + 1}B`, isCorrect: false, explanation: 'Sai B.' },
      ],
    })),
  })
}

async function seedMultiLevelWorkspace() {
  // 3-level folder hierarchy: Tiếng Nhật -> N4 -> Kanji, plus sibling branch CNTT -> Mạng
  const fJp = await createFolder(testDb, { name: 'Tiếng Nhật', parentId: null })
  const fN4 = await createFolder(testDb, { name: 'N4', parentId: fJp.id })
  const fKanji = await createFolder(testDb, { name: 'Kanji', parentId: fN4.id })
  const fIt = await createFolder(testDb, { name: 'CNTT', parentId: null })
  const fNet = await createFolder(testDb, { name: 'Mạng', parentId: fIt.id })

  const tagOnThi = await createTag(testDb, { name: 'Ôn thi' })
  const tagKanji = await createTag(testDb, { name: 'Kanji-N4' })
  const tagMang = await createTag(testDb, { name: 'Mạng' })
  const tagUnused = await createTag(testDb, { name: 'Trống' })

  // Set 1 (Level 1 - Tiếng Nhật): 2 questions, tags: [#Ôn thi]
  const setJpRoot = await importQuizSet(testDb, {
    folderId: fJp.id,
    rawJson: makeImportJson('Tổng ôn JLPT', 2, 'JP-ROOT'),
    tagIds: [tagOnThi.id],
  })

  // Set 2 (Level 2 - N4): 3 questions, tags: [#Ôn thi, #Kanji-N4]
  const setN4 = await importQuizSet(testDb, {
    folderId: fN4.id,
    rawJson: makeImportJson('Ngữ pháp & Kanji N4', 3, 'N4'),
    tagIds: [tagOnThi.id, tagKanji.id],
  })

  // Set 3 (Level 3 - Kanji): 4 questions, tags: [#Kanji-N4]
  const setKanji = await importQuizSet(testDb, {
    folderId: fKanji.id,
    rawJson: makeImportJson('Kanji N4 Bài 1', 4, 'KANJI'),
    tagIds: [tagKanji.id],
  })

  // Set 4 (Sibling branch - CNTT / Mạng): 3 questions, tags: [#Ôn thi, #Mạng]
  const setNet = await importQuizSet(testDb, {
    folderId: fNet.id,
    rawJson: makeImportJson('TCP/IP Cơ bản', 3, 'NET'),
    tagIds: [tagOnThi.id, tagMang.id],
  })

  return {
    folders: { fJp, fN4, fKanji, fIt, fNet },
    tags: { tagOnThi, tagKanji, tagMang, tagUnused },
    sets: { setJpRoot, setN4, setKanji, setNet },
  }
}

describe('custom-practice integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('gathers questions recursively across 3-level folder hierarchy without leaking sibling branches', async () => {
    const { folders, sets } = await seedMultiLevelWorkspace()

    // Full workspace (no folder, no tags): 2 + 3 + 4 + 3 = 12 questions across 4 sets
    const allPreview = await fetchCustomPracticePreview(testDb, {
      folderId: null,
      tagIds: [],
      tagMatchMode: 'any',
    })
    assert.equal(allPreview.folderMissing, false)
    assert.equal(allPreview.matchingQuizSetCount, 4)
    assert.equal(allPreview.totalValidQuestionCount, 12)
    assert.equal(allPreview.sourceTitle, 'Tổng hợp: Toàn bộ kho đề')

    // Root folder "Tiếng Nhật" recursively includes Tiếng Nhật + N4 + Kanji (2 + 3 + 4 = 9), excludes CNTT
    const jpPreview = await fetchCustomPracticePreview(testDb, {
      folderId: folders.fJp.id,
      tagIds: [],
      tagMatchMode: 'any',
    })
    assert.equal(jpPreview.matchingQuizSetCount, 3)
    assert.equal(jpPreview.totalValidQuestionCount, 9)
    assert.equal(jpPreview.sourceTitle, 'Tổng hợp: Tiếng Nhật')
    assert.deepEqual(
      jpPreview.matchingQuizSets.map((s) => s.id).sort(),
      [sets.setJpRoot.quizSetId, sets.setN4.quizSetId, sets.setKanji.quizSetId].sort(),
    )

    // Mid-level folder "N4" includes N4 + Kanji (3 + 4 = 7)
    const n4Preview = await fetchCustomPracticePreview(testDb, {
      folderId: folders.fN4.id,
      tagIds: [],
      tagMatchMode: 'any',
    })
    assert.equal(n4Preview.matchingQuizSetCount, 2)
    assert.equal(n4Preview.totalValidQuestionCount, 7)
    assert.equal(n4Preview.sourceTitle, 'Tổng hợp: Tiếng Nhật / N4')
  })

  it('filters by multiple tags in OR vs AND modes without duplicating shared quiz sets, and intersects with recursive folder', async () => {
    const { folders, tags, sets } = await seedMultiLevelWorkspace()

    // OR: #Ôn thi OR #Kanji-N4 -> all 4 sets (setN4 has BOTH tags -> must only be counted once -> 12 questions)
    const orPreview = await fetchCustomPracticePreview(testDb, {
      folderId: null,
      tagIds: [tags.tagOnThi.id, tags.tagKanji.id],
      tagMatchMode: 'any',
    })
    assert.equal(orPreview.matchingQuizSetCount, 4)
    assert.equal(orPreview.totalValidQuestionCount, 12)
    assert.equal(orPreview.sourceTitle, 'Tổng hợp: #Kanji-N4 hoặc #Ôn thi')

    // AND: #Ôn thi AND #Kanji-N4 -> only setN4 (3 questions)
    const andPreview = await fetchCustomPracticePreview(testDb, {
      folderId: null,
      tagIds: [tags.tagOnThi.id, tags.tagKanji.id],
      tagMatchMode: 'all',
    })
    assert.equal(andPreview.matchingQuizSetCount, 1)
    assert.equal(andPreview.totalValidQuestionCount, 3)
    assert.equal(andPreview.matchingQuizSets[0]?.id, sets.setN4.quizSetId)
    assert.equal(andPreview.sourceTitle, 'Tổng hợp: #Kanji-N4 và #Ôn thi')

    // Combined: Folder "Tiếng Nhật" (recursive) INTERSECT (#Ôn thi) -> setJpRoot (2) + setN4 (3) = 5 (excludes setNet in CNTT)
    const combinedOr = await fetchCustomPracticePreview(testDb, {
      folderId: folders.fJp.id,
      tagIds: [tags.tagOnThi.id],
      tagMatchMode: 'any',
    })
    assert.equal(combinedOr.matchingQuizSetCount, 2)
    assert.equal(combinedOr.totalValidQuestionCount, 5)
    assert.deepEqual(
      combinedOr.matchingQuizSets.map((s) => s.id).sort(),
      [sets.setJpRoot.quizSetId, sets.setN4.quizSetId].sort(),
    )

    // Combined: Folder "Kanji" INTERSECT (#Ôn thi AND #Kanji-N4) -> 0 matches
    const combinedEmpty = await fetchCustomPracticePreview(testDb, {
      folderId: folders.fKanji.id,
      tagIds: [tags.tagOnThi.id, tags.tagKanji.id],
      tagMatchMode: 'all',
    })
    assert.equal(combinedEmpty.matchingQuizSetCount, 0)
    assert.equal(combinedEmpty.totalValidQuestionCount, 0)
  })

  it('samples requested limit without replacement, preserves sourceQuizSetTitle, respects shuffleQuestions=false, and saves CUSTOM_PRACTICE history', async () => {
    const { folders, tags } = await seedMultiLevelWorkspace()
    const rng = createSeqRng([0.13, 0.71, 0.37, 0.89, 0.23, 0.53])

    // Sample 5 out of 9 questions from Tiếng Nhật subtree
    const quizResult = await fetchCustomPracticeQuiz(
      testDb,
      {
        folderId: folders.fJp.id,
        tagIds: [],
        tagMatchMode: 'any',
        limit: 5,
        shuffleQuestions: true,
      },
      { rng, attemptId: ATTEMPT_CUSTOM_1 },
    )

    assert.equal(quizResult.ok, true)
    assert.equal(quizResult.poolQuestionCount, 9)
    assert.equal(quizResult.initialAttemptId, ATTEMPT_CUSTOM_1)
    assert.equal(quizResult.data.sourceType, 'CUSTOM_PRACTICE')
    assert.equal(quizResult.data.quizSetId, null)
    assert.equal(quizResult.data.title, 'Tổng hợp: Tiếng Nhật')
    assert.equal(quizResult.data.backLabel, 'Về cấu hình tổng hợp')
    assert.equal(quizResult.data.questions.length, 5)
    assert.equal(new Set(quizResult.data.questions.map((q) => q.id)).size, 5)
    for (const q of quizResult.data.questions) {
      assert.ok(q.sourceQuizSetTitle && q.sourceQuizSetTitle.length > 0)
      assert.equal(q.options.filter((o) => o.isCorrect).length, 1)
    }

    // Complete session and save attempt under CUSTOM_PRACTICE with null quizSetId
    const answers = quizResult.data.questions.map((q, index) => {
      const correctOpt = q.options.find((o) => o.isCorrect)!
      const wrongOpt = q.options.find((o) => !o.isCorrect)!
      const isCorrect = index !== 2
      const usedHint = index === 1
      return {
        questionId: q.id,
        selectedOptionIds: [isCorrect ? correctOpt.id : wrongOpt.id],
        isCorrect,
        usedHint,
        answeredAtIso: `2026-12-30T04:00:0${index}.000Z`,
      }
    })

    const saved = await saveQuizAttempt(testDb, {
      attemptId: quizResult.initialAttemptId,
      quizSetId: quizResult.data.quizSetId,
      sourceType: quizResult.data.sourceType,
      sourceTitle: quizResult.data.title,
      completedAtIso: '2026-12-30T04:05:00.000Z',
      answers,
    })
    assert.equal(saved.totalQuestions, 5)
    assert.equal(saved.correctWithoutHintCount, 3)
    assert.equal(saved.correctWithHintCount, 1)
    assert.equal(saved.wrongCount, 1)

    // Quick-edit one question from the mixed session preserves questionId & history link
    const targetQ = quizResult.data.questions[0]!
    const edited = await updateQuestion(testDb, {
      questionId: targetQ.id,
      content: `${targetQ.content} (đã sửa nhanh)`,
      hint: targetQ.hint,
      explanation: targetQ.explanation,
      options: targetQ.options.map((opt) => ({
        id: opt.id,
        text: opt.text,
        isCorrect: opt.isCorrect,
        explanation: opt.explanation,
      })),
    })
    assert.equal(edited.id, targetQ.id)

    const loadedAttempt = await fetchQuizAttemptById(testDb, ATTEMPT_CUSTOM_1)
    assert.ok(loadedAttempt)
    assert.equal(loadedAttempt.sourceType, 'CUSTOM_PRACTICE')
    assert.equal(loadedAttempt.quizSetId, null)
    assert.equal(loadedAttempt.answers.length, 5)
    assert.equal(loadedAttempt.answers[0]?.questionId, targetQ.id)

    // shuffleQuestions = false keeps natural set/position order while still shuffling options
    const orderedResult = await fetchCustomPracticeQuiz(
      testDb,
      {
        folderId: null,
        tagIds: [tags.tagKanji.id],
        tagMatchMode: 'any',
        limit: null,
        shuffleQuestions: false,
      },
      { rng: () => 0 },
    )
    assert.equal(orderedResult.ok, true)
    assert.equal(orderedResult.data.questions.length, 7)
    assert.ok(
      orderedResult.data.backHref.includes('limit=all'),
      `expected backHref (${orderedResult.data.backHref}) to preserve limit=all`,
    )
    assert.ok(
      orderedResult.data.backHref.includes('shuffle=0'),
      `expected backHref (${orderedResult.data.backHref}) to preserve shuffle=0`,
    )
    // Natural order: 'Tiếng Nhật / N4' (3 questions) precedes 'Tiếng Nhật / N4 / Kanji' (4 questions)
    assert.deepEqual(
      orderedResult.data.questions.slice(0, 3).map((q) => q.sourceQuizSetTitle),
      ['Ngữ pháp & Kanji N4', 'Ngữ pháp & Kanji N4', 'Ngữ pháp & Kanji N4'],
    )
    assert.deepEqual(
      orderedResult.data.questions.slice(3).map((q) => q.sourceQuizSetTitle),
      ['Kanji N4 Bài 1', 'Kanji N4 Bài 1', 'Kanji N4 Bài 1', 'Kanji N4 Bài 1'],
    )
  })

  it('excludes invalid questions consistently between Preview and Session and handles missing/empty edge cases', async () => {
    const folder = await createFolder(testDb, { name: 'Edge Cases', parentId: null })
    const tag = await createTag(testDb, { name: 'Kiểm thử' })
    const manualSet = await createQuizSet(testDb, {
      folderId: folder.id,
      title: 'Bộ đề có câu lỗi',
      description: null,
    })
    await addTagToQuizSet(testDb, { quizSetId: manualSet.id, tagId: tag.id })

    // 1 valid question
    await createQuestion(testDb, {
      quizSetId: manualSet.id,
      content: 'Câu hợp lệ duy nhất',
      hint: null,
      explanation: null,
      options: [
        { text: 'Đúng', isCorrect: true, explanation: null },
        { text: 'Sai', isCorrect: false, explanation: null },
      ],
    })

    // 1 invalid question (0 correct options — inserted directly via DB to test defensive filtering)
    const brokenQ = await testDb.orm.public.Question.select('id').create({
      quizSetId: manualSet.id,
      type: 'SINGLE_CHOICE',
      content: 'Câu lỗi thiếu đáp án đúng',
      hint: null,
      explanation: null,
      imageUrl: null,
      explanationImageUrl: null,
      position: 1,
    })
    await testDb.orm.public.QuestionOption.createAll([
      { questionId: brokenQ.id, text: 'A', isCorrect: false, explanation: null, position: 0 },
      { questionId: brokenQ.id, text: 'B', isCorrect: false, explanation: null, position: 1 },
    ])

    const preview = await fetchCustomPracticePreview(testDb, {
      folderId: folder.id,
      tagIds: [tag.id],
      tagMatchMode: 'any',
    })
    assert.equal(preview.matchingQuizSetCount, 1)
    assert.equal(preview.totalValidQuestionCount, 1)
    assert.equal(preview.skippedInvalidQuestionCount, 1)

    const session = await fetchCustomPracticeQuiz(testDb, {
      folderId: folder.id,
      tagIds: [tag.id],
      tagMatchMode: 'any',
      limit: null,
      shuffleQuestions: true,
    })
    assert.equal(session.ok, true)
    assert.equal(session.data.questions.length, 1)
    assert.equal(session.data.skippedInvalidQuestionCount, 1)
    assert.equal(session.data.questions[0]?.content, 'Câu hợp lệ duy nhất')

    // Missing folderId
    const missingFolderPreview = await fetchCustomPracticePreview(testDb, {
      folderId: MISSING_UUID,
      tagIds: [],
      tagMatchMode: 'any',
    })
    assert.equal(missingFolderPreview.folderMissing, true)
    assert.equal(missingFolderPreview.totalValidQuestionCount, 0)

    const missingFolderQuiz = await fetchCustomPracticeQuiz(testDb, {
      folderId: MISSING_UUID,
      tagIds: [],
      tagMatchMode: 'any',
      limit: 10,
      shuffleQuestions: true,
    })
    assert.equal(missingFolderQuiz.ok, false)
    assert.equal(missingFolderQuiz.code, 'FOLDER_NOT_FOUND')

    // Only missing tagId -> must NOT silently fall back to whole workspace
    const missingTagOnly = await fetchCustomPracticeQuiz(testDb, {
      folderId: null,
      tagIds: [MISSING_UUID],
      tagMatchMode: 'any',
      limit: 10,
      shuffleQuestions: true,
    })
    assert.equal(missingTagOnly.ok, false)
    assert.equal(missingTagOnly.code, 'NO_MATCHING_QUESTIONS')

    // Mix of existing + missing tagId reports missingTagIds clearly in preview
    const partialMissingTagPreview = await fetchCustomPracticePreview(testDb, {
      folderId: null,
      tagIds: [tag.id, MISSING_UUID],
      tagMatchMode: 'any',
    })
    assert.deepEqual(partialMissingTagPreview.missingTagIds, [MISSING_UUID])
    assert.equal(partialMissingTagPreview.totalValidQuestionCount, 1)
  })
})
