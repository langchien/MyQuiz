import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  convertQuestionDraftType,
  createEmptyOptionDraft,
  createEmptyQuestionDraft,
  draftToQuestionPayload,
  hasQuestionDraftErrors,
  isQuestionDraftDirty,
  moveItemToIndex,
  questionToDraft,
  validateQuestionDraftClient,
  type QuestionDraft,
} from '../../features/editor/reorder'
import {
  MAX_OPTIONS_PER_QUESTION,
  MIN_OPTIONS_PER_QUESTION,
  OPTION_EXPLANATION_MAX_LENGTH,
  OPTION_TEXT_MAX_LENGTH,
  QUESTION_CONTENT_MAX_LENGTH,
  QUESTION_EXPLANATION_MAX_LENGTH,
  QUESTION_HINT_MAX_LENGTH,
  QUIZ_DESCRIPTION_MAX_LENGTH,
  QUIZ_TITLE_MAX_LENGTH,
  createQuestionInputSchema,
  createQuizSetInputSchema,
  deleteQuestionInputSchema,
  questionPayloadSchema,
  reorderQuestionsInputSchema,
  updateQuestionInputSchema,
  updateQuizSetMetaInputSchema,
  type EditableQuestion,
} from '../../features/editor/schemas'

const FOLDER_ID = '0195c000-0000-7000-8000-000000000001'
const QUIZ_SET_ID = '0195c000-0000-7000-8000-000000000002'
const QUESTION_1 = '0195c000-0000-7000-8000-000000000011'
const QUESTION_2 = '0195c000-0000-7000-8000-000000000012'
const OPT_1 = '0195c000-0000-7000-8000-000000000101'
const OPT_2 = '0195c000-0000-7000-8000-000000000102'
const OPT_3 = '0195c000-0000-7000-8000-000000000103'

function buildValidOptions() {
  return [
    { id: OPT_1, text: 'Phương án A', isCorrect: true, explanation: 'Vì A đúng' },
    { id: OPT_2, text: 'Phương án B', isCorrect: false, explanation: '   ' },
  ]
}

describe('editor schemas', () => {
  describe('createQuizSetInputSchema & updateQuizSetMetaInputSchema', () => {
    it('trims title/description and normalizes blank or omitted description to null', () => {
      const created = createQuizSetInputSchema.safeParse({
        folderId: FOLDER_ID,
        title: '  Đề ôn tập N3  ',
        description: '   ',
      })
      assert.equal(created.success, true)
      if (created.success) {
        assert.equal(created.data.title, 'Đề ôn tập N3')
        assert.equal(created.data.description, null)
      }

      const withoutDesc = createQuizSetInputSchema.safeParse({
        folderId: FOLDER_ID,
        title: 'Đề không mô tả',
      })
      assert.equal(withoutDesc.success, true)
      if (withoutDesc.success) {
        assert.equal(withoutDesc.data.description, null)
      }

      const updated = updateQuizSetMetaInputSchema.safeParse({
        quizSetId: QUIZ_SET_ID,
        title: '  Tiêu đề mới  ',
        description: '  Mô tả ngắn  ',
      })
      assert.equal(updated.success, true)
      if (updated.success) {
        assert.equal(updated.data.title, 'Tiêu đề mới')
        assert.equal(updated.data.description, 'Mô tả ngắn')
      }
    })

    it('rejects invalid UUID, blank title, or oversized title/description', () => {
      assert.equal(
        createQuizSetInputSchema.safeParse({ folderId: 'bad', title: 'OK' }).success,
        false,
      )
      assert.equal(
        createQuizSetInputSchema.safeParse({ folderId: FOLDER_ID, title: '   ' }).success,
        false,
      )
      assert.equal(
        createQuizSetInputSchema.safeParse({
          folderId: FOLDER_ID,
          title: 'a'.repeat(QUIZ_TITLE_MAX_LENGTH + 1),
        }).success,
        false,
      )
      assert.equal(
        updateQuizSetMetaInputSchema.safeParse({
          quizSetId: QUIZ_SET_ID,
          title: 'OK',
          description: 'd'.repeat(QUIZ_DESCRIPTION_MAX_LENGTH + 1),
        }).success,
        false,
      )
      assert.equal(
        updateQuizSetMetaInputSchema.safeParse({
          quizSetId: 'not-a-uuid',
          title: 'OK',
        }).success,
        false,
      )
    })
  })

  describe('createQuestionInputSchema & updateQuestionInputSchema', () => {
    it('accepts valid payload and normalizes whitespace-only optional fields to null', () => {
      const parsed = createQuestionInputSchema.safeParse({
        quizSetId: QUIZ_SET_ID,
        content: '  Câu hỏi `SELECT 1` trả về gì?  ',
        hint: '   ',
        explanation: null,
        options: [
          { text: '  1  ', isCorrect: true, explanation: '  Đúng rồi  ' },
          { id: null, text: '2', isCorrect: false, explanation: '   ' },
        ],
      })
      assert.equal(parsed.success, true)
      if (parsed.success) {
        assert.equal(parsed.data.content, 'Câu hỏi `SELECT 1` trả về gì?')
        assert.equal(parsed.data.hint, null)
        assert.equal(parsed.data.explanation, null)
        assert.equal(parsed.data.options[0]?.id, null)
        assert.equal(parsed.data.options[0]?.text, '1')
        assert.equal(parsed.data.options[0]?.explanation, 'Đúng rồi')
        assert.equal(parsed.data.options[1]?.explanation, null)
      }
    })

    it('accepts up to MAX_OPTIONS_PER_QUESTION options with existing option IDs', () => {
      const options = Array.from({ length: MAX_OPTIONS_PER_QUESTION }, (_, i) => ({
        id: `0195c000-0000-7000-8000-00000000020${i}`,
        text: `Phương án ${i + 1}`,
        isCorrect: i === 3,
      }))
      const parsed = updateQuestionInputSchema.safeParse({
        questionId: QUESTION_1,
        content: 'Câu nhiều phương án',
        hint: 'Gợi ý nhỏ',
        explanation: 'Giải thích chung',
        imageUrl: '/api/uploads/0195c000-0000-7000-8000-000000000999.png',
        explanationImageUrl: 'https://example.com/diagram.webp',
        options,
      })
      assert.equal(parsed.success, true)
      if (parsed.success) {
        assert.equal(parsed.data.imageUrl, '/api/uploads/0195c000-0000-7000-8000-000000000999.png')
        assert.equal(parsed.data.explanationImageUrl, 'https://example.com/diagram.webp')
      }

      // Invalid image URLs are rejected
      assert.equal(
        questionPayloadSchema.safeParse({
          content: 'Ảnh không hợp lệ',
          imageUrl: 'javascript:alert(1)',
          options: buildValidOptions(),
        }).success,
        false,
      )
      assert.equal(
        questionPayloadSchema.safeParse({
          content: 'Ảnh path traversal',
          explanationImageUrl: '/api/uploads/../secret.png',
          options: buildValidOptions(),
        }).success,
        false,
      )
      // Blank image URL normalizes to null while omitted stays undefined
      const blankImg = updateQuestionInputSchema.safeParse({
        questionId: QUESTION_1,
        content: 'Xóa ảnh',
        imageUrl: '   ',
        options: buildValidOptions(),
      })
      assert.equal(blankImg.success, true)
      if (blankImg.success) {
        assert.equal(blankImg.data.imageUrl, null)
        assert.equal(blankImg.data.explanationImageUrl, undefined)
      }
    })

    it('rejects empty content, oversized fields, or invalid option counts', () => {
      assert.equal(
        questionPayloadSchema.safeParse({
          content: '   ',
          options: buildValidOptions(),
        }).success,
        false,
      )
      assert.equal(
        questionPayloadSchema.safeParse({
          content: 'x'.repeat(QUESTION_CONTENT_MAX_LENGTH + 1),
          options: buildValidOptions(),
        }).success,
        false,
      )
      assert.equal(
        questionPayloadSchema.safeParse({
          content: 'Câu hợp lệ',
          hint: 'h'.repeat(QUESTION_HINT_MAX_LENGTH + 1),
          options: buildValidOptions(),
        }).success,
        false,
      )
      assert.equal(
        questionPayloadSchema.safeParse({
          content: 'Câu hợp lệ',
          explanation: 'e'.repeat(QUESTION_EXPLANATION_MAX_LENGTH + 1),
          options: buildValidOptions(),
        }).success,
        false,
      )
      // Too few options (< 2)
      assert.equal(
        questionPayloadSchema.safeParse({
          content: 'Thiếu đáp án',
          options: [{ text: 'Chỉ 1 đáp án', isCorrect: true }],
        }).success,
        false,
      )
      // Too many options (> 8)
      assert.equal(
        questionPayloadSchema.safeParse({
          content: 'Quá nhiều đáp án',
          options: Array.from({ length: MAX_OPTIONS_PER_QUESTION + 1 }, (_, i) => ({
            text: `Opt ${i}`,
            isCorrect: i === 0,
          })),
        }).success,
        false,
      )
    })

    it('rejects 0 correct answers or 2+ correct answers', () => {
      const zeroCorrect = createQuestionInputSchema.safeParse({
        quizSetId: QUIZ_SET_ID,
        content: 'Không có đáp án đúng',
        options: [
          { text: 'A', isCorrect: false },
          { text: 'B', isCorrect: false },
        ],
      })
      assert.equal(zeroCorrect.success, false)

      const twoCorrect = updateQuestionInputSchema.safeParse({
        questionId: QUESTION_1,
        content: 'Hai đáp án đúng',
        options: [
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: true },
          { text: 'C', isCorrect: false },
        ],
      })
      assert.equal(twoCorrect.success, false)
    })

    it('rejects duplicate option.id (case-insensitive) and invalid option fields', () => {
      const dupId = updateQuestionInputSchema.safeParse({
        questionId: QUESTION_1,
        content: 'Trùng option ID',
        options: [
          { id: '0195c000-0000-7000-8000-abcdef000001', text: 'A', isCorrect: true },
          { id: '0195C000-0000-7000-8000-ABCDEF000001', text: 'B', isCorrect: false },
        ],
      })
      assert.equal(dupId.success, false)

      const badOptId = updateQuestionInputSchema.safeParse({
        questionId: QUESTION_1,
        content: 'Option ID sai',
        options: [
          { id: 'not-a-uuid', text: 'A', isCorrect: true },
          { text: 'B', isCorrect: false },
        ],
      })
      assert.equal(badOptId.success, false)

      const blankOptText = questionPayloadSchema.safeParse({
        content: 'Option rỗng',
        options: [
          { text: '   ', isCorrect: true },
          { text: 'B', isCorrect: false },
        ],
      })
      assert.equal(blankOptText.success, false)

      const longOptText = questionPayloadSchema.safeParse({
        content: 'Option quá dài',
        options: [
          { text: 't'.repeat(OPTION_TEXT_MAX_LENGTH + 1), isCorrect: true },
          { text: 'B', isCorrect: false },
        ],
      })
      assert.equal(longOptText.success, false)

      const longOptExpl = questionPayloadSchema.safeParse({
        content: 'Giải thích option quá dài',
        options: [
          {
            text: 'A',
            isCorrect: true,
            explanation: 'e'.repeat(OPTION_EXPLANATION_MAX_LENGTH + 1),
          },
          { text: 'B', isCorrect: false },
        ],
      })
      assert.equal(longOptExpl.success, false)
    })
  })

  describe('deleteQuestionInputSchema & reorderQuestionsInputSchema', () => {
    it('validates delete and reorder inputs including duplicate detection', () => {
      assert.equal(deleteQuestionInputSchema.safeParse({ questionId: QUESTION_1 }).success, true)
      assert.equal(deleteQuestionInputSchema.safeParse({ questionId: 'bad' }).success, false)

      assert.equal(
        reorderQuestionsInputSchema.safeParse({
          quizSetId: QUIZ_SET_ID,
          orderedQuestionIds: [QUESTION_2, QUESTION_1],
        }).success,
        true,
      )
      assert.equal(
        reorderQuestionsInputSchema.safeParse({
          quizSetId: QUIZ_SET_ID,
          orderedQuestionIds: [],
        }).success,
        false,
      )
      assert.equal(
        reorderQuestionsInputSchema.safeParse({
          quizSetId: QUIZ_SET_ID,
          orderedQuestionIds: [QUESTION_1.toLowerCase(), QUESTION_1.toUpperCase()],
        }).success,
        false,
      )
    })
  })
})

describe('editor reorder & draft pure helpers', () => {
  it('moveItemToIndex moves elements cleanly without mutating the source array', () => {
    const source = ['A', 'B', 'C', 'D']
    assert.deepEqual(moveItemToIndex(source, 0, 1), ['B', 'A', 'C', 'D'])
    assert.deepEqual(moveItemToIndex(source, 2, 1), ['A', 'C', 'B', 'D'])
    assert.deepEqual(moveItemToIndex(source, 0, 3), ['B', 'C', 'D', 'A'])
    assert.deepEqual(moveItemToIndex(source, 3, 0), ['D', 'A', 'B', 'C'])
    // Clamp boundaries
    assert.deepEqual(moveItemToIndex(source, 0, 99), ['B', 'C', 'D', 'A'])
    assert.deepEqual(moveItemToIndex(source, 3, -10), ['D', 'A', 'B', 'C'])
    // No-op & invalid inputs
    assert.deepEqual(moveItemToIndex(source, 1, 1), ['A', 'B', 'C', 'D'])
    assert.deepEqual(moveItemToIndex(source, -1, 2), ['A', 'B', 'C', 'D'])
    assert.deepEqual(moveItemToIndex(source, 10, 0), ['A', 'B', 'C', 'D'])
    assert.deepEqual(moveItemToIndex(source, 1, Number.NaN), ['A', 'B', 'C', 'D'])
    assert.deepEqual(moveItemToIndex(['ONLY'], 0, 0), ['ONLY'])
    assert.deepEqual(moveItemToIndex([], 0, 0), [])
    // Source untouched
    assert.deepEqual(source, ['A', 'B', 'C', 'D'])
  })

  it('createEmptyQuestionDraft and createEmptyOptionDraft build clean defaults', () => {
    const empty = createEmptyQuestionDraft()
    assert.equal(empty.content, '')
    assert.equal(empty.hint, '')
    assert.equal(empty.explanation, '')
    assert.equal(empty.imageUrl, null)
    assert.equal(empty.explanationImageUrl, null)
    assert.equal(empty.options.length, 4)
    assert.equal(
      empty.options.every((opt) => opt.id === null && opt.isCorrect === false && opt.text === ''),
      true,
    )

    assert.equal(createEmptyQuestionDraft(1).options.length, MIN_OPTIONS_PER_QUESTION)
    assert.equal(createEmptyQuestionDraft(20).options.length, MAX_OPTIONS_PER_QUESTION)

    const extra1 = createEmptyOptionDraft()
    const extra2 = createEmptyOptionDraft()
    assert.notEqual(extra1.clientKey, extra2.clientKey)
    assert.equal(extra1.id, null)
  })

  it('questionToDraft restores canonical option order by position and handles nulls', () => {
    const shuffledQuestion: EditableQuestion = {
      id: QUESTION_1,
      quizSetId: QUIZ_SET_ID,
      type: 'SINGLE_CHOICE',
      content: 'Câu hỏi gốc',
      hint: null,
      explanation: 'Giải thích chung',
      imageUrl: 'https://example.com/q.png',
      explanationImageUrl: null,
      caseSensitive: false,
      position: 0,
      attemptAnswerCount: 2,
      options: [
        { id: OPT_3, text: 'C', isCorrect: false, explanation: null, position: 2 },
        { id: OPT_1, text: 'A', isCorrect: true, explanation: 'Đúng A', position: 0 },
        { id: OPT_2, text: 'B', isCorrect: false, explanation: null, position: 1 },
      ],
    }

    const draft = questionToDraft(shuffledQuestion)
    assert.equal(draft.content, 'Câu hỏi gốc')
    assert.equal(draft.hint, '')
    assert.equal(draft.explanation, 'Giải thích chung')
    assert.equal(draft.imageUrl, 'https://example.com/q.png')
    assert.equal(draft.explanationImageUrl, null)
    assert.deepEqual(
      draft.options.map((o) => ({ key: o.clientKey, id: o.id, text: o.text })),
      [
        { key: OPT_1, id: OPT_1, text: 'A' },
        { key: OPT_2, id: OPT_2, text: 'B' },
        { key: OPT_3, id: OPT_3, text: 'C' },
      ],
    )
  })

  it('isQuestionDraftDirty ignores surrounding whitespace and detects semantic edits', () => {
    const base: QuestionDraft = {
      type: 'SINGLE_CHOICE',
      caseSensitive: false,
      content: 'Câu hỏi 1',
      hint: 'Gợi ý',
      explanation: 'Giải thích',
      imageUrl: '/api/uploads/0195c000-0000-7000-8000-000000000999.png',
      explanationImageUrl: null,
      options: [
        { clientKey: OPT_1, id: OPT_1, text: 'A', isCorrect: true, explanation: 'Vì A' },
        { clientKey: OPT_2, id: OPT_2, text: 'B', isCorrect: false, explanation: '' },
      ],
    }

    // Identical and whitespace-only padding -> not dirty
    assert.equal(isQuestionDraftDirty(base, structuredClone(base)), false)
    assert.equal(
      isQuestionDraftDirty(base, {
        ...base,
        content: '  Câu hỏi 1  ',
        hint: '  Gợi ý ',
        imageUrl: '  /api/uploads/0195c000-0000-7000-8000-000000000999.png  ',
        options: [
          { ...base.options[0]!, text: ' A ', explanation: ' Vì A  ' },
          { ...base.options[1]!, explanation: '   ' },
        ],
      }),
      false,
    )

    // Image change -> dirty
    assert.equal(isQuestionDraftDirty(base, { ...base, imageUrl: null }), true)
    assert.equal(
      isQuestionDraftDirty(base, { ...base, explanationImageUrl: 'https://example.com/e.png' }),
      true,
    )

    // Content change -> dirty
    assert.equal(isQuestionDraftDirty(base, { ...base, content: 'Câu hỏi 2' }), true)
    // Hint cleared -> dirty
    assert.equal(isQuestionDraftDirty(base, { ...base, hint: '' }), true)
    // Correct flag flipped -> dirty
    assert.equal(
      isQuestionDraftDirty(base, {
        ...base,
        options: [
          { ...base.options[0]!, isCorrect: false },
          { ...base.options[1]!, isCorrect: true },
        ],
      }),
      true,
    )
    // Reordered options -> dirty
    assert.equal(
      isQuestionDraftDirty(base, {
        ...base,
        options: [base.options[1]!, base.options[0]!],
      }),
      true,
    )
    // Option count changed -> dirty
    assert.equal(
      isQuestionDraftDirty(base, {
        ...base,
        options: [...base.options, createEmptyOptionDraft('extra')],
      }),
      true,
    )
  })

  it('validateQuestionDraftClient reports field-level errors and aligns with server schema', () => {
    const validDraft: QuestionDraft = {
      type: 'SINGLE_CHOICE',
      caseSensitive: false,
      content: 'Thủ đô Nhật Bản là gì?',
      hint: 'Bắt đầu bằng chữ T',
      explanation: 'Tokyo là thủ đô Nhật Bản.',
      imageUrl: '/api/uploads/0195c000-0000-7000-8000-000000000999.png',
      explanationImageUrl: 'https://example.com/tokyo.webp',
      options: [
        { clientKey: 'k1', id: OPT_1, text: 'Tokyo', isCorrect: true, explanation: 'Chính xác' },
        { clientKey: 'k2', id: null, text: 'Osaka', isCorrect: false, explanation: '' },
      ],
    }

    const validErrors = validateQuestionDraftClient(validDraft)
    assert.equal(hasQuestionDraftErrors(validErrors), false)

    const payload = draftToQuestionPayload(validDraft)
    assert.equal(questionPayloadSchema.safeParse(payload).success, true)

    // Invalid draft: missing content, missing correct answer, blank option text, oversized hint, invalid image URLs
    const invalidDraft: QuestionDraft = {
      type: 'SINGLE_CHOICE',
      caseSensitive: false,
      content: '   ',
      hint: 'h'.repeat(QUESTION_HINT_MAX_LENGTH + 1),
      explanation: 'e'.repeat(QUESTION_EXPLANATION_MAX_LENGTH + 1),
      imageUrl: 'javascript:alert(1)',
      explanationImageUrl: '/api/uploads/../escape.png',
      options: [
        { clientKey: 'k1', id: null, text: '   ', isCorrect: false, explanation: '' },
        {
          clientKey: 'k2',
          id: null,
          text: 't'.repeat(OPTION_TEXT_MAX_LENGTH + 1),
          isCorrect: false,
          explanation: 'x'.repeat(OPTION_EXPLANATION_MAX_LENGTH + 1),
        },
      ],
    }

    const errors = validateQuestionDraftClient(invalidDraft)
    assert.equal(hasQuestionDraftErrors(errors), true)
    assert.ok(errors.content)
    assert.ok(errors.hint)
    assert.ok(errors.explanation)
    assert.ok(errors.imageUrl)
    assert.ok(errors.explanationImageUrl)
    assert.ok(errors.options)
    assert.ok(errors.optionErrors['k1']?.text)
    assert.ok(errors.optionErrors['k2']?.text)
    assert.ok(errors.optionErrors['k2']?.explanation)

    // Too few options
    const oneOptionErrors = validateQuestionDraftClient({
      ...validDraft,
      options: [validDraft.options[0]!],
    })
    assert.ok(oneOptionErrors.options)
  })

  it('supports creating, converting, validating, and detecting dirty changes across all 4 question types', () => {
    // 1. MULTIPLE_CHOICE requires >= 2 correct options
    const mcDraft = createEmptyQuestionDraft(4, 'MULTIPLE_CHOICE')
    mcDraft.content = 'Chọn 2 giao thức tầng Transport'
    mcDraft.options[0]!.text = 'TCP'
    mcDraft.options[0]!.isCorrect = true
    mcDraft.options[1]!.text = 'UDP'
    mcDraft.options[1]!.isCorrect = false
    mcDraft.options[2]!.text = 'HTTP'
    mcDraft.options[3]!.text = 'IP'

    assert.ok(validateQuestionDraftClient(mcDraft).options)
    mcDraft.options[1]!.isCorrect = true
    assert.equal(hasQuestionDraftErrors(validateQuestionDraftClient(mcDraft)), false)
    assert.equal(questionPayloadSchema.safeParse(draftToQuestionPayload(mcDraft)).success, true)

    // 2. Convert MULTIPLE_CHOICE -> SINGLE_CHOICE keeps only first correct option
    const convertedSingle = convertQuestionDraftType(mcDraft, 'SINGLE_CHOICE')
    assert.equal(convertedSingle.type, 'SINGLE_CHOICE')
    assert.equal(convertedSingle.options.filter((o) => o.isCorrect).length, 1)
    assert.equal(convertedSingle.options[0]?.isCorrect, true)

    // 3. Convert MULTIPLE_CHOICE -> FILL_BLANK seeds accepted answers from correct options
    const convertedFill = convertQuestionDraftType(mcDraft, 'FILL_BLANK')
    assert.equal(convertedFill.type, 'FILL_BLANK')
    assert.deepEqual(
      convertedFill.options.map((o) => o.text),
      ['TCP', 'UDP'],
    )
    assert.equal(
      isQuestionDraftDirty(convertedFill, { ...convertedFill, caseSensitive: true }),
      true,
    )

    // Duplicate normalized FILL_BLANK answer fails validation when caseSensitive=false, passes when true
    const dupFill: QuestionDraft = {
      ...convertedFill,
      caseSensitive: false,
      options: [
        { clientKey: 'a1', id: null, text: 'TCP', isCorrect: true, explanation: '' },
        { clientKey: 'a2', id: null, text: ' tcp ', isCorrect: true, explanation: '' },
      ],
    }
    assert.equal(hasQuestionDraftErrors(validateQuestionDraftClient(dupFill)), true)
    assert.equal(questionPayloadSchema.safeParse(draftToQuestionPayload(dupFill)).success, false)

    const caseDistinctFill: QuestionDraft = { ...dupFill, caseSensitive: true }
    assert.equal(hasQuestionDraftErrors(validateQuestionDraftClient(caseDistinctFill)), false)
    assert.equal(
      questionPayloadSchema.safeParse(draftToQuestionPayload(caseDistinctFill)).success,
      true,
    )

    // 4. TRUE_FALSE draft always creates 2 default options Đúng / Sai and requires exactly 1 correct
    const tfDraft = createEmptyQuestionDraft(4, 'TRUE_FALSE')
    tfDraft.content = 'PostgreSQL hỗ trợ JSONB.'
    assert.deepEqual(
      tfDraft.options.map((o) => o.text),
      ['Đúng', 'Sai'],
    )
    assert.ok(validateQuestionDraftClient(tfDraft).options)
    tfDraft.options[0]!.isCorrect = true
    assert.equal(hasQuestionDraftErrors(validateQuestionDraftClient(tfDraft)), false)
    assert.equal(questionPayloadSchema.safeParse(draftToQuestionPayload(tfDraft)).success, true)
  })
})
