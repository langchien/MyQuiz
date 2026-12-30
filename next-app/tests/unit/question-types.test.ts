import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  SUPPORTED_QUESTION_TYPES,
  evaluateFillBlankAnswer,
  evaluateMultipleChoiceAnswer,
  getQuestionTypeLabel,
  getQuestionTypeShortLabel,
  isSupportedQuestionType,
  isValidPracticeQuestion,
  normalizeFillBlankAnswer,
} from '../../lib/question-types'

describe('question-types metadata & helpers', () => {
  it('supports all 4 question types and returns Vietnamese labels', () => {
    assert.deepEqual(SUPPORTED_QUESTION_TYPES, [
      'SINGLE_CHOICE',
      'MULTIPLE_CHOICE',
      'FILL_BLANK',
      'TRUE_FALSE',
    ])
    for (const type of SUPPORTED_QUESTION_TYPES) {
      assert.equal(isSupportedQuestionType(type), true)
      assert.ok(getQuestionTypeLabel(type).length > 0)
      assert.ok(getQuestionTypeShortLabel(type).length > 0)
    }
    assert.equal(isSupportedQuestionType('ESSAY'), false)
    assert.equal(getQuestionTypeLabel('UNKNOWN'), 'UNKNOWN')
    assert.equal(getQuestionTypeShortLabel('UNKNOWN'), 'UNKNOWN')
  })
})

describe('normalizeFillBlankAnswer & evaluateFillBlankAnswer', () => {
  it('trims, collapses ASCII and Japanese full-width spaces, and ignores case by default', () => {
    assert.equal(normalizeFillBlankAnswer('  EXPLAIN\u3000  ANALYZE  ', false), 'explain analyze')
    assert.equal(normalizeFillBlankAnswer('  EXPLAIN\u3000  ANALYZE  ', true), 'EXPLAIN ANALYZE')
  })

  it('normalizes Vietnamese NFD vs NFC diacritics consistently', () => {
    const nfc = 'Đáp án chuẩn'.normalize('NFC')
    const nfd = 'Đáp án chuẩn'.normalize('NFD')
    assert.notEqual(nfc, nfd)
    assert.equal(normalizeFillBlankAnswer(nfc, false), normalizeFillBlankAnswer(nfd, false))
    assert.equal(normalizeFillBlankAnswer(nfc, true), normalizeFillBlankAnswer(nfd, true))
  })

  it('keeps Japanese Hiragana vs Katakana and code punctuation distinct', () => {
    assert.notEqual(
      normalizeFillBlankAnswer('としょかん', false),
      normalizeFillBlankAnswer('トショカン', false),
    )
    assert.notEqual(
      normalizeFillBlankAnswer('EXPLAIN (ANALYZE)', false),
      normalizeFillBlankAnswer('EXPLAIN ANALYZE', false),
    )
  })

  it('matches against multiple accepted answers and returns matchedOptionId', () => {
    const accepted = [
      { id: 'a1', text: 'EXPLAIN ANALYZE', isCorrect: true },
      { id: 'a2', text: 'EXPLAIN (ANALYZE)', isCorrect: true },
    ]

    const match1 = evaluateFillBlankAnswer('  explain   analyze ', accepted, false)
    assert.deepEqual(match1, { isCorrect: true, matchedOptionId: 'a1' })

    const match2 = evaluateFillBlankAnswer('explain (analyze)', accepted, false)
    assert.deepEqual(match2, { isCorrect: true, matchedOptionId: 'a2' })

    const caseMismatch = evaluateFillBlankAnswer('explain analyze', accepted, true)
    assert.deepEqual(caseMismatch, { isCorrect: false, matchedOptionId: null })

    const caseExact = evaluateFillBlankAnswer('  EXPLAIN\u3000ANALYZE ', accepted, true)
    assert.deepEqual(caseExact, { isCorrect: true, matchedOptionId: 'a1' })

    const blankInput = evaluateFillBlankAnswer('   \u3000  ', accepted, false)
    assert.deepEqual(blankInput, { isCorrect: false, matchedOptionId: null })
  })
})

describe('evaluateMultipleChoiceAnswer (all-or-nothing)', () => {
  const options = [
    { id: 'o1', isCorrect: true },
    { id: 'o2', isCorrect: true },
    { id: 'o3', isCorrect: false },
    { id: 'o4', isCorrect: false },
  ]

  it('returns true only when selected set exactly matches all correct options regardless of order', () => {
    assert.equal(evaluateMultipleChoiceAnswer(['o2', 'o1'], options), true)
    assert.equal(evaluateMultipleChoiceAnswer(['o1', 'o2', 'o1'], options), true)
  })

  it('returns false when missing a correct option, selecting a wrong option, or empty', () => {
    assert.equal(evaluateMultipleChoiceAnswer([], options), false)
    assert.equal(evaluateMultipleChoiceAnswer(['o1'], options), false)
    assert.equal(evaluateMultipleChoiceAnswer(['o1', 'o2', 'o3'], options), false)
    assert.equal(evaluateMultipleChoiceAnswer(['o1', 'o3'], options), false)
    assert.equal(evaluateMultipleChoiceAnswer(['o3', 'o4'], options), false)
  })
})

describe('isValidPracticeQuestion', () => {
  it('validates all 4 question types according to domain rules', () => {
    // SINGLE_CHOICE
    assert.equal(
      isValidPracticeQuestion({
        type: 'SINGLE_CHOICE',
        options: [{ isCorrect: true }, { isCorrect: false }],
      }),
      true,
    )
    assert.equal(
      isValidPracticeQuestion({
        type: 'SINGLE_CHOICE',
        options: [{ isCorrect: true }, { isCorrect: true }],
      }),
      false,
    )

    // MULTIPLE_CHOICE
    assert.equal(
      isValidPracticeQuestion({
        type: 'MULTIPLE_CHOICE',
        options: [{ isCorrect: true }, { isCorrect: true }, { isCorrect: false }],
      }),
      true,
    )
    assert.equal(
      isValidPracticeQuestion({
        type: 'MULTIPLE_CHOICE',
        options: [{ isCorrect: true }, { isCorrect: false }, { isCorrect: false }],
      }),
      false,
    )

    // TRUE_FALSE
    assert.equal(
      isValidPracticeQuestion({
        type: 'TRUE_FALSE',
        options: [{ isCorrect: true }, { isCorrect: false }],
      }),
      true,
    )
    assert.equal(
      isValidPracticeQuestion({
        type: 'TRUE_FALSE',
        options: [{ isCorrect: true }, { isCorrect: false }, { isCorrect: false }],
      }),
      false,
    )

    // FILL_BLANK
    assert.equal(
      isValidPracticeQuestion({
        type: 'FILL_BLANK',
        options: [{ text: 'しゅっぱつ', isCorrect: true }],
      }),
      true,
    )
    assert.equal(
      isValidPracticeQuestion({
        type: 'FILL_BLANK',
        options: [{ text: '   ', isCorrect: true }],
      }),
      false,
    )
    assert.equal(
      isValidPracticeQuestion({
        type: 'FILL_BLANK',
        options: [],
      }),
      false,
    )
  })
})
