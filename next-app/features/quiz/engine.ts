import type {
  AnswerRecord,
  PracticeOption,
  PracticePhase,
  PracticeQuestion,
  QuestionOutcome,
  QuizSessionConfig,
  QuizSessionMode,
  QuizSessionSummary,
  QuizSummaryReviewItem,
  SummaryReviewFilter,
} from './schemas'

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const

export function createAttemptId(): string {
  return globalThis.crypto.randomUUID()
}

export function getOptionLetter(index: number): string {
  return OPTION_LETTERS[index] ?? String(index + 1)
}

export function fisherYatesShuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const temp = result[i]!
    result[i] = result[j]!
    result[j] = temp
  }
  return result
}

export function buildPracticeQuestions(
  sourceQuestions: readonly PracticeQuestion[],
  options: { shuffleQuestions: boolean; rng?: () => number },
): PracticeQuestion[] {
  const rng = options.rng ?? Math.random
  const orderedQuestions = options.shuffleQuestions
    ? fisherYatesShuffle(sourceQuestions, rng)
    : sourceQuestions.slice()

  return orderedQuestions.map((question) => ({
    ...question,
    options: fisherYatesShuffle(question.options, rng).map((option) => ({ ...option })),
  }))
}

export function mergePatchedQuestion(
  existing: PracticeQuestion,
  updated: PracticeQuestion,
): PracticeQuestion {
  const updatedById = new Map<string, PracticeOption>()
  for (const option of updated.options) {
    updatedById.set(option.id, option)
  }

  const mergedOptions: PracticeOption[] = []
  const seenIds = new Set<string>()

  for (const existingOption of existing.options) {
    const nextOption = updatedById.get(existingOption.id)
    if (nextOption) {
      mergedOptions.push({ ...nextOption })
      seenIds.add(existingOption.id)
    }
  }

  for (const updatedOption of updated.options) {
    if (!seenIds.has(updatedOption.id)) {
      mergedOptions.push({ ...updatedOption })
      seenIds.add(updatedOption.id)
    }
  }

  return {
    ...existing,
    type: updated.type,
    content: updated.content,
    hint: updated.hint,
    explanation: updated.explanation,
    imageUrl: updated.imageUrl,
    explanationImageUrl: updated.explanationImageUrl,
    position: updated.position,
    options: mergedOptions,
  }
}

/**
 * Câu hỏi đủ điều kiện làm bài ở MVP: dạng `SINGLE_CHOICE`, tối thiểu 2 phương án và đúng 1 đáp án đúng.
 * Dùng chung cho làm bài 1 bộ đề và làm bài tổng hợp để số câu luôn khớp nhau.
 */
export function isValidSingleChoiceQuestion(question: {
  type: string
  options: ReadonlyArray<{ isCorrect: boolean }>
}): boolean {
  if (question.type !== 'SINGLE_CHOICE' || question.options.length < 2) {
    return false
  }
  let correctCount = 0
  for (const option of question.options) {
    if (option.isCorrect) correctCount += 1
  }
  return correctCount === 1
}

export function hasQuestionHint(question: Pick<PracticeQuestion, 'hint'>): boolean {
  return Boolean(question.hint && question.hint.trim().length > 0)
}

export function getQuestionOutcome(answer: AnswerRecord | undefined): QuestionOutcome {
  if (!answer) {
    return 'unanswered'
  }
  if (!answer.isCorrect) {
    return 'wrong'
  }
  return answer.usedHint ? 'correct_with_hint' : 'correct'
}

export function getHighestReachableIndex(
  questions: readonly PracticeQuestion[],
  answersByQuestionId: Readonly<Record<string, AnswerRecord>>,
): number {
  if (questions.length === 0) {
    return 0
  }

  for (let i = 0; i < questions.length; i += 1) {
    const question = questions[i]!
    if (!answersByQuestionId[question.id]) {
      return i
    }
  }

  return questions.length - 1
}

export function computeSessionSummary(
  questions: readonly PracticeQuestion[],
  answersByQuestionId: Readonly<Record<string, AnswerRecord>>,
): QuizSessionSummary {
  const totalQuestions = questions.length
  if (totalQuestions === 0) {
    return {
      totalQuestions: 0,
      answeredCount: 0,
      correctWithoutHintCount: 0,
      correctWithHintCount: 0,
      wrongCount: 0,
      accuracyPercent: 0,
      independentAccuracyPercent: 0,
    }
  }

  let correctWithoutHintCount = 0
  let correctWithHintCount = 0
  let wrongCount = 0

  for (const question of questions) {
    const outcome = getQuestionOutcome(answersByQuestionId[question.id])
    if (outcome === 'correct') {
      correctWithoutHintCount += 1
    } else if (outcome === 'correct_with_hint') {
      correctWithHintCount += 1
    } else if (outcome === 'wrong') {
      wrongCount += 1
    }
  }

  const answeredCount = correctWithoutHintCount + correctWithHintCount + wrongCount
  const accuracyPercent = Math.round(
    ((correctWithoutHintCount + correctWithHintCount) / totalQuestions) * 100,
  )
  const independentAccuracyPercent = Math.round((correctWithoutHintCount / totalQuestions) * 100)

  return {
    totalQuestions,
    answeredCount,
    correctWithoutHintCount,
    correctWithHintCount,
    wrongCount,
    accuracyPercent,
    independentAccuracyPercent,
  }
}

export function getRetryQuestions(
  sessionQuestions: readonly PracticeQuestion[],
  answersByQuestionId: Readonly<Record<string, AnswerRecord>>,
  mode: 'wrong_only' | 'wrong_and_hint',
  originalSourceQuestions?: readonly PracticeQuestion[],
): PracticeQuestion[] {
  const targetIds = new Set<string>()

  for (const question of sessionQuestions) {
    const answer = answersByQuestionId[question.id]
    const outcome = getQuestionOutcome(answer)
    if (outcome === 'wrong') {
      targetIds.add(question.id)
    } else if (
      mode === 'wrong_and_hint' &&
      (outcome === 'correct_with_hint' || Boolean(answer?.usedHint))
    ) {
      targetIds.add(question.id)
    }
  }

  if (targetIds.size === 0) {
    return []
  }

  const orderedPool = originalSourceQuestions ?? sessionQuestions
  const seenIds = new Set<string>()
  const result: PracticeQuestion[] = []

  for (const question of orderedPool) {
    if (targetIds.has(question.id) && !seenIds.has(question.id)) {
      seenIds.add(question.id)
      result.push(question)
    }
  }

  return result
}

export function buildSummaryReviewItems(
  questions: readonly PracticeQuestion[],
  answersByQuestionId: Readonly<Record<string, AnswerRecord>>,
): QuizSummaryReviewItem[] {
  const items: QuizSummaryReviewItem[] = []

  for (let i = 0; i < questions.length; i += 1) {
    const question = questions[i]!
    const answer = answersByQuestionId[question.id]
    const outcome = getQuestionOutcome(answer)
    if (!answer || outcome === 'unanswered') {
      continue
    }
    items.push({
      question,
      questionNumber: i + 1,
      answer,
      outcome,
    })
  }

  return items
}

export function filterSummaryReviewItems(
  items: readonly QuizSummaryReviewItem[],
  filter: SummaryReviewFilter,
): QuizSummaryReviewItem[] {
  if (filter === 'all') {
    return items.slice()
  }
  return items.filter((item) => item.outcome === filter)
}

export interface QuizSessionState {
  phase: PracticePhase
  config: QuizSessionConfig
  mode: QuizSessionMode
  attemptId: string | null
  activeSourceQuestions: PracticeQuestion[]
  questions: PracticeQuestion[]
  currentIndex: number
  answersByQuestionId: Record<string, AnswerRecord>
  revealedHintIds: string[]
  activeHintOpen: boolean
  sessionSeq: number
}

export type QuizSessionAction =
  | {
      type: 'START_SESSION'
      sourceQuestions: readonly PracticeQuestion[]
      shuffleQuestions: boolean
      mode?: QuizSessionMode
      attemptId?: string
      rng?: () => number
    }
  | { type: 'TOGGLE_HINT' }
  | { type: 'SELECT_OPTION'; optionId: string; answeredAtIso?: string }
  | { type: 'GO_NEXT' }
  | { type: 'GO_PREV' }
  | { type: 'JUMP_TO_QUESTION'; index: number }
  | { type: 'JUMP_TO_ACTIVE_QUESTION' }
  | {
      type: 'RESTART_SESSION'
      sourceQuestions: readonly PracticeQuestion[]
      shuffleQuestions?: boolean
      mode?: QuizSessionMode
      attemptId?: string
      rng?: () => number
    }
  | { type: 'RETURN_TO_SETUP'; shuffleQuestions?: boolean }
  | {
      type: 'PATCH_QUESTION'
      question: PracticeQuestion
      regradeAnswered: boolean
    }

export function createInitialQuizSessionState(config: QuizSessionConfig): QuizSessionState {
  return {
    phase: 'setup',
    config: { shuffleQuestions: config.shuffleQuestions },
    mode: 'full',
    attemptId: null,
    activeSourceQuestions: [],
    questions: [],
    currentIndex: 0,
    answersByQuestionId: {},
    revealedHintIds: [],
    activeHintOpen: false,
    sessionSeq: 0,
  }
}

/**
 * Khởi tạo sẵn phiên `in_progress` từ danh sách câu đã được xáo trộn phía server
 * (không gọi `Math.random()` / `randomUUID()` ở client nên SSR và hydrate luôn khớp nhau).
 */
export function createPrestartedQuizSessionState(params: {
  questions: readonly PracticeQuestion[]
  attemptId: string
  shuffleQuestions: boolean
  mode?: QuizSessionMode
}): QuizSessionState {
  const questions = params.questions.map(cloneQuestion)
  if (questions.length === 0) {
    return createInitialQuizSessionState({ shuffleQuestions: params.shuffleQuestions })
  }
  return {
    phase: 'in_progress',
    config: { shuffleQuestions: params.shuffleQuestions },
    mode: params.mode ?? 'full',
    attemptId: params.attemptId,
    activeSourceQuestions: params.questions.map(cloneQuestion),
    questions,
    currentIndex: 0,
    answersByQuestionId: {},
    revealedHintIds: [],
    activeHintOpen: false,
    sessionSeq: 1,
  }
}

function cloneQuestion(question: PracticeQuestion): PracticeQuestion {
  return {
    ...question,
    options: question.options.map((option) => ({ ...option })),
  }
}

function cloneSourceQuestions(sourceQuestions: readonly PracticeQuestion[]): PracticeQuestion[] {
  return sourceQuestions.map(cloneQuestion)
}

function startNewSession(
  state: QuizSessionState,
  sourceQuestions: readonly PracticeQuestion[],
  shuffleQuestions: boolean,
  mode: QuizSessionMode,
  attemptId?: string,
  rng?: () => number,
): QuizSessionState {
  const activeSourceQuestions = cloneSourceQuestions(sourceQuestions)
  const questions = buildPracticeQuestions(activeSourceQuestions, { shuffleQuestions, rng })

  if (questions.length === 0) {
    return {
      ...state,
      phase: 'setup',
      config: { shuffleQuestions },
      mode: 'full',
      attemptId: null,
      activeSourceQuestions: [],
      questions: [],
      currentIndex: 0,
      answersByQuestionId: {},
      revealedHintIds: [],
      activeHintOpen: false,
    }
  }

  return {
    phase: 'in_progress',
    config: { shuffleQuestions },
    mode,
    attemptId: attemptId ?? createAttemptId(),
    activeSourceQuestions,
    questions,
    currentIndex: 0,
    answersByQuestionId: {},
    revealedHintIds: [],
    activeHintOpen: false,
    sessionSeq: state.sessionSeq + 1,
  }
}

/**
 * Pure reducer managing a single quiz practice session.
 *
 * Navigation actions (`GO_NEXT`, `GO_PREV`, `JUMP_TO_QUESTION`, `JUMP_TO_ACTIVE_QUESTION`)
 * always reset `activeHintOpen` to `false`, while `revealedHintIds` keeps track of every
 * unanswered question whose hint has already been revealed during this session.
 */
export function quizSessionReducer(
  state: QuizSessionState,
  action: QuizSessionAction,
): QuizSessionState {
  switch (action.type) {
    case 'START_SESSION':
      return startNewSession(
        state,
        action.sourceQuestions,
        action.shuffleQuestions,
        action.mode ?? 'full',
        action.attemptId,
        action.rng,
      )

    case 'RESTART_SESSION':
      return startNewSession(
        state,
        action.sourceQuestions,
        action.shuffleQuestions ?? state.config.shuffleQuestions,
        action.mode ?? state.mode,
        action.attemptId,
        action.rng,
      )

    case 'RETURN_TO_SETUP':
      return {
        ...state,
        phase: 'setup',
        config: { shuffleQuestions: action.shuffleQuestions ?? state.config.shuffleQuestions },
        mode: 'full',
        attemptId: null,
        activeSourceQuestions: [],
        questions: [],
        currentIndex: 0,
        answersByQuestionId: {},
        revealedHintIds: [],
        activeHintOpen: false,
      }

    case 'TOGGLE_HINT': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const currentQuestion = state.questions[state.currentIndex]
      if (!currentQuestion || !hasQuestionHint(currentQuestion)) {
        return state
      }

      const nextOpen = !state.activeHintOpen
      const isAnswered = Boolean(state.answersByQuestionId[currentQuestion.id])

      if (isAnswered) {
        return { ...state, activeHintOpen: nextOpen }
      }

      const shouldRecordReveal = nextOpen && !state.revealedHintIds.includes(currentQuestion.id)

      return {
        ...state,
        activeHintOpen: nextOpen,
        revealedHintIds: shouldRecordReveal
          ? [...state.revealedHintIds, currentQuestion.id]
          : state.revealedHintIds,
      }
    }

    case 'SELECT_OPTION': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const currentQuestion = state.questions[state.currentIndex]
      if (!currentQuestion || state.answersByQuestionId[currentQuestion.id]) {
        return state
      }

      const selectedOption = currentQuestion.options.find((opt) => opt.id === action.optionId)
      if (!selectedOption) {
        return state
      }

      const answer: AnswerRecord = {
        questionId: currentQuestion.id,
        selectedOptionId: selectedOption.id,
        isCorrect: selectedOption.isCorrect,
        usedHint: state.revealedHintIds.includes(currentQuestion.id),
        answeredAtIso: action.answeredAtIso ?? new Date().toISOString(),
      }

      return {
        ...state,
        answersByQuestionId: {
          ...state.answersByQuestionId,
          [currentQuestion.id]: answer,
        },
      }
    }

    case 'GO_NEXT': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const currentQuestion = state.questions[state.currentIndex]
      if (!currentQuestion || !state.answersByQuestionId[currentQuestion.id]) {
        return state
      }

      if (state.currentIndex < state.questions.length - 1) {
        return {
          ...state,
          currentIndex: state.currentIndex + 1,
          activeHintOpen: false,
        }
      }

      const allAnswered = state.questions.every((q) => Boolean(state.answersByQuestionId[q.id]))
      if (!allAnswered) {
        return state
      }

      return {
        ...state,
        phase: 'completed',
        activeHintOpen: false,
      }
    }

    case 'GO_PREV': {
      if (state.phase !== 'in_progress' || state.currentIndex <= 0) {
        return state
      }

      return {
        ...state,
        currentIndex: state.currentIndex - 1,
        activeHintOpen: false,
      }
    }

    case 'JUMP_TO_QUESTION': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const highestReachable = getHighestReachableIndex(state.questions, state.answersByQuestionId)
      if (!Number.isInteger(action.index) || action.index < 0 || action.index > highestReachable) {
        return state
      }
      if (action.index === state.currentIndex) {
        return state
      }

      return {
        ...state,
        currentIndex: action.index,
        activeHintOpen: false,
      }
    }

    case 'JUMP_TO_ACTIVE_QUESTION': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const targetIndex = getHighestReachableIndex(state.questions, state.answersByQuestionId)

      return {
        ...state,
        currentIndex: targetIndex,
        activeHintOpen: false,
      }
    }

    case 'PATCH_QUESTION': {
      const matchedQuestionIndex = state.questions.findIndex((q) => q.id === action.question.id)
      const matchedSourceIndex = state.activeSourceQuestions.findIndex(
        (q) => q.id === action.question.id,
      )

      if (matchedQuestionIndex === -1 && matchedSourceIndex === -1) {
        return state
      }

      const nextQuestions =
        matchedQuestionIndex !== -1
          ? state.questions.map((question) =>
              question.id === action.question.id
                ? mergePatchedQuestion(question, action.question)
                : question,
            )
          : state.questions

      const nextActiveSourceQuestions =
        matchedSourceIndex !== -1
          ? state.activeSourceQuestions.map((question) =>
              question.id === action.question.id ? cloneQuestion(action.question) : question,
            )
          : state.activeSourceQuestions

      const currentQuestion = state.questions[state.currentIndex]
      const nextActiveHintOpen =
        currentQuestion?.id === action.question.id && !hasQuestionHint(action.question)
          ? false
          : state.activeHintOpen

      let nextAnswersByQuestionId = state.answersByQuestionId
      const existingAnswer = state.answersByQuestionId[action.question.id]
      const patchedSessionQuestion =
        matchedQuestionIndex !== -1 ? nextQuestions[matchedQuestionIndex] : undefined

      if (action.regradeAnswered && existingAnswer && patchedSessionQuestion) {
        const matchedOption = patchedSessionQuestion.options.find(
          (option) => option.id === existingAnswer.selectedOptionId,
        )

        if (matchedOption) {
          nextAnswersByQuestionId = {
            ...state.answersByQuestionId,
            [action.question.id]: {
              ...existingAnswer,
              isCorrect: matchedOption.isCorrect,
            },
          }
        } else {
          const rest = { ...state.answersByQuestionId }
          delete rest[action.question.id]
          nextAnswersByQuestionId = rest
        }
      }

      return {
        ...state,
        questions: nextQuestions,
        activeSourceQuestions: nextActiveSourceQuestions,
        answersByQuestionId: nextAnswersByQuestionId,
        activeHintOpen: nextActiveHintOpen,
      }
    }
  }
}

export interface OtherOptionExplanation {
  option: PracticeOption
  letter: string
  explanation: string
}

export interface QuestionFeedbackModel {
  isCorrect: boolean
  selectedOption: PracticeOption | null
  selectedLetter: string | null
  correctOption: PracticeOption
  correctLetter: string
  selectedExplanationText: string | null
  correctExplanationText: string | null
  generalExplanationText: string | null
  usedGeneralAsFallback: boolean
  otherOptionsWithExplanation: OtherOptionExplanation[]
}

function trimOrEmpty(value: string | null | undefined): string {
  return value ? value.trim() : ''
}

export function resolveQuestionFeedback(
  question: PracticeQuestion,
  answer: AnswerRecord,
): QuestionFeedbackModel {
  const selectedIndex = question.options.findIndex((opt) => opt.id === answer.selectedOptionId)
  const correctIndex = question.options.findIndex((opt) => opt.isCorrect)

  const selectedOption = selectedIndex >= 0 ? (question.options[selectedIndex] ?? null) : null
  const correctOption = correctIndex >= 0 ? question.options[correctIndex] : undefined

  if (!correctOption) {
    throw new Error('Không thể tạo giải thích vì thiếu đáp án đúng.')
  }

  const trimmedSelected = trimOrEmpty(selectedOption?.explanation)
  const trimmedCorrect = trimOrEmpty(correctOption.explanation)
  const trimmedGeneral = trimOrEmpty(question.explanation)

  const isCorrect = answer.isCorrect
  const showSameOptionAsCorrect =
    isCorrect && selectedOption !== null && selectedOption.id === correctOption.id

  let selectedExplanationText: string | null
  let correctExplanationText: string | null
  let usedGeneralAsFallback: boolean

  if (showSameOptionAsCorrect) {
    selectedExplanationText = trimmedSelected || trimmedGeneral || null
    usedGeneralAsFallback = !trimmedSelected && Boolean(trimmedGeneral)
    correctExplanationText = null
  } else {
    selectedExplanationText = trimmedSelected || null
    correctExplanationText = trimmedCorrect || trimmedGeneral || null
    usedGeneralAsFallback = !trimmedCorrect && Boolean(trimmedGeneral)
  }

  const generalExplanationText =
    Boolean(trimmedGeneral) && !usedGeneralAsFallback && trimmedGeneral !== trimmedCorrect
      ? trimmedGeneral
      : null

  const otherOptionsWithExplanation: OtherOptionExplanation[] = []
  for (let i = 0; i < question.options.length; i += 1) {
    const option = question.options[i]!
    if (option.id === selectedOption?.id || option.id === correctOption.id) {
      continue
    }
    const explanation = trimOrEmpty(option.explanation)
    if (explanation.length > 0) {
      otherOptionsWithExplanation.push({
        option,
        letter: getOptionLetter(i),
        explanation,
      })
    }
  }

  return {
    isCorrect,
    selectedOption,
    selectedLetter: selectedOption ? getOptionLetter(selectedIndex) : null,
    correctOption,
    correctLetter: getOptionLetter(correctIndex),
    selectedExplanationText,
    correctExplanationText,
    generalExplanationText,
    usedGeneralAsFallback,
    otherOptionsWithExplanation,
  }
}
