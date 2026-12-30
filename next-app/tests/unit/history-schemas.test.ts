import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  MAX_ANSWERS_PER_ATTEMPT,
  SOURCE_TITLE_MAX_LENGTH,
  saveQuizAttemptInputSchema,
  type SaveQuizAttemptInput,
} from '../../features/history/schemas'
import { computeAttemptCounts } from '../../features/history/service'

const ATTEMPT_ID = '0195a000-0000-7000-8000-000000000100'
const QUIZ_SET_ID = '0195a000-0000-7000-8000-000000000200'
const Q1 = '0195a000-0000-7000-8000-000000000301'
const Q2 = '0195a000-0000-7000-8000-000000000302'
const OPT_1 = '0195a000-0000-7000-8000-000000000401'
const OPT_2 = '0195a000-0000-7000-8000-000000000402'

function buildValidInput(overrides?: Partial<SaveQuizAttemptInput>): SaveQuizAttemptInput {
  return {
    attemptId: ATTEMPT_ID,
    quizSetId: QUIZ_SET_ID,
    sourceType: 'QUIZ_SET',
    sourceTitle: '  Đề luyện tập Kanji N3  ',
    completedAtIso: '2026-12-30T02:30:00.000Z',
    answers: [
      {
        questionId: Q1,
        selectedOptionIds: [OPT_1],
        isCorrect: true,
        usedHint: false,
        answeredAtIso: '2026-12-30T02:25:00.000Z',
      },
      {
        questionId: Q2,
        selectedOptionIds: [OPT_2],
        submittedText: null,
        isCorrect: false,
        usedHint: true,
        answeredAtIso: '2026-12-30T02:26:00.000Z',
      },
    ],
    ...overrides,
  }
}

describe('history schemas & count computation', () => {
  it('accepts valid payload and trims sourceTitle', () => {
    const parsed = saveQuizAttemptInputSchema.safeParse(buildValidInput())
    assert.equal(parsed.success, true)
    if (parsed.success) {
      assert.equal(parsed.data.sourceTitle, 'Đề luyện tập Kanji N3')
      assert.equal(parsed.data.answers.length, 2)
    }
  })

  it('accepts nullable quizSetId and omitted completedAtIso', () => {
    const parsed = saveQuizAttemptInputSchema.safeParse(
      buildValidInput({
        quizSetId: null,
        sourceType: 'MISTAKE_REVIEW',
        completedAtIso: undefined,
      }),
    )
    assert.equal(parsed.success, true)
  })

  it('rejects empty answers list', () => {
    const parsed = saveQuizAttemptInputSchema.safeParse(buildValidInput({ answers: [] }))
    assert.equal(parsed.success, false)
  })

  it('rejects more than MAX_ANSWERS_PER_ATTEMPT answers', () => {
    const tooMany = Array.from({ length: MAX_ANSWERS_PER_ATTEMPT + 1 }, (_, i) => ({
      questionId: `0195a000-0000-7000-8000-${String(i).padStart(12, '0')}`,
      selectedOptionIds: [OPT_1],
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-12-30T02:25:00.000Z',
    }))
    const parsed = saveQuizAttemptInputSchema.safeParse(buildValidInput({ answers: tooMany }))
    assert.equal(parsed.success, false)
  })

  it('rejects duplicate questionId case-insensitively within one attempt', () => {
    const parsed = saveQuizAttemptInputSchema.safeParse(
      buildValidInput({
        answers: [
          {
            questionId: '0195a000-0000-7000-8000-abcdef000001',
            selectedOptionIds: [OPT_1],
            isCorrect: true,
            usedHint: false,
            answeredAtIso: '2026-12-30T02:25:00.000Z',
          },
          {
            questionId: '0195A000-0000-7000-8000-ABCDEF000001',
            selectedOptionIds: [OPT_2],
            isCorrect: false,
            usedHint: false,
            answeredAtIso: '2026-12-30T02:26:00.000Z',
          },
        ],
      }),
    )
    assert.equal(parsed.success, false)
  })

  it('rejects empty selectedOptionIds when submittedText is also missing or blank', () => {
    const parsed = saveQuizAttemptInputSchema.safeParse(
      buildValidInput({
        answers: [
          {
            questionId: Q1,
            selectedOptionIds: [],
            isCorrect: false,
            usedHint: false,
            answeredAtIso: '2026-12-30T02:25:00.000Z',
          },
        ],
      }),
    )
    assert.equal(parsed.success, false)

    const blankText = saveQuizAttemptInputSchema.safeParse(
      buildValidInput({
        answers: [
          {
            questionId: Q1,
            selectedOptionIds: [],
            submittedText: '   ',
            isCorrect: false,
            usedHint: false,
            answeredAtIso: '2026-12-30T02:25:00.000Z',
          },
        ],
      }),
    )
    assert.equal(blankText.success, false)
  })

  it('accepts FILL_BLANK wrong answer with empty selectedOptionIds + non-empty submittedText and MULTIPLE_CHOICE with multiple optionIds', () => {
    const parsed = saveQuizAttemptInputSchema.safeParse(
      buildValidInput({
        answers: [
          {
            questionId: Q1,
            selectedOptionIds: [],
            submittedText: 'EXPLAIN',
            isCorrect: false,
            usedHint: false,
            answeredAtIso: '2026-12-30T02:25:00.000Z',
          },
          {
            questionId: Q2,
            selectedOptionIds: [OPT_1, OPT_2],
            submittedText: null,
            isCorrect: true,
            usedHint: false,
            answeredAtIso: '2026-12-30T02:26:00.000Z',
          },
        ],
      }),
    )
    assert.equal(parsed.success, true)
  })

  it('rejects invalid UUID values', () => {
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(buildValidInput({ attemptId: 'not-a-uuid' })).success,
      false,
    )
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(buildValidInput({ quizSetId: 'bad-id' })).success,
      false,
    )
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(
        buildValidInput({
          answers: [
            {
              questionId: 'invalid',
              selectedOptionIds: [OPT_1],
              isCorrect: true,
              usedHint: false,
              answeredAtIso: '2026-12-30T02:25:00.000Z',
            },
          ],
        }),
      ).success,
      false,
    )
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(
        buildValidInput({
          answers: [
            {
              questionId: Q1,
              selectedOptionIds: ['invalid-opt'],
              isCorrect: true,
              usedHint: false,
              answeredAtIso: '2026-12-30T02:25:00.000Z',
            },
          ],
        }),
      ).success,
      false,
    )
  })

  it('rejects invalid ISO datetime strings', () => {
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(buildValidInput({ completedAtIso: 'not-a-date' }))
        .success,
      false,
    )
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(
        buildValidInput({
          answers: [
            {
              questionId: Q1,
              selectedOptionIds: [OPT_1],
              isCorrect: true,
              usedHint: false,
              answeredAtIso: 'invalid-iso',
            },
          ],
        }),
      ).success,
      false,
    )
  })

  it('rejects blank, whitespace-only, or overly long sourceTitle', () => {
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(buildValidInput({ sourceTitle: '' })).success,
      false,
    )
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(buildValidInput({ sourceTitle: '    ' })).success,
      false,
    )
    assert.equal(
      saveQuizAttemptInputSchema.safeParse(
        buildValidInput({ sourceTitle: 'a'.repeat(SOURCE_TITLE_MAX_LENGTH + 1) }),
      ).success,
      false,
    )
  })

  it('computes attempt counts accurately including wrong answers with hint', () => {
    const counts = computeAttemptCounts([
      { isCorrect: true, usedHint: false },
      { isCorrect: true, usedHint: true },
      { isCorrect: false, usedHint: false },
      { isCorrect: false, usedHint: true },
    ])

    assert.deepEqual(counts, {
      totalQuestions: 4,
      correctWithoutHintCount: 1,
      correctWithHintCount: 1,
      wrongCount: 2,
    })
  })
})
