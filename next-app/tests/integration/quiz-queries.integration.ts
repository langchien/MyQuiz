import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { createFolder } from '../../features/folders/service'
import { fetchPracticeQuizSet } from '../../features/quiz/queries'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

describe('quiz queries integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('returns null for invalid UUID and non-existent quiz set ID', async () => {
    assert.equal(await fetchPracticeQuizSet(testDb, 'not-a-uuid'), null)
    assert.equal(await fetchPracticeQuizSet(testDb, '01950000-0000-7000-8000-999999999999'), null)
  })

  it('returns questions and options ordered by position with all media/explanation fields', async () => {
    const folder = await createFolder(testDb, { name: 'Tiếng Nhật N4', parentId: null })
    const quizSet = await testDb.orm.public.QuizSet.create({
      folderId: folder.id,
      title: 'Đề Kanji tổng hợp',
      description: 'Mô tả bộ đề',
    })

    // Insert q2 before q1 to verify sorting by position
    const q2 = await testDb.orm.public.Question.create({
      quizSetId: quizSet.id,
      type: 'SINGLE_CHOICE',
      content: 'Câu hỏi vị trí 1',
      hint: null,
      explanation: 'Giải thích câu 2',
      imageUrl: null,
      explanationImageUrl: null,
      position: 1,
    })

    await testDb.orm.public.QuestionOption.create({
      questionId: q2.id,
      text: 'Đáp án đúng Q2',
      isCorrect: true,
      explanation: null,
      position: 1,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: q2.id,
      text: 'Đáp án sai Q2',
      isCorrect: false,
      explanation: null,
      position: 0,
    })

    const q1 = await testDb.orm.public.Question.create({
      quizSetId: quizSet.id,
      type: 'SINGLE_CHOICE',
      content: 'Câu hỏi vị trí 0',
      hint: 'Gợi ý đọc âm On',
      explanation: 'Giải thích chung Q1',
      imageUrl: 'https://example.com/q1.png',
      explanationImageUrl: 'https://example.com/q1-exp.png',
      position: 0,
    })

    await testDb.orm.public.QuestionOption.create({
      questionId: q1.id,
      text: 'Opt pos 2',
      isCorrect: false,
      explanation: 'Sai pos 2',
      position: 2,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: q1.id,
      text: 'Opt pos 0',
      isCorrect: true,
      explanation: 'Đúng pos 0',
      position: 0,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: q1.id,
      text: 'Opt pos 1',
      isCorrect: false,
      explanation: 'Sai pos 1',
      position: 1,
    })

    const result = await fetchPracticeQuizSet(testDb, quizSet.id)
    assert.ok(result)
    assert.equal(result.sourceType, 'QUIZ_SET')
    assert.equal(result.quizSetId, quizSet.id)
    assert.equal(result.title, 'Đề Kanji tổng hợp')
    assert.equal(result.description, 'Mô tả bộ đề')
    assert.equal(result.folderId, folder.id)
    assert.equal(result.folderName, 'Tiếng Nhật N4')
    assert.equal(result.backHref, `/sets/${quizSet.id}`)
    assert.equal(result.skippedInvalidQuestionCount, 0)

    assert.equal(result.questions.length, 2)
    assert.equal(result.questions[0]?.id, q1.id)
    assert.equal(result.questions[0]?.hint, 'Gợi ý đọc âm On')
    assert.equal(result.questions[0]?.explanation, 'Giải thích chung Q1')
    assert.equal(result.questions[0]?.imageUrl, 'https://example.com/q1.png')
    assert.equal(result.questions[0]?.explanationImageUrl, 'https://example.com/q1-exp.png')
    assert.deepEqual(
      result.questions[0]?.options.map((o) => [o.position, o.text, o.isCorrect, o.explanation]),
      [
        [0, 'Opt pos 0', true, 'Đúng pos 0'],
        [1, 'Opt pos 1', false, 'Sai pos 1'],
        [2, 'Opt pos 2', false, 'Sai pos 2'],
      ],
    )

    assert.equal(result.questions[1]?.id, q2.id)
    assert.deepEqual(
      result.questions[1]?.options.map((o) => [o.position, o.text]),
      [
        [0, 'Đáp án sai Q2'],
        [1, 'Đáp án đúng Q2'],
      ],
    )
  })

  it('returns empty questions array for a quiz set with 0 questions', async () => {
    const folder = await createFolder(testDb, { name: 'Rỗng', parentId: null })
    const quizSet = await testDb.orm.public.QuizSet.create({
      folderId: folder.id,
      title: 'Bộ đề trống',
      description: null,
    })

    const result = await fetchPracticeQuizSet(testDb, quizSet.id)
    assert.ok(result)
    assert.deepEqual(result.questions, [])
    assert.equal(result.skippedInvalidQuestionCount, 0)
  })

  it('filters out invalid questions and counts them in skippedInvalidQuestionCount', async () => {
    const folder = await createFolder(testDb, { name: 'Kiểm thử lọc', parentId: null })
    const quizSet = await testDb.orm.public.QuizSet.create({
      folderId: folder.id,
      title: 'Bộ đề có câu lỗi',
      description: null,
    })

    // Valid question
    const validQ = await testDb.orm.public.Question.create({
      quizSetId: quizSet.id,
      type: 'SINGLE_CHOICE',
      content: 'Câu hợp lệ',
      position: 0,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: validQ.id,
      text: 'Đúng',
      isCorrect: true,
      position: 0,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: validQ.id,
      text: 'Sai',
      isCorrect: false,
      position: 1,
    })

    // Invalid: < 2 options
    const oneOptQ = await testDb.orm.public.Question.create({
      quizSetId: quizSet.id,
      type: 'SINGLE_CHOICE',
      content: 'Chỉ 1 đáp án',
      position: 1,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: oneOptQ.id,
      text: 'Chỉ một',
      isCorrect: true,
      position: 0,
    })

    // Invalid: 0 correct options
    const zeroCorrectQ = await testDb.orm.public.Question.create({
      quizSetId: quizSet.id,
      type: 'SINGLE_CHOICE',
      content: 'Không có đáp án đúng',
      position: 2,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: zeroCorrectQ.id,
      text: 'Sai 1',
      isCorrect: false,
      position: 0,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: zeroCorrectQ.id,
      text: 'Sai 2',
      isCorrect: false,
      position: 1,
    })

    // Invalid: 2 correct options
    const twoCorrectQ = await testDb.orm.public.Question.create({
      quizSetId: quizSet.id,
      type: 'SINGLE_CHOICE',
      content: 'Hai đáp án đúng',
      position: 3,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: twoCorrectQ.id,
      text: 'Đúng 1',
      isCorrect: true,
      position: 0,
    })
    await testDb.orm.public.QuestionOption.create({
      questionId: twoCorrectQ.id,
      text: 'Đúng 2',
      isCorrect: true,
      position: 1,
    })

    const result = await fetchPracticeQuizSet(testDb, quizSet.id)
    assert.ok(result)
    assert.equal(result.questions.length, 1)
    assert.equal(result.questions[0]?.id, validQ.id)
    assert.equal(result.skippedInvalidQuestionCount, 3)
  })
})
