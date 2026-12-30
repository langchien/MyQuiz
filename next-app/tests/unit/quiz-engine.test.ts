import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  OPTION_LETTERS,
  buildPracticeQuestions,
  buildSummaryReviewItems,
  computeSessionSummary,
  createInitialQuizSessionState,
  createPrestartedQuizSessionState,
  filterSummaryReviewItems,
  fisherYatesShuffle,
  getHighestReachableIndex,
  getQuestionOutcome,
  getRetryQuestions,
  hasQuestionHint,
  isValidSingleChoiceQuestion,
  mergePatchedQuestion,
  quizSessionReducer,
  resolveQuestionFeedback,
} from '../../features/quiz/engine'
import type { AnswerRecord, PracticeOption, PracticeQuestion } from '../../features/quiz/schemas'

function createSeqRng(values: number[]): () => number {
  let idx = 0
  return () => {
    const val = values[idx % values.length] ?? 0
    idx += 1
    return val
  }
}

function makeOption(overrides: Partial<PracticeOption> & { id: string }): PracticeOption {
  return {
    text: `Option ${overrides.id}`,
    isCorrect: false,
    explanation: null,
    position: 0,
    ...overrides,
  }
}

function makeQuestion(overrides: Partial<PracticeQuestion> & { id: string }): PracticeQuestion {
  return {
    type: 'SINGLE_CHOICE',
    content: `Question ${overrides.id}`,
    hint: null,
    explanation: null,
    imageUrl: null,
    explanationImageUrl: null,
    caseSensitive: false,
    position: 0,
    options: [
      makeOption({ id: `${overrides.id}-a`, text: 'A', isCorrect: true, position: 0 }),
      makeOption({ id: `${overrides.id}-b`, text: 'B', isCorrect: false, position: 1 }),
      makeOption({ id: `${overrides.id}-c`, text: 'C', isCorrect: false, position: 2 }),
      makeOption({ id: `${overrides.id}-d`, text: 'D', isCorrect: false, position: 3 }),
    ],
    ...overrides,
  }
}

function getCorrectOptionId(question: PracticeQuestion): string {
  const correct = question.options.find((opt) => opt.isCorrect)
  assert.ok(correct)
  return correct.id
}

function getWrongOptionId(question: PracticeQuestion): string {
  const wrong = question.options.find((opt) => !opt.isCorrect)
  assert.ok(wrong)
  return wrong.id
}

describe('quiz-engine helpers', () => {
  it('exposes OPTION_LETTERS A through H', () => {
    assert.deepEqual(OPTION_LETTERS, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'])
  })

  it('fisherYatesShuffle shuffles deterministically without mutating original array', () => {
    const source = [1, 2, 3, 4, 5]
    const shuffled = fisherYatesShuffle(source, createSeqRng([0.1, 0.7, 0.3, 0.9]))

    assert.deepEqual(source, [1, 2, 3, 4, 5])
    assert.equal(shuffled.length, source.length)
    assert.deepEqual([...shuffled].sort(), [...source].sort())
    assert.notDeepEqual(shuffled, source)
    assert.deepEqual(fisherYatesShuffle([]), [])
    assert.deepEqual(fisherYatesShuffle(['only']), ['only'])
  })

  it('buildPracticeQuestions always shuffles options and optionally shuffles question order', () => {
    const q1 = makeQuestion({ id: 'q1', position: 0 })
    const q2 = makeQuestion({ id: 'q2', position: 1 })
    const q3 = makeQuestion({ id: 'q3', position: 2 })
    const source = [q1, q2, q3]

    const keepOrder = buildPracticeQuestions(source, {
      shuffleQuestions: false,
      rng: createSeqRng([0.0]),
    })
    assert.deepEqual(
      keepOrder.map((q) => q.id),
      ['q1', 'q2', 'q3'],
    )
    // With rng returning 0, Fisher-Yates rotates [0,1,2,3] -> [1,2,3,0]
    assert.notDeepEqual(
      keepOrder[0]!.options.map((o) => o.id),
      q1.options.map((o) => o.id),
    )
    assert.deepEqual(
      q1.options.map((o) => o.id),
      ['q1-a', 'q1-b', 'q1-c', 'q1-d'],
    )
    assert.equal(keepOrder[0]!.options.find((o) => o.id === 'q1-a')?.isCorrect, true)

    const shuffledOrder = buildPracticeQuestions(source, {
      shuffleQuestions: true,
      rng: createSeqRng([0.0]),
    })
    assert.notDeepEqual(
      shuffledOrder.map((q) => q.id),
      ['q1', 'q2', 'q3'],
    )
    assert.deepEqual(shuffledOrder.map((q) => q.id).sort(), ['q1', 'q2', 'q3'])
    assert.deepEqual(
      source.map((q) => q.id),
      ['q1', 'q2', 'q3'],
    )
  })

  it('hasQuestionHint detects non-empty trimmed hints', () => {
    assert.equal(hasQuestionHint({ hint: null }), false)
    assert.equal(hasQuestionHint({ hint: '' }), false)
    assert.equal(hasQuestionHint({ hint: '   \n\t ' }), false)
    assert.equal(hasQuestionHint({ hint: '  Gợi ý nhỏ  ' }), true)
  })

  it('getQuestionOutcome maps answer records accurately', () => {
    const base: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['a'],
      submittedText: null,
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }
    assert.equal(getQuestionOutcome(undefined), 'unanswered')
    assert.equal(getQuestionOutcome(base), 'correct')
    assert.equal(getQuestionOutcome({ ...base, usedHint: true }), 'correct_with_hint')
    assert.equal(getQuestionOutcome({ ...base, isCorrect: false, usedHint: false }), 'wrong')
    assert.equal(getQuestionOutcome({ ...base, isCorrect: false, usedHint: true }), 'wrong')
  })

  it('getHighestReachableIndex returns first unanswered index or last index when complete', () => {
    const questions = [
      makeQuestion({ id: 'q1' }),
      makeQuestion({ id: 'q2' }),
      makeQuestion({ id: 'q3' }),
    ]
    assert.equal(getHighestReachableIndex([], {}), 0)
    assert.equal(getHighestReachableIndex(questions, {}), 0)

    const a1: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['q1-a'],
      submittedText: null,
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }
    assert.equal(getHighestReachableIndex(questions, { q1: a1 }), 1)

    const a2: AnswerRecord = { ...a1, questionId: 'q2', selectedOptionIds: ['q2-a'] }
    const a3: AnswerRecord = { ...a1, questionId: 'q3', selectedOptionIds: ['q3-a'] }
    assert.equal(getHighestReachableIndex(questions, { q1: a1, q2: a2, q3: a3 }), 2)
  })

  it('computeSessionSummary handles empty list and enforces exact accuracy counts', () => {
    assert.deepEqual(computeSessionSummary([], {}), {
      totalQuestions: 0,
      answeredCount: 0,
      correctWithoutHintCount: 0,
      correctWithHintCount: 0,
      wrongCount: 0,
      accuracyPercent: 0,
      independentAccuracyPercent: 0,
    })

    const questions = [
      makeQuestion({ id: 'q1' }),
      makeQuestion({ id: 'q2' }),
      makeQuestion({ id: 'q3' }),
    ]
    const answers: Record<string, AnswerRecord> = {
      q1: {
        questionId: 'q1',
        selectedOptionIds: ['q1-a'],
        submittedText: null,
        isCorrect: true,
        usedHint: false,
        answeredAtIso: '2026-01-01T00:00:00.000Z',
      },
      q2: {
        questionId: 'q2',
        selectedOptionIds: ['q2-a'],
        submittedText: null,
        isCorrect: true,
        usedHint: true,
        answeredAtIso: '2026-01-01T00:00:00.000Z',
      },
      q3: {
        questionId: 'q3',
        selectedOptionIds: ['q3-b'],
        submittedText: null,
        isCorrect: false,
        usedHint: false,
        answeredAtIso: '2026-01-01T00:00:00.000Z',
      },
      // Extra orphan key should not break invariant
      orphan: {
        questionId: 'orphan',
        selectedOptionIds: ['x'],
        submittedText: null,
        isCorrect: true,
        usedHint: false,
        answeredAtIso: '2026-01-01T00:00:00.000Z',
      },
    }

    const summary = computeSessionSummary(questions, answers)
    assert.deepEqual(summary, {
      totalQuestions: 3,
      answeredCount: 3,
      correctWithoutHintCount: 1,
      correctWithHintCount: 1,
      wrongCount: 1,
      accuracyPercent: 67,
      independentAccuracyPercent: 33,
    })
    assert.equal(
      summary.correctWithoutHintCount + summary.correctWithHintCount + summary.wrongCount,
      summary.answeredCount,
    )
  })
})

describe('quizSessionReducer', () => {
  const sourceQuestions = [
    makeQuestion({ id: 'q1', hint: 'Gợi ý câu 1', position: 0 }),
    makeQuestion({ id: 'q2', hint: '   ', position: 1 }),
    makeQuestion({ id: 'q3', hint: 'Gợi ý câu 3', position: 2 }),
  ]

  it('starts safely with empty questions without crashing', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: false })
    const next = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions: [],
      shuffleQuestions: true,
      mode: 'wrong_only',
      attemptId: '00000000-0000-4000-8000-000000000001',
    })

    assert.equal(next.phase, 'setup')
    assert.equal(next.mode, 'full')
    assert.equal(next.attemptId, null)
    assert.deepEqual(next.activeSourceQuestions, [])
    assert.equal(next.questions.length, 0)
    assert.equal(next.config.shuffleQuestions, true)
    assert.equal(next.sessionSeq, 0)
  })

  it('enforces answer lock, hint tracking invariants, and ignores invalid options', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: false })
    let state = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions,
      shuffleQuestions: false,
      rng: () => 0.5,
    })
    assert.equal(state.phase, 'in_progress')
    assert.equal(state.sessionSeq, 1)

    // Invalid optionId is ignored
    const afterInvalidOpt = quizSessionReducer(state, {
      type: 'SELECT_OPTION',
      optionId: 'non-existent',
    })
    assert.equal(afterInvalidOpt, state)

    // Cannot go next before answering
    assert.equal(quizSessionReducer(state, { type: 'GO_NEXT' }), state)

    // Open hint then close hint BEFORE answering: usedHint must stay true
    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    assert.equal(state.activeHintOpen, true)
    assert.deepEqual(state.revealedHintIds, ['q1'])

    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    assert.equal(state.activeHintOpen, false)
    assert.deepEqual(state.revealedHintIds, ['q1'])

    const q1 = state.questions[0]!
    const q1CorrectId = getCorrectOptionId(q1)
    const q1WrongId = getWrongOptionId(q1)

    state = quizSessionReducer(state, {
      type: 'SELECT_OPTION',
      optionId: q1CorrectId,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    })
    assert.equal(state.answersByQuestionId['q1']?.isCorrect, true)
    assert.equal(state.answersByQuestionId['q1']?.usedHint, true)

    // Selecting again is locked (no-op)
    const lockedState = quizSessionReducer(state, {
      type: 'SELECT_OPTION',
      optionId: q1WrongId,
    })
    assert.equal(lockedState, state)
    assert.deepEqual(lockedState.answersByQuestionId['q1']?.selectedOptionIds, [q1CorrectId])

    // Move to q2 (which has whitespace-only hint -> TOGGLE_HINT is no-op)
    state = quizSessionReducer(state, { type: 'GO_NEXT' })
    assert.equal(state.currentIndex, 1)
    assert.equal(state.activeHintOpen, false)
    assert.equal(quizSessionReducer(state, { type: 'TOGGLE_HINT' }), state)

    // Answer q2 without hint, then toggle hint (still no-op)
    const q2 = state.questions[1]!
    state = quizSessionReducer(state, {
      type: 'SELECT_OPTION',
      optionId: getCorrectOptionId(q2),
      answeredAtIso: '2026-01-01T00:00:01.000Z',
    })
    assert.equal(state.answersByQuestionId['q2']?.usedHint, false)

    // Move to q3, answer WITHOUT opening hint first
    state = quizSessionReducer(state, { type: 'GO_NEXT' })
    assert.equal(state.currentIndex, 2)
    const q3 = state.questions[2]!
    state = quizSessionReducer(state, {
      type: 'SELECT_OPTION',
      optionId: getCorrectOptionId(q3),
      answeredAtIso: '2026-01-01T00:00:02.000Z',
    })
    assert.equal(state.answersByQuestionId['q3']?.usedHint, false)

    // Opening/closing hint AFTER answering must NOT mutate revealedHintIds or usedHint
    const snapshotAnswers = state.answersByQuestionId
    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    assert.equal(state.activeHintOpen, true)
    assert.equal(state.revealedHintIds.includes('q3'), false)
    assert.equal(state.answersByQuestionId, snapshotAnswers)
    assert.equal(state.answersByQuestionId['q3']?.usedHint, false)

    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    assert.equal(state.activeHintOpen, false)
    assert.equal(state.answersByQuestionId['q3']?.usedHint, false)

    // Complete session from last question
    state = quizSessionReducer(state, { type: 'GO_NEXT' })
    assert.equal(state.phase, 'completed')
    assert.equal(state.activeHintOpen, false)
  })

  it('blocks skipping ahead while allowing review of answered questions and jump to active', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: false })
    let state = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions,
      shuffleQuestions: false,
      rng: () => 0.5,
    })

    // Cannot go prev at index 0
    assert.equal(quizSessionReducer(state, { type: 'GO_PREV' }), state)
    // Cannot jump to index 1, 2, negative, or float
    assert.equal(quizSessionReducer(state, { type: 'JUMP_TO_QUESTION', index: 1 }), state)
    assert.equal(quizSessionReducer(state, { type: 'JUMP_TO_QUESTION', index: 2 }), state)
    assert.equal(quizSessionReducer(state, { type: 'JUMP_TO_QUESTION', index: -1 }), state)
    assert.equal(quizSessionReducer(state, { type: 'JUMP_TO_QUESTION', index: 0.5 }), state)

    // Answer q1 and go to q2 (highest reachable is 1)
    state = quizSessionReducer(state, {
      type: 'SELECT_OPTION',
      optionId: getCorrectOptionId(state.questions[0]!),
    })
    state = quizSessionReducer(state, { type: 'GO_NEXT' })
    assert.equal(state.currentIndex, 1)

    // Cannot jump to q3 yet
    assert.equal(quizSessionReducer(state, { type: 'JUMP_TO_QUESTION', index: 2 }), state)

    // Review q1 via GO_PREV and jump back via JUMP_TO_ACTIVE_QUESTION
    state = quizSessionReducer(state, { type: 'GO_PREV' })
    assert.equal(state.currentIndex, 0)
    // Hint opens when reviewing q1 -> closes when jumping back
    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    assert.equal(state.activeHintOpen, true)

    state = quizSessionReducer(state, { type: 'JUMP_TO_ACTIVE_QUESTION' })
    assert.equal(state.currentIndex, 1)
    assert.equal(state.activeHintOpen, false)

    // Jump directly to answered q1
    state = quizSessionReducer(state, { type: 'JUMP_TO_QUESTION', index: 0 })
    assert.equal(state.currentIndex, 0)
  })

  it('supports RESTART_SESSION and RETURN_TO_SETUP', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: true })
    assert.equal(initial.attemptId, null)
    assert.equal(initial.mode, 'full')
    assert.deepEqual(initial.activeSourceQuestions, [])

    let state = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions,
      shuffleQuestions: true,
      rng: () => 0.1,
    })
    assert.equal(state.mode, 'full')
    assert.ok(state.attemptId)
    assert.deepEqual(
      state.activeSourceQuestions.map((q) => q.id),
      ['q1', 'q2', 'q3'],
    )
    const firstAttemptId = state.attemptId

    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    state = quizSessionReducer(state, {
      type: 'SELECT_OPTION',
      optionId: getCorrectOptionId(state.questions[0]!),
    })

    const subsetRestarted = quizSessionReducer(state, {
      type: 'RESTART_SESSION',
      sourceQuestions: [sourceQuestions[0]!, sourceQuestions[2]!],
      mode: 'wrong_only',
      attemptId: '00000000-0000-4000-8000-000000000099',
      rng: () => 0.9,
    })
    assert.equal(subsetRestarted.phase, 'in_progress')
    assert.equal(subsetRestarted.sessionSeq, 2)
    assert.equal(subsetRestarted.mode, 'wrong_only')
    assert.equal(subsetRestarted.attemptId, '00000000-0000-4000-8000-000000000099')
    assert.notEqual(subsetRestarted.attemptId, firstAttemptId)
    assert.deepEqual(
      subsetRestarted.activeSourceQuestions.map((q) => q.id),
      ['q1', 'q3'],
    )

    const restarted = quizSessionReducer(subsetRestarted, {
      type: 'RESTART_SESSION',
      sourceQuestions: subsetRestarted.activeSourceQuestions,
      rng: () => 0.4,
    })
    assert.equal(restarted.phase, 'in_progress')
    assert.equal(restarted.sessionSeq, 3)
    assert.equal(restarted.mode, 'wrong_only')
    assert.ok(restarted.attemptId)
    assert.notEqual(restarted.attemptId, subsetRestarted.attemptId)
    assert.equal(restarted.config.shuffleQuestions, true)
    assert.equal(restarted.currentIndex, 0)
    assert.deepEqual(restarted.answersByQuestionId, {})
    assert.deepEqual(restarted.revealedHintIds, [])
    assert.equal(restarted.activeHintOpen, false)

    const returned = quizSessionReducer(restarted, { type: 'RETURN_TO_SETUP' })
    assert.equal(returned.phase, 'setup')
    assert.equal(returned.mode, 'full')
    assert.equal(returned.attemptId, null)
    assert.deepEqual(returned.activeSourceQuestions, [])
    assert.equal(returned.config.shuffleQuestions, true)
    assert.deepEqual(returned.questions, [])
    assert.deepEqual(returned.answersByQuestionId, {})

    const returnedWithOverride = quizSessionReducer(restarted, {
      type: 'RETURN_TO_SETUP',
      shuffleQuestions: false,
    })
    assert.equal(returnedWithOverride.config.shuffleQuestions, false)
  })
})

describe('summary review and retry helpers', () => {
  const q1 = makeQuestion({ id: 'q1', position: 0 })
  const q2 = makeQuestion({ id: 'q2', position: 1 })
  const q3 = makeQuestion({ id: 'q3', position: 2 })
  const q4 = makeQuestion({ id: 'q4', position: 3 })
  const originalOrder = [q1, q2, q3, q4]
  const shuffledSession = [q4, q2, q3, q1]

  const answers: Record<string, AnswerRecord> = {
    q1: {
      questionId: 'q1',
      selectedOptionIds: ['q1-a'],
      submittedText: null,
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:01.000Z',
    },
    q2: {
      questionId: 'q2',
      selectedOptionIds: ['q2-a'],
      submittedText: null,
      isCorrect: true,
      usedHint: true,
      answeredAtIso: '2026-01-01T00:00:02.000Z',
    },
    q3: {
      questionId: 'q3',
      selectedOptionIds: ['q3-b'],
      submittedText: null,
      isCorrect: false,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:03.000Z',
    },
    q4: {
      questionId: 'q4',
      selectedOptionIds: ['q4-b'],
      submittedText: null,
      isCorrect: false,
      usedHint: true,
      answeredAtIso: '2026-01-01T00:00:04.000Z',
    },
  }

  it('getRetryQuestions filters wrong_only and wrong_and_hint without duplicates and preserves original order', () => {
    const wrongOnly = getRetryQuestions(shuffledSession, answers, 'wrong_only', originalOrder)
    assert.deepEqual(
      wrongOnly.map((q) => q.id),
      ['q3', 'q4'],
    )

    const wrongAndHint = getRetryQuestions(
      shuffledSession,
      answers,
      'wrong_and_hint',
      originalOrder,
    )
    // q4 is both wrong and usedHint -> must appear only once
    assert.deepEqual(
      wrongAndHint.map((q) => q.id),
      ['q2', 'q3', 'q4'],
    )

    const sessionOrder = getRetryQuestions(shuffledSession, answers, 'wrong_and_hint')
    assert.deepEqual(
      sessionOrder.map((q) => q.id),
      ['q4', 'q2', 'q3'],
    )
  })

  it('getRetryQuestions returns empty array when no matching questions exist', () => {
    const allCorrectNoHint: Record<string, AnswerRecord> = {
      q1: { ...answers.q1! },
      q2: { ...answers.q1!, questionId: 'q2', selectedOptionIds: ['q2-a'] },
    }
    assert.deepEqual(getRetryQuestions([q1, q2], allCorrectNoHint, 'wrong_only'), [])
    assert.deepEqual(getRetryQuestions([q1, q2], allCorrectNoHint, 'wrong_and_hint'), [])
    assert.deepEqual(getRetryQuestions([], {}, 'wrong_and_hint'), [])
  })

  it('buildSummaryReviewItems and filterSummaryReviewItems preserve question numbers and outcomes', () => {
    const items = buildSummaryReviewItems(shuffledSession, answers)
    assert.deepEqual(
      items.map((item) => [item.questionNumber, item.question.id, item.outcome]),
      [
        [1, 'q4', 'wrong'],
        [2, 'q2', 'correct_with_hint'],
        [3, 'q3', 'wrong'],
        [4, 'q1', 'correct'],
      ],
    )

    assert.equal(filterSummaryReviewItems(items, 'all').length, 4)
    assert.deepEqual(
      filterSummaryReviewItems(items, 'wrong').map((item) => item.question.id),
      ['q4', 'q3'],
    )
    assert.deepEqual(
      filterSummaryReviewItems(items, 'correct_with_hint').map((item) => item.question.id),
      ['q2'],
    )
    assert.deepEqual(
      filterSummaryReviewItems(items, 'correct').map((item) => item.question.id),
      ['q1'],
    )

    const partial = buildSummaryReviewItems([q1, q2], { q1: answers.q1! })
    assert.equal(partial.length, 1)
    assert.equal(partial[0]!.question.id, 'q1')
  })
})

describe('resolveQuestionFeedback', () => {
  it('correct + option explanation + different general explanation (no fallback, keeps both)', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: 'Giải thích tổng quát.',
      options: [
        makeOption({ id: 'a', text: 'A', isCorrect: true, explanation: 'Vì A đúng.' }),
        makeOption({ id: 'b', text: 'B', isCorrect: false, explanation: 'Vì B sai.' }),
        makeOption({ id: 'c', text: 'C', isCorrect: false, explanation: '   ' }),
        makeOption({ id: 'd', text: 'D', isCorrect: false, explanation: 'Vì D sai.' }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['a'],
      submittedText: null,
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.isCorrect, true)
    assert.equal(feedback.selectedLetter, 'A')
    assert.equal(feedback.correctLetter, 'A')
    assert.equal(feedback.selectedExplanationText, 'Vì A đúng.')
    assert.equal(feedback.correctExplanationText, null)
    assert.equal(feedback.usedGeneralAsFallback, false)
    assert.equal(feedback.generalExplanationText, 'Giải thích tổng quát.')
    assert.deepEqual(
      feedback.otherOptionsWithExplanation.map((item) => [item.letter, item.explanation]),
      [
        ['B', 'Vì B sai.'],
        ['D', 'Vì D sai.'],
      ],
    )
  })

  it('correct + missing option explanation uses general explanation as fallback without duplicating', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: '  Giải thích chung.  ',
      options: [
        makeOption({ id: 'a', text: 'A', isCorrect: true, explanation: '   ' }),
        makeOption({ id: 'b', text: 'B', isCorrect: false, explanation: null }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['a'],
      submittedText: null,
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.selectedExplanationText, 'Giải thích chung.')
    assert.equal(feedback.correctExplanationText, null)
    assert.equal(feedback.usedGeneralAsFallback, true)
    assert.equal(feedback.generalExplanationText, null)
  })

  it('correct + identical option and general explanation suppresses duplicate generalExplanationText', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: 'Giống hệt nhau.',
      options: [
        makeOption({ id: 'a', text: 'A', isCorrect: true, explanation: 'Giống hệt nhau.' }),
        makeOption({ id: 'b', text: 'B', isCorrect: false, explanation: null }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['a'],
      submittedText: null,
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.selectedExplanationText, 'Giống hệt nhau.')
    assert.equal(feedback.usedGeneralAsFallback, false)
    assert.equal(feedback.generalExplanationText, null)
  })

  it('wrong + missing correct option explanation falls back to general explanation without duplicating', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: 'Đáp án đúng vì nguyên lý X.',
      options: [
        makeOption({ id: 'b', text: 'B', isCorrect: false, explanation: 'Bạn nhầm ở bước 1.' }),
        makeOption({ id: 'a', text: 'A', isCorrect: true, explanation: null }),
        makeOption({ id: 'c', text: 'C', isCorrect: false, explanation: 'Sai vì Y.' }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['b'],
      submittedText: null,
      isCorrect: false,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.isCorrect, false)
    assert.equal(feedback.selectedLetter, 'A')
    assert.equal(feedback.correctLetter, 'B')
    assert.equal(feedback.selectedExplanationText, 'Bạn nhầm ở bước 1.')
    assert.equal(feedback.correctExplanationText, 'Đáp án đúng vì nguyên lý X.')
    assert.equal(feedback.usedGeneralAsFallback, true)
    assert.equal(feedback.generalExplanationText, null)
    assert.deepEqual(
      feedback.otherOptionsWithExplanation.map((item) => [item.letter, item.explanation]),
      [['C', 'Sai vì Y.']],
    )
  })

  it('wrong + both option explanations and distinct general explanation returns all three', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: 'Tổng kết kiến thức.',
      options: [
        makeOption({ id: 'a', text: 'A', isCorrect: true, explanation: 'Vì A chính xác.' }),
        makeOption({ id: 'b', text: 'B', isCorrect: false, explanation: 'Vì B chưa đúng.' }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['b'],
      submittedText: null,
      isCorrect: false,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.selectedExplanationText, 'Vì B chưa đúng.')
    assert.equal(feedback.correctExplanationText, 'Vì A chính xác.')
    assert.equal(feedback.usedGeneralAsFallback, false)
    assert.equal(feedback.generalExplanationText, 'Tổng kết kiến thức.')
    assert.deepEqual(feedback.otherOptionsWithExplanation, [])
  })

  it('wrong + no explanations anywhere returns nulls cleanly', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: null,
      options: [
        makeOption({ id: 'a', text: 'A', isCorrect: true, explanation: null }),
        makeOption({ id: 'b', text: 'B', isCorrect: false, explanation: '' }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['b'],
      submittedText: null,
      isCorrect: false,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.selectedExplanationText, null)
    assert.equal(feedback.correctExplanationText, null)
    assert.equal(feedback.generalExplanationText, null)
    assert.equal(feedback.usedGeneralAsFallback, false)
  })

  it('handles missing selectedOption (deleted after summary edit) when answer was wrong without throwing', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: 'Kiến thức nền chung.',
      options: [
        makeOption({ id: 'a', text: 'A', isCorrect: true, explanation: 'Vì A chính xác.' }),
        makeOption({ id: 'c', text: 'C', isCorrect: false, explanation: 'Vì C sai.' }),
        makeOption({ id: 'd', text: 'D', isCorrect: false, explanation: null }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['deleted-opt-b'],
      submittedText: null,
      isCorrect: false,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.isCorrect, false)
    assert.equal(feedback.selectedOption, null)
    assert.equal(feedback.selectedLetter, null)
    assert.equal(feedback.selectedExplanationText, null)
    assert.equal(feedback.correctOption?.id, 'a')
    assert.equal(feedback.correctLetter, 'A')
    assert.equal(feedback.correctExplanationText, 'Vì A chính xác.')
    assert.equal(feedback.usedGeneralAsFallback, false)
    assert.equal(feedback.generalExplanationText, 'Kiến thức nền chung.')
    assert.deepEqual(
      feedback.otherOptionsWithExplanation.map((item) => [item.letter, item.explanation]),
      [['B', 'Vì C sai.']],
    )
  })

  it('handles missing selectedOption when historical answer was correct and falls back to general explanation', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: 'Giải thích tổng quát cho đáp án mới.',
      options: [
        makeOption({ id: 'b', text: 'B', isCorrect: false, explanation: 'B sai.' }),
        makeOption({ id: 'c', text: 'C mới đúng', isCorrect: true, explanation: null }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['deleted-old-correct-a'],
      submittedText: null,
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.isCorrect, true)
    assert.equal(feedback.selectedOption, null)
    assert.equal(feedback.selectedLetter, null)
    assert.equal(feedback.selectedExplanationText, null)
    assert.equal(feedback.correctOption?.id, 'c')
    assert.equal(feedback.correctLetter, 'B')
    assert.equal(feedback.correctExplanationText, 'Giải thích tổng quát cho đáp án mới.')
    assert.equal(feedback.usedGeneralAsFallback, true)
    assert.equal(feedback.generalExplanationText, null)
    assert.deepEqual(
      feedback.otherOptionsWithExplanation.map((item) => [item.letter, item.explanation]),
      [['A', 'B sai.']],
    )
  })

  it('handles historical correct answer whose correct option was switched to another option in summary', () => {
    const question = makeQuestion({
      id: 'q1',
      explanation: 'Tổng quan.',
      options: [
        makeOption({ id: 'a', text: 'A cũ', isCorrect: false, explanation: 'A nay sai.' }),
        makeOption({ id: 'b', text: 'B mới', isCorrect: true, explanation: 'B nay đúng.' }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q1',
      selectedOptionIds: ['a'],
      submittedText: null,
      isCorrect: true,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    const feedback = resolveQuestionFeedback(question, answer)
    assert.equal(feedback.selectedOption?.id, 'a')
    assert.equal(feedback.selectedLetter, 'A')
    assert.equal(feedback.selectedExplanationText, 'A nay sai.')
    assert.equal(feedback.correctOption?.id, 'b')
    assert.equal(feedback.correctLetter, 'B')
    assert.equal(feedback.correctExplanationText, 'B nay đúng.')
    assert.equal(feedback.generalExplanationText, 'Tổng quan.')
  })

  it('still throws when no correct option exists in question', () => {
    const invalidQuestion = makeQuestion({
      id: 'q-invalid',
      options: [
        makeOption({ id: 'a', isCorrect: false }),
        makeOption({ id: 'b', isCorrect: false }),
      ],
    })
    const answer: AnswerRecord = {
      questionId: 'q-invalid',
      selectedOptionIds: ['a'],
      submittedText: null,
      isCorrect: false,
      usedHint: false,
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    }

    assert.throws(() => resolveQuestionFeedback(invalidQuestion, answer))
  })
})

describe('mergePatchedQuestion', () => {
  it('preserves shuffled option order, drops removed options, appends new options, and updates fields immutably', () => {
    const existing = makeQuestion({
      id: 'q1',
      content: 'Nội dung cũ',
      hint: 'Gợi ý cũ',
      explanation: 'Giải thích cũ',
      imageUrl: 'https://example.com/old.png',
      explanationImageUrl: null,
      position: 0,
      options: [
        makeOption({ id: 'opt-c', text: 'C cũ', isCorrect: false, position: 2 }),
        makeOption({ id: 'opt-a', text: 'A cũ', isCorrect: true, position: 0 }),
        makeOption({ id: 'opt-d', text: 'D sẽ bị xóa', isCorrect: false, position: 3 }),
        makeOption({ id: 'opt-b', text: 'B cũ', isCorrect: false, position: 1 }),
      ],
    })

    const updated = makeQuestion({
      id: 'q1',
      content: 'Nội dung mới',
      hint: null,
      explanation: 'Giải thích mới',
      imageUrl: 'https://example.com/new.png',
      explanationImageUrl: 'https://example.com/exp.png',
      position: 1,
      options: [
        makeOption({
          id: 'opt-a',
          text: 'A mới',
          isCorrect: false,
          explanation: 'A sai',
          position: 0,
        }),
        makeOption({
          id: 'opt-b',
          text: 'B mới',
          isCorrect: true,
          explanation: 'B đúng',
          position: 1,
        }),
        makeOption({ id: 'opt-c', text: 'C mới', isCorrect: false, position: 2 }),
        makeOption({
          id: 'opt-e',
          text: 'E mới thêm',
          isCorrect: false,
          explanation: 'Giải thích E',
          position: 3,
        }),
      ],
    })

    const merged = mergePatchedQuestion(existing, updated)

    assert.equal(merged.content, 'Nội dung mới')
    assert.equal(merged.hint, null)
    assert.equal(merged.explanation, 'Giải thích mới')
    assert.equal(merged.imageUrl, 'https://example.com/new.png')
    assert.equal(merged.explanationImageUrl, 'https://example.com/exp.png')
    assert.equal(merged.position, 1)
    assert.deepEqual(
      merged.options.map((o) => o.id),
      ['opt-c', 'opt-a', 'opt-b', 'opt-e'],
    )
    assert.equal(merged.options.find((o) => o.id === 'opt-b')?.isCorrect, true)
    assert.equal(merged.options.find((o) => o.id === 'opt-b')?.text, 'B mới')
    assert.equal(merged.options.find((o) => o.id === 'opt-a')?.isCorrect, false)
    assert.equal(merged.options.find((o) => o.id === 'opt-e')?.explanation, 'Giải thích E')
    // Immutability check
    assert.equal(existing.content, 'Nội dung cũ')
    assert.equal(existing.options.length, 4)
    assert.notEqual(merged.options[0], updated.options[2])
  })
})

describe('quizSessionReducer PATCH_QUESTION', () => {
  const sourceQuestions = [
    makeQuestion({ id: 'q1', hint: 'Gợi ý 1', position: 0 }),
    makeQuestion({ id: 'q2', hint: 'Gợi ý 2', position: 1 }),
  ]

  it('patches unanswered question preserving shuffled options, updating activeSourceQuestions, and closing hint when cleared', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: false })
    let state = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions,
      shuffleQuestions: false,
      rng: createSeqRng([0.0]),
    })
    const originalShuffledIds = state.questions[0]!.options.map((o) => o.id)
    assert.deepEqual(originalShuffledIds, ['q1-b', 'q1-c', 'q1-d', 'q1-a'])

    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    assert.equal(state.activeHintOpen, true)

    // Patch q1 keeping hint -> activeHintOpen remains true
    const keepHintPatch = makeQuestion({
      id: 'q1',
      content: 'Câu 1 sửa lần 1',
      hint: 'Gợi ý 1 mới',
      options: [
        makeOption({ id: 'q1-a', text: 'A1', isCorrect: true, position: 0 }),
        makeOption({ id: 'q1-b', text: 'B1', isCorrect: false, position: 1 }),
        makeOption({ id: 'q1-d', text: 'D1', isCorrect: false, position: 2 }),
        makeOption({ id: 'q1-e', text: 'E mới', isCorrect: false, position: 3 }),
      ],
    })
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: keepHintPatch,
      regradeAnswered: true,
    })

    assert.equal(state.activeHintOpen, true)
    assert.equal(state.questions[0]!.content, 'Câu 1 sửa lần 1')
    assert.deepEqual(
      state.questions[0]!.options.map((o) => o.id),
      ['q1-b', 'q1-d', 'q1-a', 'q1-e'],
    )
    assert.deepEqual(
      state.activeSourceQuestions[0]!.options.map((o) => o.id),
      ['q1-a', 'q1-b', 'q1-d', 'q1-e'],
    )

    // Patch q2 (non-current) with cleared hint -> must NOT close q1's activeHintOpen
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: { ...sourceQuestions[1]!, hint: null },
      regradeAnswered: true,
    })
    assert.equal(state.activeHintOpen, true)

    // Patch q1 clearing hint to whitespace -> activeHintOpen becomes false
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: { ...keepHintPatch, hint: '   ' },
      regradeAnswered: true,
    })
    assert.equal(state.activeHintOpen, false)
  })

  it('regrades answered question in_progress when correct option changes and preserves usedHint', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: false })
    let state = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions,
      shuffleQuestions: false,
      rng: () => 0.5,
    })

    // Use hint, then pick wrong option q1-b
    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    state = quizSessionReducer(state, {
      type: 'SELECT_OPTION',
      optionId: 'q1-b',
      answeredAtIso: '2026-01-01T00:00:00.000Z',
    })
    assert.equal(state.answersByQuestionId['q1']?.isCorrect, false)
    assert.equal(state.answersByQuestionId['q1']?.usedHint, true)

    // Flip correct answer to q1-b -> answer becomes correct, usedHint stays true
    const flippedToB = makeQuestion({
      id: 'q1',
      hint: 'Gợi ý 1',
      options: [
        makeOption({ id: 'q1-a', text: 'A', isCorrect: false, position: 0 }),
        makeOption({ id: 'q1-b', text: 'B', isCorrect: true, position: 1 }),
        makeOption({ id: 'q1-c', text: 'C', isCorrect: false, position: 2 }),
        makeOption({ id: 'q1-d', text: 'D', isCorrect: false, position: 3 }),
      ],
    })
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: flippedToB,
      regradeAnswered: true,
    })
    assert.equal(state.answersByQuestionId['q1']?.isCorrect, true)
    assert.equal(state.answersByQuestionId['q1']?.usedHint, true)
    assert.deepEqual(state.answersByQuestionId['q1']?.selectedOptionIds, ['q1-b'])

    // Flip correct answer to q1-c -> answer becomes wrong again
    const flippedToC = makeQuestion({
      id: 'q1',
      hint: 'Gợi ý 1',
      options: [
        makeOption({ id: 'q1-a', text: 'A', isCorrect: false, position: 0 }),
        makeOption({ id: 'q1-b', text: 'B', isCorrect: false, position: 1 }),
        makeOption({ id: 'q1-c', text: 'C', isCorrect: true, position: 2 }),
        makeOption({ id: 'q1-d', text: 'D', isCorrect: false, position: 3 }),
      ],
    })
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: flippedToC,
      regradeAnswered: true,
    })
    assert.equal(state.answersByQuestionId['q1']?.isCorrect, false)
    assert.equal(state.answersByQuestionId['q1']?.usedHint, true)
  })

  it('unlocks answered question when selected option is deleted during in_progress while preserving other answers', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: false })
    let state = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions,
      shuffleQuestions: false,
      rng: () => 0.5,
    })

    // Answer q1 with q1-b, move to q2 and answer q2 with q2-a
    state = quizSessionReducer(state, { type: 'SELECT_OPTION', optionId: 'q1-b' })
    state = quizSessionReducer(state, { type: 'GO_NEXT' })
    state = quizSessionReducer(state, { type: 'SELECT_OPTION', optionId: 'q2-a' })
    assert.equal(getHighestReachableIndex(state.questions, state.answersByQuestionId), 1)

    // Go back to q1 and delete option q1-b
    state = quizSessionReducer(state, { type: 'GO_PREV' })
    assert.equal(state.currentIndex, 0)

    const removedSelectedOption = makeQuestion({
      id: 'q1',
      options: [
        makeOption({ id: 'q1-a', text: 'A', isCorrect: true, position: 0 }),
        makeOption({ id: 'q1-c', text: 'C', isCorrect: false, position: 1 }),
        makeOption({ id: 'q1-d', text: 'D', isCorrect: false, position: 2 }),
      ],
    })
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: removedSelectedOption,
      regradeAnswered: true,
    })

    // q1 is unlocked, q2 answer is preserved
    assert.equal(state.answersByQuestionId['q1'], undefined)
    assert.deepEqual(state.answersByQuestionId['q2']?.selectedOptionIds, ['q2-a'])
    assert.equal(getHighestReachableIndex(state.questions, state.answersByQuestionId), 0)

    // User can re-select an option on q1 and complete session
    state = quizSessionReducer(state, { type: 'SELECT_OPTION', optionId: 'q1-a' })
    assert.equal(state.answersByQuestionId['q1']?.isCorrect, true)
    assert.equal(getHighestReachableIndex(state.questions, state.answersByQuestionId), 1)
  })

  it('keeps historical answersByQuestionId untouched when regradeAnswered is false (summary screen)', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: false })
    let state = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions,
      shuffleQuestions: false,
      rng: () => 0.5,
    })

    state = quizSessionReducer(state, { type: 'SELECT_OPTION', optionId: 'q1-b' })
    state = quizSessionReducer(state, { type: 'GO_NEXT' })
    state = quizSessionReducer(state, { type: 'SELECT_OPTION', optionId: 'q2-a' })
    state = quizSessionReducer(state, { type: 'GO_NEXT' })
    assert.equal(state.phase, 'completed')

    const answersBefore = state.answersByQuestionId

    // Patch q1 changing correct answer AND deleting selected option q1-b with regradeAnswered: false
    const summaryPatch = makeQuestion({
      id: 'q1',
      content: 'Câu 1 sửa tại tổng kết',
      options: [
        makeOption({ id: 'q1-a', text: 'A', isCorrect: false, position: 0 }),
        makeOption({ id: 'q1-c', text: 'C mới đúng', isCorrect: true, position: 1 }),
      ],
    })
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: summaryPatch,
      regradeAnswered: false,
    })

    assert.equal(state.questions[0]!.content, 'Câu 1 sửa tại tổng kết')
    assert.equal(state.activeSourceQuestions[0]!.content, 'Câu 1 sửa tại tổng kết')
    // Historical answers must be completely unchanged
    assert.equal(state.answersByQuestionId, answersBefore)
    assert.deepEqual(state.answersByQuestionId['q1']?.selectedOptionIds, ['q1-b'])
    assert.equal(state.answersByQuestionId['q1']?.isCorrect, false)
    // Feedback for review list must resolve safely without throwing
    const feedback = resolveQuestionFeedback(state.questions[0]!, state.answersByQuestionId['q1']!)
    assert.equal(feedback.selectedOption, null)
    assert.equal(feedback.correctOption?.id, 'q1-c')
  })

  it('returns identical state when patching an unknown question id', () => {
    const initial = createInitialQuizSessionState({ shuffleQuestions: false })
    const state = quizSessionReducer(initial, {
      type: 'START_SESSION',
      sourceQuestions,
      shuffleQuestions: false,
      rng: () => 0.5,
    })

    const next = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: makeQuestion({ id: 'unknown-q' }),
      regradeAnswered: true,
    })
    assert.equal(next, state)
  })

  it('createPrestartedQuizSessionState initializes in_progress without randomness and preserves sourceQuizSetTitle across quick edits', () => {
    const prestartedEmpty = createPrestartedQuizSessionState({
      questions: [],
      attemptId: '0195c000-0000-7000-8000-000000000201',
      shuffleQuestions: true,
    })
    assert.equal(prestartedEmpty.phase, 'setup')
    assert.equal(prestartedEmpty.attemptId, null)

    const mixedQuestions = [
      makeQuestion({ id: 'q-mix-1', sourceQuizSetTitle: 'Kanji N4 Bài 1' }),
      makeQuestion({ id: 'q-mix-2', sourceQuizSetTitle: 'TCP/IP Cơ bản' }),
    ]
    const state = createPrestartedQuizSessionState({
      questions: mixedQuestions,
      attemptId: '0195c000-0000-7000-8000-000000000202',
      shuffleQuestions: true,
    })
    assert.equal(state.phase, 'in_progress')
    assert.equal(state.attemptId, '0195c000-0000-7000-8000-000000000202')
    assert.equal(state.sessionSeq, 1)
    assert.equal(state.questions.length, 2)
    assert.equal(state.questions[0]?.sourceQuizSetTitle, 'Kanji N4 Bài 1')

    // Patching question preserves sourceQuizSetTitle even if patched payload omits it
    const patched = mergePatchedQuestion(
      state.questions[0]!,
      makeQuestion({ id: 'q-mix-1', content: 'Nội dung mới' }),
    )
    assert.equal(patched.content, 'Nội dung mới')
    assert.equal(patched.sourceQuizSetTitle, 'Kanji N4 Bài 1')

    // isValidSingleChoiceQuestion checks type, >= 2 options, and exactly 1 correct option
    assert.equal(
      isValidSingleChoiceQuestion({
        type: 'SINGLE_CHOICE',
        options: [{ isCorrect: true }, { isCorrect: false }],
      }),
      true,
    )
    assert.equal(
      isValidSingleChoiceQuestion({
        type: 'SINGLE_CHOICE',
        options: [{ isCorrect: true }],
      }),
      false,
    )
    assert.equal(
      isValidSingleChoiceQuestion({
        type: 'SINGLE_CHOICE',
        options: [{ isCorrect: false }, { isCorrect: false }],
      }),
      false,
    )
    assert.equal(
      isValidSingleChoiceQuestion({
        type: 'SINGLE_CHOICE',
        options: [{ isCorrect: true }, { isCorrect: true }],
      }),
      false,
    )
    assert.equal(
      isValidSingleChoiceQuestion({
        type: 'MULTIPLE_CHOICE',
        options: [{ isCorrect: true }, { isCorrect: false }],
      }),
      false,
    )
  })
})

describe('quiz-engine M13 multi-type flows (MULTIPLE_CHOICE, TRUE_FALSE, FILL_BLANK)', () => {
  it('buildPracticeQuestions shuffles MULTIPLE_CHOICE options but keeps TRUE_FALSE and FILL_BLANK order fixed', () => {
    const mc = makeQuestion({
      id: 'q-mc',
      type: 'MULTIPLE_CHOICE',
      options: [
        makeOption({ id: 'mc-1', text: '1', isCorrect: true, position: 0 }),
        makeOption({ id: 'mc-2', text: '2', isCorrect: true, position: 1 }),
        makeOption({ id: 'mc-3', text: '3', isCorrect: false, position: 2 }),
        makeOption({ id: 'mc-4', text: '4', isCorrect: false, position: 3 }),
      ],
    })
    const tf = makeQuestion({
      id: 'q-tf',
      type: 'TRUE_FALSE',
      options: [
        makeOption({ id: 'tf-false', text: 'Sai', isCorrect: false, position: 1 }),
        makeOption({ id: 'tf-true', text: 'Đúng', isCorrect: true, position: 0 }),
      ],
    })
    const fb = makeQuestion({
      id: 'q-fb',
      type: 'FILL_BLANK',
      options: [
        makeOption({ id: 'fb-2', text: 'EXPLAIN (ANALYZE)', isCorrect: true, position: 1 }),
        makeOption({ id: 'fb-1', text: 'EXPLAIN ANALYZE', isCorrect: true, position: 0 }),
      ],
    })

    const built = buildPracticeQuestions([mc, tf, fb], {
      shuffleQuestions: false,
      rng: createSeqRng([0.0]),
    })

    // MULTIPLE_CHOICE options shuffled
    assert.notDeepEqual(
      built[0]!.options.map((o) => o.id),
      ['mc-1', 'mc-2', 'mc-3', 'mc-4'],
    )
    // TRUE_FALSE sorted by position (Đúng first, Sai second) and NOT shuffled
    assert.deepEqual(
      built[1]!.options.map((o) => o.id),
      ['tf-true', 'tf-false'],
    )
    // FILL_BLANK sorted by position (primary accepted answer first) and NOT shuffled
    assert.deepEqual(
      built[2]!.options.map((o) => o.id),
      ['fb-1', 'fb-2'],
    )
  })

  it('handles MULTIPLE_CHOICE toggle, submit, lock, feedback statuses, and hint flag', () => {
    const mc = makeQuestion({
      id: 'q-mc',
      type: 'MULTIPLE_CHOICE',
      hint: 'Chọn cả 2 giao thức Transport',
      explanation: 'TCP và UDP là 2 giao thức tầng Transport.',
      options: [
        makeOption({
          id: 'tcp',
          text: 'TCP',
          isCorrect: true,
          explanation: 'Đúng TCP',
          position: 0,
        }),
        makeOption({
          id: 'udp',
          text: 'UDP',
          isCorrect: true,
          explanation: 'Đúng UDP',
          position: 1,
        }),
        makeOption({
          id: 'http',
          text: 'HTTP',
          isCorrect: false,
          explanation: 'Sai HTTP',
          position: 2,
        }),
        makeOption({ id: 'ip', text: 'IP', isCorrect: false, explanation: 'Sai IP', position: 3 }),
      ],
    })

    let state = quizSessionReducer(createInitialQuizSessionState({ shuffleQuestions: false }), {
      type: 'START_SESSION',
      sourceQuestions: [mc],
      shuffleQuestions: false,
      rng: () => 0.99,
    })

    // Submitting with 0 selections is a no-op
    assert.equal(quizSessionReducer(state, { type: 'SUBMIT_MULTI_CHOICE' }), state)

    // Toggle tcp on, http on, ip on then off
    state = quizSessionReducer(state, { type: 'TOGGLE_HINT' })
    state = quizSessionReducer(state, { type: 'TOGGLE_MULTI_OPTION', optionId: 'tcp' })
    state = quizSessionReducer(state, { type: 'TOGGLE_MULTI_OPTION', optionId: 'http' })
    state = quizSessionReducer(state, { type: 'TOGGLE_MULTI_OPTION', optionId: 'ip' })
    state = quizSessionReducer(state, { type: 'TOGGLE_MULTI_OPTION', optionId: 'ip' })
    assert.deepEqual(state.pendingOptionIds, ['tcp', 'http'])

    state = quizSessionReducer(state, {
      type: 'SUBMIT_MULTI_CHOICE',
      answeredAtIso: '2026-12-30T10:00:00.000Z',
    })
    assert.deepEqual(state.pendingOptionIds, [])
    const ans = state.answersByQuestionId['q-mc']
    assert.ok(ans)
    assert.equal(ans.isCorrect, false)
    assert.equal(ans.usedHint, true)
    assert.equal(ans.submittedText, null)
    assert.deepEqual(ans.selectedOptionIds, ['tcp', 'http'])

    // Locked after submit
    assert.equal(quizSessionReducer(state, { type: 'TOGGLE_MULTI_OPTION', optionId: 'udp' }), state)

    const feedback = resolveQuestionFeedback(state.questions[0]!, ans)
    assert.equal(feedback.type, 'MULTIPLE_CHOICE')
    assert.equal(feedback.selectedCorrectCount, 1)
    assert.equal(feedback.totalCorrectCount, 2)
    assert.equal(feedback.wrongSelectedCount, 1)
    assert.equal(feedback.missedCorrectCount, 1)
    assert.equal(feedback.otherOptionsWithExplanation.length, 1)
    assert.equal(feedback.otherOptionsWithExplanation[0]?.option.id, 'ip')
    assert.equal(feedback.generalExplanationText, 'TCP và UDP là 2 giao thức tầng Transport.')
  })

  it('handles FILL_BLANK normalization, wrong/correct evaluation, and PATCH_QUESTION regrading/unlocking', () => {
    const fb = makeQuestion({
      id: 'q-fb',
      type: 'FILL_BLANK',
      caseSensitive: false,
      explanation: 'EXPLAIN ANALYZE đo thời gian thực.',
      options: [
        makeOption({ id: 'fb-1', text: 'EXPLAIN ANALYZE', isCorrect: true, position: 0 }),
        makeOption({ id: 'fb-2', text: 'EXPLAIN (ANALYZE)', isCorrect: true, position: 1 }),
      ],
    })

    let state = quizSessionReducer(createInitialQuizSessionState({ shuffleQuestions: false }), {
      type: 'START_SESSION',
      sourceQuestions: [fb],
      shuffleQuestions: false,
    })

    // Whitespace-only submission is ignored
    state = quizSessionReducer(state, { type: 'SET_FILL_BLANK_TEXT', text: '   \u3000  ' })
    assert.equal(quizSessionReducer(state, { type: 'SUBMIT_FILL_BLANK' }), state)

    // Submit matching lowercase with extra spaces -> correct
    state = quizSessionReducer(state, {
      type: 'SET_FILL_BLANK_TEXT',
      text: '  explain\u3000 analyze ',
    })
    state = quizSessionReducer(state, {
      type: 'SUBMIT_FILL_BLANK',
      answeredAtIso: '2026-12-30T10:01:00.000Z',
    })
    const ans = state.answersByQuestionId['q-fb']
    assert.ok(ans)
    assert.equal(ans.isCorrect, true)
    assert.equal(ans.submittedText, 'explain\u3000 analyze')
    assert.deepEqual(ans.selectedOptionIds, ['fb-1'])

    const feedback = resolveQuestionFeedback(state.questions[0]!, ans)
    assert.equal(feedback.type, 'FILL_BLANK')
    assert.equal(feedback.matchedAcceptedOption?.id, 'fb-1')
    assert.equal(feedback.acceptedAnswers.length, 2)

    // Quick edit toggles caseSensitive = true -> regrades existing answer to wrong!
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: { ...fb, caseSensitive: true },
      regradeAnswered: true,
    })
    assert.equal(state.answersByQuestionId['q-fb']?.isCorrect, false)
    assert.deepEqual(state.answersByQuestionId['q-fb']?.selectedOptionIds, [])

    // Quick edit changes question type to TRUE_FALSE -> unlocks question
    state = quizSessionReducer(state, {
      type: 'PATCH_QUESTION',
      question: makeQuestion({
        id: 'q-fb',
        type: 'TRUE_FALSE',
        options: [
          makeOption({ id: 'tf-1', text: 'Đúng', isCorrect: true, position: 0 }),
          makeOption({ id: 'tf-2', text: 'Sai', isCorrect: false, position: 1 }),
        ],
      }),
      regradeAnswered: true,
    })
    assert.equal(state.answersByQuestionId['q-fb'], undefined)
    assert.equal(state.questions[0]?.type, 'TRUE_FALSE')
  })
})
