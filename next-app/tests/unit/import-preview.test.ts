import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildImportPreview, validateImportFileMeta } from '../../features/import-export/preview'
import { MAX_IMPORT_FILE_BYTES } from '../../features/import-export/schemas'

describe('validateImportFileMeta', () => {
  it('accepts valid .json files within size limits', () => {
    assert.deepEqual(
      validateImportFileMeta({ name: 'kanji-n4.json', size: 1024, type: 'application/json' }),
      { ok: true },
    )
    assert.deepEqual(validateImportFileMeta({ name: 'EXPORT.JSON', size: 256, type: '' }), {
      ok: true,
    })
  })

  it('rejects non-json files, empty files, and oversized files', () => {
    const badExt = validateImportFileMeta({ name: 'diagram.png', size: 100, type: 'image/png' })
    assert.equal(badExt.ok, false)

    const empty = validateImportFileMeta({ name: 'empty.json', size: 0, type: 'application/json' })
    assert.equal(empty.ok, false)

    const oversized = validateImportFileMeta({
      name: 'huge.json',
      size: MAX_IMPORT_FILE_BYTES + 1,
      type: 'application/json',
    })
    assert.equal(oversized.ok, false)
  })
})

describe('buildImportPreview', () => {
  it('builds a clean preview from Gemini fenced JSON with zero errors and zero warnings', () => {
    const raw = `Đây là đề ôn tập của bạn:\n\`\`\`json\n${JSON.stringify({
      title: 'Ngữ pháp N4',
      description: 'Ôn tập thể bị động và sai khiến',
      questions: [
        {
          type: 'SINGLE_CHOICE',
          question: 'Chọn trợ từ đúng trong câu **母___叱られました**.',
          hint: 'Chủ thể thực hiện hành động trong câu bị động.',
          explanation: 'Câu bị động dùng trợ từ に cho đối tượng gây ra hành động.',
          options: [
            { text: 'に', isCorrect: true, explanation: 'Đúng, に đánh dấu tác nhân câu bị động.' },
            { text: 'を', isCorrect: false, explanation: 'Sai, を đánh dấu tân ngữ trực tiếp.' },
            { text: 'で', isCorrect: false, explanation: 'Sai, で chỉ địa điểm hoặc công cụ.' },
            { text: 'へ', isCorrect: false, explanation: 'Sai, へ chỉ phương hướng.' },
          ],
        },
      ],
    })}\n\`\`\`\nChúc bạn học tốt!`

    const report = buildImportPreview(raw)
    assert.equal(report.validation.valid, true)
    assert.equal(report.extraction.strippedCodeFence, true)
    assert.equal(report.extraction.strippedSurroundingText, true)
    assert.equal(report.suggestedTitle, 'Ngữ pháp N4')
    assert.equal(report.suggestedDescription, 'Ôn tập thể bị động và sai khiến')
    assert.equal(report.rootErrors.length, 0)
    assert.equal(report.rootWarnings.length, 0)
    assert.equal(report.questions.length, 1)
    assert.equal(report.questions[0]?.status, 'valid')
    assert.equal(report.questions[0]?.options.length, 4)
  })

  it('retains per-question preview items even when one question has a blocking error', () => {
    const payload = {
      title: 'Bộ đề kiểm tra lỗi cục bộ',
      questions: [
        {
          question: 'Câu 1 hoàn hảo',
          hint: 'Có gợi ý',
          options: [
            { text: 'A', isCorrect: true, explanation: 'Đúng' },
            { text: 'B', isCorrect: false, explanation: 'Sai' },
            { text: 'C', isCorrect: false, explanation: 'Sai' },
            { text: 'D', isCorrect: false, explanation: 'Sai' },
          ],
        },
        {
          question: 'Câu 2 cố tình thiếu đáp án đúng',
          hint: 'Có gợi ý',
          options: [
            { text: 'A', isCorrect: false, explanation: 'Sai' },
            { text: 'B', isCorrect: false, explanation: 'Sai' },
            { text: 'C', isCorrect: false, explanation: 'Sai' },
            { text: 'D', isCorrect: false, explanation: 'Sai' },
          ],
        },
        {
          question: 'Câu 3 thiếu gợi ý và giải thích (chỉ cảnh báo)',
          options: [
            { text: 'A', isCorrect: true },
            { text: 'B', isCorrect: false },
            { text: 'C', isCorrect: false },
            { text: 'D', isCorrect: false },
          ],
        },
      ],
    }

    const report = buildImportPreview(JSON.stringify(payload))
    assert.equal(report.validation.valid, false)
    assert.equal(report.validation.data, null)
    assert.equal(report.suggestedTitle, 'Bộ đề kiểm tra lỗi cục bộ')
    assert.equal(report.questions.length, 3)
    assert.equal(report.questions[0]?.status, 'valid')
    assert.equal(report.questions[1]?.status, 'error')
    assert.ok(report.questions[1]?.errors.some((e) => e.code === 'MISSING_CORRECT_OPTION'))
    assert.equal(report.questions[2]?.status, 'warning')
    assert.ok(report.questions[2]?.warnings.some((w) => w.code === 'MISSING_HINT'))
  })

  it('surfaces syntax error in rootErrors with empty question list on broken JSON', () => {
    const report = buildImportPreview('{\n  "title": "Lỗi cú pháp",\n  "questions": [\n}')
    assert.equal(report.validation.valid, false)
    assert.equal(report.questions.length, 0)
    assert.equal(report.rootErrors.length, 1)
    assert.equal(report.rootErrors[0]?.code, 'INVALID_JSON')
    assert.ok(report.rootErrors[0]?.location?.line)
  })

  it('handles non-object question/option entries and multiple code fences without crashing', () => {
    const raw = `Ghi chú nhỏ:\n\`\`\`ts\nconst x = 1\n\`\`\`\nJSON bộ đề:\n\`\`\`json\n${JSON.stringify(
      {
        title: 'Bộ đề chứa phần tử lỗi kiểu',
        questions: [
          'không phải object',
          {
            question: 'Câu có phương án không phải object',
            options: [null, { text: 'B', isCorrect: true, explanation: 'Đúng' }],
          },
        ],
      },
    )}\n\`\`\``

    const report = buildImportPreview(raw)
    assert.equal(report.validation.valid, false)
    assert.equal(report.extraction.strippedCodeFence, true)
    assert.equal(report.extraction.strippedSurroundingText, true)
    assert.equal(report.questions.length, 2)
    assert.equal(report.questions[0]?.status, 'error')
    assert.ok(report.questions[0]?.errors.some((e) => e.code === 'INVALID_QUESTION_ITEM'))
    assert.equal(report.questions[1]?.status, 'error')
    assert.ok(report.questions[1]?.errors.some((e) => e.code === 'INVALID_OPTION_ITEM'))
  })

  it('builds rich preview items for all 4 question types including FILL_BLANK acceptedAnswers and TRUE_FALSE shorthand', () => {
    const report = buildImportPreview(
      JSON.stringify({
        title: 'Đề hỗn hợp 4 dạng',
        questions: [
          {
            type: 'MULTIPLE_CHOICE',
            question: 'Chọn nhiều đáp án đúng',
            hint: 'Gợi ý',
            options: [
              { text: 'A', isCorrect: true, explanation: 'Đúng' },
              { text: 'B', isCorrect: true, explanation: 'Đúng' },
              { text: 'C', isCorrect: false, explanation: 'Sai' },
            ],
          },
          {
            type: 'TRUE_FALSE',
            question: 'Câu Đúng/Sai dạng gọn',
            hint: 'Gợi ý',
            correctAnswer: true,
            explanation: 'Giải thích Đúng/Sai',
          },
          {
            type: 'FILL_BLANK',
            question: 'Điền từ tiếng Nhật',
            hint: 'Gợi ý',
            acceptedAnswers: ['としょかん', '図書館'],
            caseSensitive: true,
            explanation: 'Thư viện',
          },
        ],
      }),
    )

    assert.equal(report.validation.valid, true)
    assert.equal(report.questions.length, 3)
    assert.equal(report.questions[0]?.type, 'MULTIPLE_CHOICE')
    assert.equal(report.questions[0]?.options.filter((o) => o.isCorrect).length, 2)
    assert.equal(report.questions[1]?.type, 'TRUE_FALSE')
    assert.equal(report.questions[1]?.options.length, 2)
    assert.equal(report.questions[2]?.type, 'FILL_BLANK')
    assert.equal(report.questions[2]?.caseSensitive, true)
    assert.deepEqual(report.questions[2]?.acceptedAnswers, ['としょかん', '図書館'])
    assert.equal(report.questions[2]?.options.length, 0)
  })
})
