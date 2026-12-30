import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  extractJsonPayload,
  isValidImageUrl,
  isValidUuid,
  stripJsonCodeFence,
  validateQuizImportJson,
} from '../../lib/quiz-json-schema'

const VALID_UUID_1 = '0194f3a2-7b1c-7000-8000-000000000001'
const VALID_UUID_2 = '0194f3a2-7b1c-7000-8000-000000000002'

function buildValidPayload(overrides?: Record<string, unknown>) {
  return {
    title: '  Kanji N4 — Từ ghép phổ biến  ',
    description: '  Bộ câu hỏi ôn tập N4  ',
    questions: [
      {
        id: VALID_UUID_1,
        type: 'SINGLE_CHOICE',
        question: 'Cách đọc đúng của **出発** là gì?',
        imageUrl: 'https://example.com/kanji.png',
        explanationImageUrl: '/api/uploads/kanji-note.webp',
        hint: 'Chú ý biến âm hàng は sau âm ngắt っ.',
        explanation: '出発（しゅっぱつ）nghĩa là xuất phát.',
        options: [
          { text: 'しゅっぱつ', isCorrect: true, explanation: 'Đúng, biến âm chuẩn.' },
          { text: 'しゅつはつ', isCorrect: false, explanation: 'Sai, thiếu biến âm.' },
          { text: 'しゅっはつ', isCorrect: false, explanation: 'Sai, chưa đổi は thành ぱ.' },
          { text: 'でぱつ', isCorrect: false, explanation: 'Sai, ghép sai âm Kun.' },
        ],
      },
    ],
    ...overrides,
  }
}

describe('stripJsonCodeFence & helpers', () => {
  it('strips ```json and generic ``` code fences with whitespace and BOM', () => {
    const fenced = '\uFEFF  ```json\n{"title":"A","questions":[]}\n```  '
    assert.equal(stripJsonCodeFence(fenced), '{"title":"A","questions":[]}')

    const generic = '```\r\n{"title":"B","questions":[]}\r\n```'
    assert.equal(stripJsonCodeFence(generic), '{"title":"B","questions":[]}')
  })

  it('extracts JSON block when AI adds short intro/outro outside fence even when JSON strings contain nested markdown fences', () => {
    const innerJson = JSON.stringify({
      title: 'IT Nested Fence',
      questions: [
        {
          question: 'Kết quả đoạn mã sau là gì?\n```ts\nconst x = 1\n```',
          hint: 'Xem kiểu dữ liệu',
          options: [
            { text: '1', isCorrect: true, explanation: 'Đúng' },
            { text: '2', isCorrect: false, explanation: 'Sai' },
            { text: '3', isCorrect: false, explanation: 'Sai' },
            { text: '4', isCorrect: false, explanation: 'Sai' },
          ],
        },
      ],
    })
    const withChatter = `Đây là bộ đề JSON của bạn:\n\`\`\`json\n${innerJson}\n\`\`\`\nChúc bạn học tốt!`
    assert.equal(stripJsonCodeFence(withChatter), innerJson)

    const result = validateQuizImportJson(withChatter)
    assert.equal(result.valid, true)
    assert.equal(result.errors.length, 0)
    assert.equal(result.warnings.length, 0)
  })

  it('preserves raw JSON that contains nested markdown code fences inside strings', () => {
    const nested = JSON.stringify({
      title: 'IT Markdown',
      questions: [
        {
          question: 'Đoạn mã sau in ra gì?\n```json\n{"a": 1}\n```',
          options: [],
        },
      ],
    })
    assert.equal(stripJsonCodeFence(nested), nested)
  })

  it('extracts JSON from 4-backtick fences, tilde fences, and prose without code fences', () => {
    const innerJson = JSON.stringify(buildValidPayload())

    const fourBackticks = `\`\`\`\`json\n${innerJson}\n\`\`\`\``
    const fourRes = extractJsonPayload(fourBackticks)
    assert.equal(fourRes.strippedCodeFence, true)
    assert.equal(fourRes.strippedSurroundingText, false)
    assert.equal(fourRes.jsonText, innerJson)

    const tildeFence = `~~~json\n${innerJson}\n~~~`
    const tildeRes = extractJsonPayload(tildeFence)
    assert.equal(tildeRes.strippedCodeFence, true)
    assert.equal(tildeRes.jsonText, innerJson)

    const proseWrappedRaw = `Dưới đây là bộ câu hỏi cho bạn:\n${innerJson}\nChúc bạn ôn tập hiệu quả!`
    const proseRes = extractJsonPayload(proseWrappedRaw)
    assert.equal(proseRes.strippedCodeFence, false)
    assert.equal(proseRes.strippedSurroundingText, true)
    assert.equal(proseRes.jsonText, innerJson)

    const trailingProseOnly = `${innerJson}\nHy vọng bộ đề này hữu ích!`
    const trailingRes = extractJsonPayload(trailingProseOnly)
    assert.equal(trailingRes.strippedSurroundingText, true)
    assert.equal(trailingRes.jsonText, innerJson)
  })

  it('reports Vietnamese syntax diagnostics with line/column and actionable hints', () => {
    const trailingComma = `{\n  "title": "Test",\n  "questions": [],\n}`
    const trailingRes = validateQuizImportJson(trailingComma)
    assert.equal(trailingRes.valid, false)
    assert.equal(trailingRes.errors[0]?.code, 'INVALID_JSON')
    assert.ok(trailingRes.errors[0]?.location?.line)
    assert.match(trailingRes.errors[0]?.message ?? '', /dòng \d+, cột \d+/i)
    assert.match(trailingRes.errors[0]?.message ?? '', /dấu phẩy thừa/i)

    const truncated = `{"title": "Cắt ngang", "questions": [{"question": "Q1"`
    const truncatedRes = validateQuizImportJson(truncated)
    assert.equal(truncatedRes.valid, false)
    assert.equal(truncatedRes.errors[0]?.code, 'INVALID_JSON')
    assert.match(truncatedRes.errors[0]?.message ?? '', /cắt ngang/i)
  })

  it('validates UUID and image URL formats safely', () => {
    assert.equal(isValidUuid(VALID_UUID_1), true)
    assert.equal(isValidUuid(VALID_UUID_1.toUpperCase()), true)
    assert.equal(isValidUuid('q-1'), false)

    assert.equal(isValidImageUrl('https://cdn.example.com/diagram.png'), true)
    assert.equal(isValidImageUrl('http://localhost:3000/img.jpg'), true)
    assert.equal(isValidImageUrl('/api/uploads/2026/diagram.png'), true)
    assert.equal(isValidImageUrl('/api/uploads/../secret.png'), false)
    assert.equal(isValidImageUrl('javascript:alert(1)'), false)
    assert.equal(isValidImageUrl('data:image/png;base64,AAA'), false)
    assert.equal(isValidImageUrl('not a url'), false)
  })
})

describe('validateQuizImportJson — happy path & backward compatibility', () => {
  it('accepts a complete valid payload with zero errors and zero warnings', () => {
    const raw = JSON.stringify(buildValidPayload())
    const result = validateQuizImportJson(raw)

    assert.equal(result.valid, true)
    assert.equal(result.errors.length, 0)
    assert.equal(result.warnings.length, 0)
    assert.equal(result.summary.totalQuestions, 1)
    assert.equal(result.summary.validQuestions, 1)
    assert.ok(result.data)
    assert.equal(result.data.title, 'Kanji N4 — Từ ghép phổ biến')
    assert.equal(result.data.description, 'Bộ câu hỏi ôn tập N4')
    assert.equal(result.data.questions[0].id, VALID_UUID_1)
    assert.equal(result.data.questions[0].type, 'SINGLE_CHOICE')
    assert.equal(result.data.questions[0].imageUrl, 'https://example.com/kanji.png')
    assert.equal(result.data.questions[0].explanationImageUrl, '/api/uploads/kanji-note.webp')
  })

  it('accepts valid JSON wrapped in ```json code fence', () => {
    const raw = `\`\`\`json\n${JSON.stringify(buildValidPayload(), null, 2)}\n\`\`\``
    const result = validateQuizImportJson(raw)
    assert.equal(result.valid, true)
    assert.equal(result.errors.length, 0)
    assert.equal(result.warnings.length, 0)
  })

  it('keeps backward compatibility when type, id, description, imageUrl are omitted', () => {
    const legacy = {
      title: 'Đề cũ không có type và imageUrl',
      questions: [
        {
          question: 'HTTP mặc định dùng cổng nào?',
          hint: 'Cổng chuẩn trước khi có HTTPS (443).',
          options: [
            { text: '80', isCorrect: true, explanation: 'HTTP chuẩn dùng TCP port 80.' },
            { text: '443', isCorrect: false, explanation: '443 dùng cho HTTPS.' },
            { text: '22', isCorrect: false, explanation: '22 dùng cho SSH.' },
            { text: '5432', isCorrect: false, explanation: '5432 dùng cho PostgreSQL.' },
          ],
        },
      ],
    }

    const result = validateQuizImportJson(JSON.stringify(legacy))
    assert.equal(result.valid, true)
    assert.equal(result.errors.length, 0)
    assert.equal(result.warnings.length, 0)
    assert.ok(result.data)
    assert.equal(result.data.description, null)
    assert.equal(result.data.questions[0].id, null)
    assert.equal(result.data.questions[0].type, 'SINGLE_CHOICE')
    assert.equal(result.data.questions[0].imageUrl, null)
    assert.equal(result.data.questions[0].explanationImageUrl, null)
  })
})

describe('validateQuizImportJson — blocking errors', () => {
  it('blocks empty input and malformed JSON syntax', () => {
    const emptyRes = validateQuizImportJson('   ')
    assert.equal(emptyRes.valid, false)
    assert.equal(emptyRes.errors[0]?.code, 'EMPTY_INPUT')

    const syntaxRes = validateQuizImportJson('{ "title": "Broken", ')
    assert.equal(syntaxRes.valid, false)
    assert.equal(syntaxRes.errors[0]?.code, 'INVALID_JSON')
  })

  it('blocks root arrays and non-object roots', () => {
    const arrayRes = validateQuizImportJson('[{"question":"Q1"}]')
    assert.equal(arrayRes.valid, false)
    assert.equal(arrayRes.errors[0]?.code, 'INVALID_ROOT_TYPE')

    const nullRes = validateQuizImportJson('null')
    assert.equal(nullRes.valid, false)
    assert.equal(nullRes.errors[0]?.code, 'INVALID_ROOT_TYPE')
  })

  it('blocks missing/empty title and missing/empty questions', () => {
    const noTitle = validateQuizImportJson(JSON.stringify(buildValidPayload({ title: '   ' })))
    assert.equal(noTitle.valid, false)
    assert.ok(noTitle.errors.some((e) => e.code === 'MISSING_TITLE'))

    const emptyQuestions = validateQuizImportJson(
      JSON.stringify(buildValidPayload({ questions: [] })),
    )
    assert.equal(emptyQuestions.valid, false)
    assert.ok(emptyQuestions.errors.some((e) => e.code === 'EMPTY_QUESTIONS'))

    const missingQuestions = validateQuizImportJson(
      JSON.stringify({ title: 'Bộ đề thiếu câu hỏi' }),
    )
    assert.equal(missingQuestions.valid, false)
    assert.ok(missingQuestions.errors.some((e) => e.code === 'MISSING_QUESTIONS'))
  })

  it('blocks invalid question content, unsupported type, and invalid option counts', () => {
    const payload = {
      title: 'Bộ đề nhiều lỗi',
      questions: [
        {
          type: 'MATCHING_PAIRS',
          question: '   ',
          hint: 'Gợi ý',
          options: [{ text: 'Chỉ 1 đáp án', isCorrect: true, explanation: 'OK' }],
        },
        {
          type: 'SINGLE_CHOICE',
          question: 'Quá nhiều phương án',
          hint: 'Gợi ý',
          options: Array.from({ length: 9 }, (_, i) => ({
            text: `Opt ${i + 1}`,
            isCorrect: i === 0,
            explanation: 'Giải thích',
          })),
        },
      ],
    }

    const res = validateQuizImportJson(JSON.stringify(payload))
    assert.equal(res.valid, false)
    assert.equal(res.data, null)
    assert.equal(res.summary.totalQuestions, 2)
    assert.equal(res.summary.validQuestions, 0)
    assert.ok(
      res.errors.some((e) => e.code === 'UNSUPPORTED_QUESTION_TYPE' && e.questionNumber === 1),
    )
    assert.ok(
      res.errors.some((e) => e.code === 'MISSING_QUESTION_CONTENT' && e.questionNumber === 1),
    )
    assert.ok(res.errors.some((e) => e.code === 'TOO_FEW_OPTIONS' && e.questionNumber === 1))
    assert.ok(res.errors.some((e) => e.code === 'TOO_MANY_OPTIONS' && e.questionNumber === 2))
  })

  it('blocks 0 correct options, multiple correct options, empty option text, and non-boolean isCorrect', () => {
    const payload = {
      title: 'Lỗi phương án',
      questions: [
        {
          question: 'Không có đáp án đúng',
          hint: 'Gợi ý',
          options: [
            { text: 'A', isCorrect: false, explanation: 'Sai' },
            { text: 'B', isCorrect: false, explanation: 'Sai' },
          ],
        },
        {
          question: 'Có 2 đáp án đúng',
          hint: 'Gợi ý',
          options: [
            { text: 'A', isCorrect: true, explanation: 'Đúng' },
            { text: 'B', isCorrect: true, explanation: 'Cũng đúng' },
          ],
        },
        {
          question: 'Phương án lỗi kiểu và rỗng text',
          hint: 'Gợi ý',
          options: [
            { text: '', isCorrect: 'yes', explanation: 'Lỗi' },
            { text: 'B', isCorrect: false, explanation: 'Sai' },
          ],
        },
      ],
    }

    const res = validateQuizImportJson(JSON.stringify(payload))
    assert.equal(res.valid, false)
    assert.ok(res.errors.some((e) => e.code === 'MISSING_CORRECT_OPTION' && e.questionNumber === 1))
    assert.ok(
      res.errors.some((e) => e.code === 'MULTIPLE_CORRECT_OPTIONS' && e.questionNumber === 2),
    )
    assert.ok(
      res.errors.some(
        (e) => e.code === 'MISSING_OPTION_TEXT' && e.questionNumber === 3 && e.optionNumber === 1,
      ),
    )
    assert.ok(
      res.errors.some(
        (e) =>
          e.code === 'INVALID_OPTION_IS_CORRECT' && e.questionNumber === 3 && e.optionNumber === 1,
      ),
    )
  })

  it('blocks duplicate valid UUID ids across questions in the same import', () => {
    const base = buildValidPayload()
    const payload = {
      title: base.title,
      questions: [
        base.questions[0],
        {
          ...base.questions[0],
          id: VALID_UUID_1.toUpperCase(),
          question: 'Câu 2 trùng UUID với câu 1',
        },
      ],
    }

    const res = validateQuizImportJson(JSON.stringify(payload))
    assert.equal(res.valid, false)
    assert.ok(res.errors.some((e) => e.code === 'DUPLICATE_QUESTION_ID' && e.questionNumber === 2))
    assert.equal(res.summary.validQuestions, 1)
  })
})

describe('validateQuizImportJson — non-blocking warnings', () => {
  it('warns on missing hint, missing option explanations, non-standard option count, duplicate option text, non-UUID id, and invalid image URLs while keeping valid=true', () => {
    const payload = {
      title: 'Bộ đề nhiều cảnh báo nhưng vẫn lưu được',
      questions: [
        {
          id: 'custom-non-uuid-1',
          question: 'Câu hỏi thiếu hint và giải thích',
          imageUrl: 'javascript:alert(1)',
          explanationImageUrl: '/api/uploads/../escape.png',
          options: [
            { text: 'Đáp án A', isCorrect: true },
            { text: 'đáp án   a', isCorrect: false, explanation: '' },
            { text: 'Đáp án C', isCorrect: false },
          ],
        },
        {
          id: VALID_UUID_2,
          question: 'Câu 2 đầy đủ chuẩn',
          hint: 'Có gợi ý',
          options: [
            { text: '1', isCorrect: true, explanation: 'Đúng' },
            { text: '2', isCorrect: false, explanation: 'Sai' },
            { text: '3', isCorrect: false, explanation: 'Sai' },
            { text: '4', isCorrect: false, explanation: 'Sai' },
          ],
        },
      ],
    }

    const res = validateQuizImportJson(JSON.stringify(payload))
    assert.equal(res.valid, true)
    assert.equal(res.errors.length, 0)
    assert.ok(res.data)
    assert.equal(res.summary.totalQuestions, 2)
    assert.equal(res.summary.validQuestions, 2)

    // Normalized fallbacks for invalid optional fields
    assert.equal(res.data.questions[0].id, null)
    assert.equal(res.data.questions[0].hint, null)
    assert.equal(res.data.questions[0].imageUrl, null)
    assert.equal(res.data.questions[0].explanationImageUrl, null)
    assert.equal(res.data.questions[1].id, VALID_UUID_2)

    const warningCodes = res.warnings.map((w) => w.code)
    assert.ok(warningCodes.includes('INVALID_QUESTION_ID'))
    assert.ok(warningCodes.includes('MISSING_HINT'))
    assert.ok(warningCodes.includes('INVALID_IMAGE_URL'))
    assert.ok(warningCodes.includes('NON_STANDARD_OPTION_COUNT'))
    assert.ok(warningCodes.includes('DUPLICATE_OPTION_TEXT'))
    assert.ok(warningCodes.includes('MISSING_OPTION_EXPLANATION'))
  })

  it('supports optional "tags" array with backward compatibility, deduplication, and non-blocking warnings for invalid entries', () => {
    // 1. Legacy JSON without "tags" produces tags=[] and 0 warnings
    const legacyRes = validateQuizImportJson(JSON.stringify(buildValidPayload()))
    assert.equal(legacyRes.valid, true)
    assert.equal(legacyRes.warnings.length, 0)
    assert.deepEqual(legacyRes.data?.tags, [])

    // 2. Valid tags with leading # and case-insensitive duplicates are cleaned and deduped
    const taggedRes = validateQuizImportJson(
      JSON.stringify(
        buildValidPayload({
          tags: ['  #Kanji-N4 ', 'kanji-n4', 'Ôn thi', '#C#'],
        }),
      ),
    )
    assert.equal(taggedRes.valid, true)
    assert.equal(taggedRes.warnings.length, 0)
    assert.deepEqual(taggedRes.data?.tags, ['Kanji-N4', 'Ôn thi', 'C#'])

    // 3. Invalid tag entries emit INVALID_TAGS warnings without blocking import
    const mixedRes = validateQuizImportJson(
      JSON.stringify(
        buildValidPayload({
          tags: ['valid-tag', '###', 123, 'x'.repeat(60)],
        }),
      ),
    )
    assert.equal(mixedRes.valid, true)
    assert.deepEqual(mixedRes.data?.tags, ['valid-tag'])
    assert.equal(mixedRes.warnings.filter((w) => w.code === 'INVALID_TAGS').length, 3)

    // 4. Non-array "tags" emits warning and falls back to []
    const nonArrayRes = validateQuizImportJson(
      JSON.stringify(
        buildValidPayload({
          tags: 'kanji-n4',
        }),
      ),
    )
    assert.equal(nonArrayRes.valid, true)
    assert.deepEqual(nonArrayRes.data?.tags, [])
    assert.ok(nonArrayRes.warnings.some((w) => w.code === 'INVALID_TAGS'))
  })
})

describe('validateQuizImportJson — M13 multi-type & backward compatibility', () => {
  it('validates a mixed quiz containing SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE (full & shorthand), and FILL_BLANK', () => {
    const payload = {
      title: 'Đề hỗn hợp 4 dạng bài',
      tags: ['m13', 'tong-hop'],
      questions: [
        {
          // Legacy M1 format: omitted type defaults to SINGLE_CHOICE
          question: 'Câu 1 dạng cũ thiếu trường type',
          hint: 'Gợi ý 1',
          options: [
            { text: 'A', isCorrect: true, explanation: 'Đúng' },
            { text: 'B', isCorrect: false, explanation: 'Sai' },
            { text: 'C', isCorrect: false, explanation: 'Sai' },
            { text: 'D', isCorrect: false, explanation: 'Sai' },
          ],
        },
        {
          type: 'MULTIPLE_CHOICE',
          question: 'Chọn các giao thức thuộc tầng giao vận (Transport Layer):',
          hint: 'Nghĩ tới 2 giao thức phổ biến nhất của TCP/IP.',
          explanation: 'TCP và UDP hoạt động ở tầng Transport.',
          options: [
            { text: 'TCP', isCorrect: true, explanation: 'Đúng.' },
            { text: 'UDP', isCorrect: true, explanation: 'Đúng.' },
            { text: 'HTTP', isCorrect: false, explanation: 'Sai, tầng Application.' },
            { text: 'IP', isCorrect: false, explanation: 'Sai, tầng Network.' },
          ],
        },
        {
          type: 'TRUE_FALSE',
          question: 'Nhận định: HTTP GET nên là idempotent.',
          hint: 'GET chỉ đọc dữ liệu.',
          options: [
            { text: 'Đúng', isCorrect: true, explanation: 'Đúng theo RFC 9110.' },
            { text: 'Sai', isCorrect: false, explanation: 'Sai.' },
          ],
        },
        {
          type: 'TRUE_FALSE',
          question: 'Nhận định dạng gọn: POST luôn idempotent.',
          hint: 'POST có thể tạo tài nguyên mới mỗi lần gọi.',
          correctAnswer: false,
          explanation: 'POST không có bảo đảm idempotent.',
        },
        {
          type: 'FILL_BLANK',
          question: 'Lệnh đo thời gian thực thi thật trong PostgreSQL là `____`.',
          hint: 'EXPLAIN + ...',
          acceptedAnswers: ['EXPLAIN ANALYZE', 'EXPLAIN (ANALYZE)'],
          caseSensitive: false,
          explanation: 'EXPLAIN ANALYZE chạy thật truy vấn.',
        },
      ],
    }

    const res = validateQuizImportJson(JSON.stringify(payload))
    assert.equal(res.valid, true, res.errors.map((e) => e.message).join('; '))
    assert.equal(res.errors.length, 0)
    assert.equal(res.warnings.length, 0)
    assert.ok(res.data)
    assert.deepEqual(
      res.data.questions.map((q) => q.type),
      ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'TRUE_FALSE', 'FILL_BLANK'],
    )
    // TRUE_FALSE shorthand auto-generated 2 options
    assert.deepEqual(
      res.data.questions[3]!.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
      [
        { text: 'Đúng', isCorrect: false },
        { text: 'Sai', isCorrect: true },
      ],
    )
    // FILL_BLANK mapped to accepted options
    assert.equal(res.data.questions[4]!.caseSensitive, false)
    assert.deepEqual(
      res.data.questions[4]!.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
      [
        { text: 'EXPLAIN ANALYZE', isCorrect: true },
        { text: 'EXPLAIN (ANALYZE)', isCorrect: true },
      ],
    )
  })

  it('enforces blocking rules and emits warnings properly for MULTIPLE_CHOICE, TRUE_FALSE, and FILL_BLANK', () => {
    // 1. MULTIPLE_CHOICE with only 1 correct option -> blocking error TOO_FEW_CORRECT_OPTIONS
    const mcTooFew = validateQuizImportJson(
      JSON.stringify({
        title: 'MC lỗi',
        questions: [
          {
            type: 'MULTIPLE_CHOICE',
            question: 'Chỉ 1 đáp án đúng',
            hint: 'Gợi ý',
            options: [
              { text: 'A', isCorrect: true, explanation: 'Đúng' },
              { text: 'B', isCorrect: false, explanation: 'Sai' },
            ],
          },
        ],
      }),
    )
    assert.equal(mcTooFew.valid, false)
    assert.ok(mcTooFew.errors.some((e) => e.code === 'TOO_FEW_CORRECT_OPTIONS'))

    // 2. MULTIPLE_CHOICE with all options correct -> warning ALL_OPTIONS_CORRECT but valid=true
    const mcAllCorrect = validateQuizImportJson(
      JSON.stringify({
        title: 'MC tất cả đúng',
        questions: [
          {
            type: 'MULTIPLE_CHOICE',
            question: 'Cả 2 đều đúng',
            hint: 'Gợi ý',
            options: [
              { text: 'A', isCorrect: true, explanation: 'Đúng' },
              { text: 'B', isCorrect: true, explanation: 'Đúng' },
            ],
          },
        ],
      }),
    )
    assert.equal(mcAllCorrect.valid, true)
    assert.ok(mcAllCorrect.warnings.some((w) => w.code === 'ALL_OPTIONS_CORRECT'))

    // 3. TRUE_FALSE with 3 options or invalid correctAnswer -> blocking error
    const tfInvalid = validateQuizImportJson(
      JSON.stringify({
        title: 'TF lỗi',
        questions: [
          {
            type: 'TRUE_FALSE',
            question: 'Có 3 phương án',
            hint: 'Gợi ý',
            options: [
              { text: 'Đúng', isCorrect: true, explanation: 'OK' },
              { text: 'Sai', isCorrect: false, explanation: 'NO' },
              { text: 'Không rõ', isCorrect: false, explanation: 'NO' },
            ],
          },
          {
            type: 'TRUE_FALSE',
            question: 'correctAnswer không phải boolean',
            hint: 'Gợi ý',
            correctAnswer: 'true',
          },
        ],
      }),
    )
    assert.equal(tfInvalid.valid, false)
    assert.ok(
      tfInvalid.errors.some(
        (e) => e.code === 'INVALID_TRUE_FALSE_OPTION_COUNT' && e.questionNumber === 1,
      ),
    )
    assert.ok(
      tfInvalid.errors.some((e) => e.code === 'INVALID_CORRECT_ANSWER' && e.questionNumber === 2),
    )

    // 4. FILL_BLANK blocking errors (missing/empty acceptedAnswers, invalid caseSensitive)
    const fbErrors = validateQuizImportJson(
      JSON.stringify({
        title: 'FB lỗi',
        questions: [
          {
            type: 'FILL_BLANK',
            question: 'Thiếu acceptedAnswers',
            hint: 'Gợi ý',
            caseSensitive: 'yes',
          },
          {
            type: 'FILL_BLANK',
            question: 'acceptedAnswers rỗng',
            hint: 'Gợi ý',
            acceptedAnswers: [],
          },
        ],
      }),
    )
    assert.equal(fbErrors.valid, false)
    assert.ok(fbErrors.errors.some((e) => e.code === 'MISSING_ACCEPTED_ANSWERS'))
    assert.ok(
      fbErrors.errors.some((e) => e.code === 'INVALID_FIELD_TYPE' && e.field === 'caseSensitive'),
    )
    assert.ok(fbErrors.errors.some((e) => e.code === 'EMPTY_ACCEPTED_ANSWERS'))

    // 5. FILL_BLANK deduplicates normalized answers and warns on duplicate + missing explanation
    const fbWarnings = validateQuizImportJson(
      JSON.stringify({
        title: 'FB cảnh báo',
        questions: [
          {
            type: 'FILL_BLANK',
            question: 'Điền từ mẫu',
            hint: 'Gợi ý',
            acceptedAnswers: ['Explain Analyze', '  explain\u3000analyze  '],
            caseSensitive: false,
          },
        ],
      }),
    )
    assert.equal(fbWarnings.valid, true)
    assert.equal(fbWarnings.data?.questions[0]?.options.length, 1)
    assert.ok(fbWarnings.warnings.some((w) => w.code === 'DUPLICATE_ACCEPTED_ANSWER'))
    assert.ok(fbWarnings.warnings.some((w) => w.code === 'MISSING_QUESTION_EXPLANATION'))
  })
})
