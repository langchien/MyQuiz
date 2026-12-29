import assert from 'node:assert/strict'
import { after, beforeEach, describe, it } from 'node:test'
import { createFolder } from '../../features/folders/service'
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_QUESTIONS_PER_IMPORT,
} from '../../features/import-export/schemas'
import { ImportServiceError, importQuizSet } from '../../features/import-export/service'
import { isValidUuid } from '../../lib/quiz-json-schema'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

const UUID_1 = '0195a000-0000-7000-8000-000000000001'
const UUID_2 = '0195a000-0000-7000-8000-000000000002'
const UUID_3 = '0195a000-0000-7000-8000-000000000003'
const MISSING_FOLDER_ID = '0195a000-0000-7000-8000-999999999999'

describe('import-export integration (PostgreSQL TEST_DATABASE_URL)', () => {
  beforeEach(async () => {
    await resetTestDatabase(testDb)
  })

  after(async () => {
    await resetTestDatabase(testDb)
    await testDb.close()
  })

  it('imports fenced Gemini JSON with Japanese/IT Markdown atomically in exact order', async () => {
    const folder = await createFolder(testDb, { name: 'Tiếng Nhật & CNTT', parentId: null })

    const fencedRaw = `Dưới đây là bộ đề của bạn:\n\`\`\`json\n${JSON.stringify({
      title: 'Tổng hợp Kanji & HTTP',
      description: 'Bộ đề mẫu M3',
      questions: [
        {
          type: 'SINGLE_CHOICE',
          question: 'Cách đọc đúng của **出発** là gì?',
          hint: 'Biến âm hàng は sau âm ngắt っ.',
          explanation: '出発（しゅっぱつ）= khởi hành.',
          imageUrl: 'https://example.com/kanji.png',
          explanationImageUrl: '/api/uploads/kanji-note.png',
          options: [
            { text: 'しゅっぱつ', isCorrect: true, explanation: 'Đúng.' },
            { text: 'しゅつはつ', isCorrect: false, explanation: 'Sai.' },
            { text: 'しゅっはつ', isCorrect: false, explanation: 'Sai.' },
            { text: 'でぱつ', isCorrect: false, explanation: 'Sai.' },
          ],
        },
        {
          type: 'SINGLE_CHOICE',
          question: 'Mã trạng thái HTTP khi tạo tài nguyên mới bằng `POST`?',
          hint: 'Nhóm 2xx.',
          options: [
            { text: '`200 OK`', isCorrect: false, explanation: 'Sai.' },
            { text: '`201 Created`', isCorrect: true, explanation: 'Đúng.' },
            { text: '`204 No Content`', isCorrect: false, explanation: 'Sai.' },
            { text: '`400 Bad Request`', isCorrect: false, explanation: 'Sai.' },
          ],
        },
      ],
    })}\n\`\`\`\nChúc bạn học tốt!`

    const result = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: fencedRaw,
    })

    assert.equal(result.folderId, folder.id)
    assert.equal(result.folderName, 'Tiếng Nhật & CNTT')
    assert.equal(result.title, 'Tổng hợp Kanji & HTTP')
    assert.equal(result.description, 'Bộ đề mẫu M3')
    assert.equal(result.questionCount, 2)
    assert.equal(result.optionCount, 8)
    assert.equal(result.preservedQuestionIdCount, 0)
    assert.equal(result.generatedQuestionIdCount, 2)
    assert.equal(result.regeneratedDuplicateIdCount, 0)
    assert.equal(result.warningCount, 0)

    const savedSet = await testDb.orm.public.QuizSet.include('questions', (q) =>
      q
        .orderBy((item) => item.position.asc())
        .include('options', (o) => o.orderBy((opt) => opt.position.asc())),
    ).first({ id: result.quizSetId })

    assert.ok(savedSet)
    assert.equal(savedSet.questions.length, 2)
    assert.equal(savedSet.questions[0]?.position, 0)
    assert.equal(savedSet.questions[0]?.imageUrl, 'https://example.com/kanji.png')
    assert.equal(savedSet.questions[0]?.explanationImageUrl, '/api/uploads/kanji-note.png')
    assert.equal(savedSet.questions[0]?.options.length, 4)
    assert.equal(savedSet.questions[0]?.options[0]?.isCorrect, true)
    assert.equal(savedSet.questions[1]?.position, 1)
    assert.equal(savedSet.questions[1]?.options[1]?.text, '`201 Created`')
    assert.equal(savedSet.questions[1]?.options[1]?.isCorrect, true)
  })

  it('imports JSON with optional warnings and applies title/description overrides', async () => {
    const folder = await createFolder(testDb, { name: 'Ôn nhanh', parentId: null })

    const raw = JSON.stringify({
      title: 'Tên gốc từ AI',
      questions: [
        {
          id: 'non-uuid-legacy-id',
          question: 'Câu hỏi thiếu gợi ý và giải thích',
          options: [
            { text: 'Đáp án đúng', isCorrect: true },
            { text: 'Đáp án sai', isCorrect: false },
          ],
        },
      ],
    })

    const result = await importQuizSet(testDb, {
      folderId: folder.id,
      rawJson: raw,
      titleOverride: 'Tên đã chỉnh ở Preview',
      descriptionOverride: 'Mô tả bổ sung từ người dùng',
    })

    assert.equal(result.title, 'Tên đã chỉnh ở Preview')
    assert.equal(result.description, 'Mô tả bổ sung từ người dùng')
    assert.ok(result.warningCount > 0)
    assert.equal(result.generatedQuestionIdCount, 1)

    const savedQuestions = await testDb.orm.public.Question.where({
      quizSetId: result.quizSetId,
    }).all()
    assert.equal(savedQuestions.length, 1)
    assert.equal(isValidUuid(savedQuestions[0]!.id), true)
    assert.equal(savedQuestions[0]!.hint, null)
  })

  it('preserves fresh valid UUID question IDs and regenerates only cross-DB colliding IDs in mixed batches', async () => {
    const folderA = await createFolder(testDb, { name: 'Nhánh A', parentId: null })
    const folderB = await createFolder(testDb, { name: 'Nhánh B', parentId: null })

    const firstImport = await importQuizSet(testDb, {
      folderId: folderA.id,
      rawJson: JSON.stringify({
        title: 'Đề gốc có UUID cố định',
        questions: [
          {
            id: UUID_1,
            question: 'Câu gốc 1',
            hint: 'Gợi ý 1',
            options: [
              { text: 'A', isCorrect: true, explanation: 'Đúng' },
              { text: 'B', isCorrect: false, explanation: 'Sai' },
              { text: 'C', isCorrect: false, explanation: 'Sai' },
              { text: 'D', isCorrect: false, explanation: 'Sai' },
            ],
          },
          {
            id: UUID_2,
            question: 'Câu gốc 2',
            hint: 'Gợi ý 2',
            options: [
              { text: 'A', isCorrect: true, explanation: 'Đúng' },
              { text: 'B', isCorrect: false, explanation: 'Sai' },
              { text: 'C', isCorrect: false, explanation: 'Sai' },
              { text: 'D', isCorrect: false, explanation: 'Sai' },
            ],
          },
        ],
      }),
    })

    assert.equal(firstImport.preservedQuestionIdCount, 2)
    assert.equal(firstImport.generatedQuestionIdCount, 0)
    assert.equal(firstImport.regeneratedDuplicateIdCount, 0)

    // Mixed batch: UUID_1 (already exists in DB) + UUID_3 (fresh valid UUID) + omitted id
    const secondImport = await importQuizSet(testDb, {
      folderId: folderB.id,
      rawJson: JSON.stringify({
        title: 'Đề sao chép pha trộn UUID',
        questions: [
          {
            id: UUID_1,
            question: 'Câu bản sao trùng UUID_1',
            hint: 'Gợi ý A',
            options: [
              { text: '1', isCorrect: true, explanation: 'Đúng' },
              { text: '2', isCorrect: false, explanation: 'Sai' },
              { text: '3', isCorrect: false, explanation: 'Sai' },
              { text: '4', isCorrect: false, explanation: 'Sai' },
            ],
          },
          {
            id: UUID_3,
            question: 'Câu mới giữ UUID_3',
            hint: 'Gợi ý B',
            options: [
              { text: '1', isCorrect: true, explanation: 'Đúng' },
              { text: '2', isCorrect: false, explanation: 'Sai' },
              { text: '3', isCorrect: false, explanation: 'Sai' },
              { text: '4', isCorrect: false, explanation: 'Sai' },
            ],
          },
          {
            question: 'Câu mới không có UUID',
            hint: 'Gợi ý C',
            options: [
              { text: '1', isCorrect: true, explanation: 'Đúng' },
              { text: '2', isCorrect: false, explanation: 'Sai' },
              { text: '3', isCorrect: false, explanation: 'Sai' },
              { text: '4', isCorrect: false, explanation: 'Sai' },
            ],
          },
        ],
      }),
    })

    assert.equal(secondImport.preservedQuestionIdCount, 1)
    assert.equal(secondImport.generatedQuestionIdCount, 2)
    assert.equal(secondImport.regeneratedDuplicateIdCount, 1)
    assert.equal(secondImport.optionCount, 12)

    // Verify original UUID_1 in Set 1 is untouched
    const originalQ1 = await testDb.orm.public.Question.first({ id: UUID_1 })
    assert.equal(originalQ1?.quizSetId, firstImport.quizSetId)
    assert.equal(originalQ1?.content, 'Câu gốc 1')

    // Verify Set 2 questions & order
    const set2Questions = await testDb.orm.public.Question.where({
      quizSetId: secondImport.quizSetId,
    })
      .include('options', (o) => o.orderBy((opt) => opt.position.asc()))
      .orderBy((q) => q.position.asc())
      .all()

    assert.equal(set2Questions.length, 3)
    assert.notEqual(set2Questions[0]?.id, UUID_1)
    assert.equal(isValidUuid(set2Questions[0]!.id), true)
    assert.equal(set2Questions[0]?.content, 'Câu bản sao trùng UUID_1')
    assert.equal(set2Questions[0]?.options.length, 4)

    assert.equal(set2Questions[1]?.id, UUID_3)
    assert.equal(set2Questions[1]?.content, 'Câu mới giữ UUID_3')
    assert.equal(set2Questions[1]?.options.length, 4)

    assert.equal(isValidUuid(set2Questions[2]!.id), true)
    assert.equal(set2Questions[2]?.content, 'Câu mới không có UUID')
    assert.equal(set2Questions[2]?.options.length, 4)
  })

  it('rejects blocking errors and non-existent folders without leaving partial rows', async () => {
    const folder = await createFolder(testDb, { name: 'Kiểm lỗi', parentId: null })

    // 1. Missing correct option
    await assert.rejects(
      () =>
        importQuizSet(testDb, {
          folderId: folder.id,
          rawJson: JSON.stringify({
            title: 'Đề lỗi thiếu đáp án đúng',
            questions: [
              {
                question: 'Q1',
                options: [
                  { text: 'A', isCorrect: false },
                  { text: 'B', isCorrect: false },
                ],
              },
            ],
          }),
        }),
      (error: unknown) =>
        error instanceof ImportServiceError &&
        error.code === 'INVALID_QUIZ_JSON' &&
        Boolean(error.issues?.some((issue) => issue.code === 'MISSING_CORRECT_OPTION')),
    )

    // 2. Non-existent target folder
    await assert.rejects(
      () =>
        importQuizSet(testDb, {
          folderId: MISSING_FOLDER_ID,
          rawJson: JSON.stringify({
            title: 'Đề hợp lệ nhưng sai thư mục',
            questions: [
              {
                question: 'Q1',
                hint: 'Hint',
                options: [
                  { text: 'A', isCorrect: true, explanation: 'Đúng' },
                  { text: 'B', isCorrect: false, explanation: 'Sai' },
                ],
              },
            ],
          }),
        }),
      (error: unknown) => error instanceof ImportServiceError && error.code === 'FOLDER_NOT_FOUND',
    )

    // 3. Exceeding max questions limit
    const tooManyQuestions = Array.from({ length: MAX_QUESTIONS_PER_IMPORT + 1 }, (_, i) => ({
      question: `Câu ${i + 1}`,
      hint: 'H',
      options: [
        { text: 'A', isCorrect: true, explanation: 'Đúng' },
        { text: 'B', isCorrect: false, explanation: 'Sai' },
      ],
    }))

    await assert.rejects(
      () =>
        importQuizSet(testDb, {
          folderId: folder.id,
          rawJson: JSON.stringify({
            title: 'Đề vượt giới hạn số câu',
            questions: tooManyQuestions,
          }),
        }),
      (error: unknown) =>
        error instanceof ImportServiceError && error.code === 'TOO_MANY_QUESTIONS',
    )

    // 4. Malformed JSON syntax
    await assert.rejects(
      () =>
        importQuizSet(testDb, {
          folderId: folder.id,
          rawJson: '{"title": "Broken", "questions": [',
        }),
      (error: unknown) =>
        error instanceof ImportServiceError &&
        error.code === 'INVALID_QUIZ_JSON' &&
        Boolean(error.issues?.some((issue) => issue.code === 'INVALID_JSON')),
    )

    // 5. Blank title override rejected by validation
    await assert.rejects(
      () =>
        importQuizSet(testDb, {
          folderId: folder.id,
          rawJson: JSON.stringify({
            title: 'Tên hợp lệ',
            questions: [
              {
                question: 'Q1',
                hint: 'H',
                options: [
                  { text: 'A', isCorrect: true, explanation: 'Đúng' },
                  { text: 'B', isCorrect: false, explanation: 'Sai' },
                ],
              },
            ],
          }),
          titleOverride: '   ',
        }),
      (error: unknown) => error instanceof ImportServiceError && error.code === 'VALIDATION_ERROR',
    )

    // 6. Oversized raw JSON payload rejected cleanly
    const oversizedJson = 'a'.repeat(MAX_IMPORT_FILE_BYTES + 10)
    await assert.rejects(
      () =>
        importQuizSet(testDb, {
          folderId: folder.id,
          rawJson: oversizedJson,
        }),
      (error: unknown) => error instanceof ImportServiceError && error.code === 'PAYLOAD_TOO_LARGE',
    )

    // Confirm DB has zero orphan quiz sets / questions / options
    const setCount = await testDb.orm.public.QuizSet.aggregate((a) => ({ count: a.count() }))
    const qCount = await testDb.orm.public.Question.aggregate((a) => ({ count: a.count() }))
    const optCount = await testDb.orm.public.QuestionOption.aggregate((a) => ({
      count: a.count(),
    }))

    assert.equal(setCount.count, 0)
    assert.equal(qCount.count, 0)
    assert.equal(optCount.count, 0)
  })
})
