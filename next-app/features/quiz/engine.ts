import {
  evaluateFillBlankAnswer,
  evaluateMultipleChoiceAnswer,
  isValidPracticeQuestion,
  type SupportedQuestionType,
} from '@/lib/question-types'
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

export { isValidPracticeQuestion }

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

function shouldShuffleQuestionOptions(type: SupportedQuestionType): boolean {
  return type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE'
}

export function buildPracticeQuestions(
  sourceQuestions: readonly PracticeQuestion[],
  options: { shuffleQuestions: boolean; rng?: () => number },
): PracticeQuestion[] {
  const rng = options.rng ?? Math.random
  const orderedQuestions = options.shuffleQuestions
    ? fisherYatesShuffle(sourceQuestions, rng)
    : sourceQuestions.slice()

  return orderedQuestions.map((question) => {
    const preparedOptions = shouldShuffleQuestionOptions(question.type)
      ? fisherYatesShuffle(question.options, rng)
      : [...question.options].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))

    return {
      ...question,
      options: preparedOptions.map((option) => ({ ...option })),
    }
  })
}

export function mergePatchedQuestion(
  existing: PracticeQuestion,
  updated: PracticeQuestion,
): PracticeQuestion {
  // Khi đổi loại câu hỏi hoặc câu giữ thứ tự cố định (TRUE_FALSE, FILL_BLANK),
  // dùng thẳng thứ tự position mới từ DB để đảm bảo "Đúng/Sai" và "Đáp án chính" đúng thứ tự.
  if (existing.type !== updated.type || !shouldShuffleQuestionOptions(updated.type)) {
    const orderedUpdated = [...updated.options]
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      .map((option) => ({ ...option }))

    return {
      ...existing,
      type: updated.type,
      content: updated.content,
      hint: updated.hint,
      explanation: updated.explanation,
      imageUrl: updated.imageUrl,
      explanationImageUrl: updated.explanationImageUrl,
      caseSensitive: updated.caseSensitive,
      position: updated.position,
      options: orderedUpdated,
    }
  }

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
    caseSensitive: updated.caseSensitive,
    position: updated.position,
    options: mergedOptions,
  }
}

/**
 * Alias tương thích ngược cho các kiểm tra câu trắc nghiệm 1 đáp án đơn lẻ.
 */
export function isValidSingleChoiceQuestion(question: {
  type: string
  options: ReadonlyArray<{ isCorrect: boolean }>
}): boolean {
  if (question.type !== 'SINGLE_CHOICE') {
    return false
  }
  return isValidPracticeQuestion(question)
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
  pendingOptionIds: string[]
  pendingText: string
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
  | { type: 'TOGGLE_MULTI_OPTION'; optionId: string }
  | { type: 'SUBMIT_MULTI_CHOICE'; answeredAtIso?: string }
  | { type: 'SET_FILL_BLANK_TEXT'; text: string }
  | { type: 'SUBMIT_FILL_BLANK'; text?: string; answeredAtIso?: string }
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
    pendingOptionIds: [],
    pendingText: '',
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
    pendingOptionIds: [],
    pendingText: '',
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
      pendingOptionIds: [],
      pendingText: '',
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
    pendingOptionIds: [],
    pendingText: '',
    revealedHintIds: [],
    activeHintOpen: false,
    sessionSeq: state.sessionSeq + 1,
  }
}

function regradeAnsweredQuestion(
  previousQuestion: PracticeQuestion,
  patchedQuestion: PracticeQuestion,
  existingAnswer: AnswerRecord,
): AnswerRecord | null {
  if (previousQuestion.type !== patchedQuestion.type) {
    return null
  }

  if (patchedQuestion.type === 'SINGLE_CHOICE' || patchedQuestion.type === 'TRUE_FALSE') {
    const selectedId = existingAnswer.selectedOptionIds[0]
    if (!selectedId) {
      return null
    }
    const matchedOption = patchedQuestion.options.find((option) => option.id === selectedId)
    if (!matchedOption) {
      return null
    }
    return {
      ...existingAnswer,
      selectedOptionIds: [matchedOption.id],
      isCorrect: matchedOption.isCorrect,
    }
  }

  if (patchedQuestion.type === 'MULTIPLE_CHOICE') {
    if (existingAnswer.selectedOptionIds.length === 0) {
      return null
    }
    const availableIds = new Set(patchedQuestion.options.map((opt) => opt.id))
    const allStillExist = existingAnswer.selectedOptionIds.every((id) => availableIds.has(id))
    if (!allStillExist) {
      return null
    }
    return {
      ...existingAnswer,
      isCorrect: evaluateMultipleChoiceAnswer(
        existingAnswer.selectedOptionIds,
        patchedQuestion.options,
      ),
    }
  }

  // FILL_BLANK
  const submitted = existingAnswer.submittedText ?? ''
  if (submitted.trim().length === 0) {
    return null
  }
  const evaluation = evaluateFillBlankAnswer(
    submitted,
    patchedQuestion.options,
    patchedQuestion.caseSensitive,
  )
  return {
    ...existingAnswer,
    selectedOptionIds: evaluation.matchedOptionId ? [evaluation.matchedOptionId] : [],
    isCorrect: evaluation.isCorrect,
  }
}

/**
 * Pure reducer managing a single quiz practice session across all 4 question types.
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
        pendingOptionIds: [],
        pendingText: '',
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
      if (
        !currentQuestion ||
        state.answersByQuestionId[currentQuestion.id] ||
        (currentQuestion.type !== 'SINGLE_CHOICE' && currentQuestion.type !== 'TRUE_FALSE')
      ) {
        return state
      }

      const selectedOption = currentQuestion.options.find((opt) => opt.id === action.optionId)
      if (!selectedOption) {
        return state
      }

      const answer: AnswerRecord = {
        questionId: currentQuestion.id,
        selectedOptionIds: [selectedOption.id],
        submittedText: null,
        isCorrect: selectedOption.isCorrect,
        usedHint: state.revealedHintIds.includes(currentQuestion.id),
        answeredAtIso: action.answeredAtIso ?? new Date().toISOString(),
      }

      return {
        ...state,
        pendingOptionIds: [],
        pendingText: '',
        answersByQuestionId: {
          ...state.answersByQuestionId,
          [currentQuestion.id]: answer,
        },
      }
    }

    case 'TOGGLE_MULTI_OPTION': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const currentQuestion = state.questions[state.currentIndex]
      if (
        !currentQuestion ||
        currentQuestion.type !== 'MULTIPLE_CHOICE' ||
        state.answersByQuestionId[currentQuestion.id]
      ) {
        return state
      }
      const optionExists = currentQuestion.options.some((opt) => opt.id === action.optionId)
      if (!optionExists) {
        return state
      }

      const exists = state.pendingOptionIds.includes(action.optionId)
      const nextPending = exists
        ? state.pendingOptionIds.filter((id) => id !== action.optionId)
        : [...state.pendingOptionIds, action.optionId]

      return {
        ...state,
        pendingOptionIds: nextPending,
      }
    }

    case 'SUBMIT_MULTI_CHOICE': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const currentQuestion = state.questions[state.currentIndex]
      if (
        !currentQuestion ||
        currentQuestion.type !== 'MULTIPLE_CHOICE' ||
        state.answersByQuestionId[currentQuestion.id]
      ) {
        return state
      }

      const pendingSet = new Set(state.pendingOptionIds)
      const orderedSelectedIds = currentQuestion.options
        .filter((opt) => pendingSet.has(opt.id))
        .map((opt) => opt.id)

      if (orderedSelectedIds.length === 0) {
        return state
      }

      const isCorrect = evaluateMultipleChoiceAnswer(orderedSelectedIds, currentQuestion.options)
      const answer: AnswerRecord = {
        questionId: currentQuestion.id,
        selectedOptionIds: orderedSelectedIds,
        submittedText: null,
        isCorrect,
        usedHint: state.revealedHintIds.includes(currentQuestion.id),
        answeredAtIso: action.answeredAtIso ?? new Date().toISOString(),
      }

      return {
        ...state,
        pendingOptionIds: [],
        answersByQuestionId: {
          ...state.answersByQuestionId,
          [currentQuestion.id]: answer,
        },
      }
    }

    case 'SET_FILL_BLANK_TEXT': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const currentQuestion = state.questions[state.currentIndex]
      if (
        !currentQuestion ||
        currentQuestion.type !== 'FILL_BLANK' ||
        state.answersByQuestionId[currentQuestion.id]
      ) {
        return state
      }

      return {
        ...state,
        pendingText: action.text,
      }
    }

    case 'SUBMIT_FILL_BLANK': {
      if (state.phase !== 'in_progress') {
        return state
      }
      const currentQuestion = state.questions[state.currentIndex]
      if (
        !currentQuestion ||
        currentQuestion.type !== 'FILL_BLANK' ||
        state.answersByQuestionId[currentQuestion.id]
      ) {
        return state
      }

      const rawText = action.text !== undefined ? action.text : state.pendingText
      const trimmed = rawText.trim()
      if (trimmed.length === 0) {
        return state
      }

      const evaluation = evaluateFillBlankAnswer(
        trimmed,
        currentQuestion.options,
        currentQuestion.caseSensitive,
      )

      const answer: AnswerRecord = {
        questionId: currentQuestion.id,
        selectedOptionIds: evaluation.matchedOptionId ? [evaluation.matchedOptionId] : [],
        submittedText: trimmed,
        isCorrect: evaluation.isCorrect,
        usedHint: state.revealedHintIds.includes(currentQuestion.id),
        answeredAtIso: action.answeredAtIso ?? new Date().toISOString(),
      }

      return {
        ...state,
        pendingText: '',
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
          pendingOptionIds: [],
          pendingText: '',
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
        pendingOptionIds: [],
        pendingText: '',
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
        pendingOptionIds: [],
        pendingText: '',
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
        pendingOptionIds: [],
        pendingText: '',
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
        pendingOptionIds: [],
        pendingText: '',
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

      const previousSessionQuestion =
        matchedQuestionIndex !== -1 ? state.questions[matchedQuestionIndex] : undefined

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
      const isCurrentQuestion = currentQuestion?.id === action.question.id
      const nextActiveHintOpen =
        isCurrentQuestion && !hasQuestionHint(action.question) ? false : state.activeHintOpen

      let nextAnswersByQuestionId = state.answersByQuestionId
      const existingAnswer = state.answersByQuestionId[action.question.id]
      const patchedSessionQuestion =
        matchedQuestionIndex !== -1 ? nextQuestions[matchedQuestionIndex] : undefined

      if (
        action.regradeAnswered &&
        existingAnswer &&
        previousSessionQuestion &&
        patchedSessionQuestion
      ) {
        const regraded = regradeAnsweredQuestion(
          previousSessionQuestion,
          patchedSessionQuestion,
          existingAnswer,
        )
        if (regraded) {
          nextAnswersByQuestionId = {
            ...state.answersByQuestionId,
            [action.question.id]: regraded,
          }
        } else {
          const rest = { ...state.answersByQuestionId }
          delete rest[action.question.id]
          nextAnswersByQuestionId = rest
        }
      }

      let nextPendingOptionIds = state.pendingOptionIds
      let nextPendingText = state.pendingText
      if (isCurrentQuestion && patchedSessionQuestion) {
        if (previousSessionQuestion?.type !== patchedSessionQuestion.type) {
          nextPendingOptionIds = []
          nextPendingText = ''
        } else if (patchedSessionQuestion.type === 'MULTIPLE_CHOICE') {
          const validIds = new Set(patchedSessionQuestion.options.map((opt) => opt.id))
          nextPendingOptionIds = state.pendingOptionIds.filter((id) => validIds.has(id))
        }
      }

      return {
        ...state,
        questions: nextQuestions,
        activeSourceQuestions: nextActiveSourceQuestions,
        answersByQuestionId: nextAnswersByQuestionId,
        pendingOptionIds: nextPendingOptionIds,
        pendingText: nextPendingText,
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

export type OptionFeedbackStatus =
  'correct_selected' | 'wrong_selected' | 'missed_correct' | 'neutral_unselected'

export interface LabeledOptionFeedback {
  option: PracticeOption
  letter: string
  explanationText: string | null
  isSelected: boolean
  isCorrect: boolean
  status: OptionFeedbackStatus
}

export interface QuestionFeedbackModel {
  type: SupportedQuestionType
  isCorrect: boolean
  selectedOption: PracticeOption | null
  selectedLetter: string | null
  correctOption: PracticeOption | null
  correctLetter: string | null
  selectedExplanationText: string | null
  correctExplanationText: string | null
  optionFeedbacks: LabeledOptionFeedback[]
  selectedCorrectCount: number
  totalCorrectCount: number
  wrongSelectedCount: number
  missedCorrectCount: number
  submittedText: string | null
  acceptedAnswers: PracticeOption[]
  matchedAcceptedOption: PracticeOption | null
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
  const trimmedGeneral = trimOrEmpty(question.explanation)

  if (question.type === 'FILL_BLANK') {
    const acceptedAnswers = question.options.filter((opt) => opt.isCorrect)
    const selectedSet = new Set(answer.selectedOptionIds)
    const matchedAcceptedOption = acceptedAnswers.find((opt) => selectedSet.has(opt.id)) ?? null
    const primaryCorrect = acceptedAnswers[0] ?? null

    return {
      type: 'FILL_BLANK',
      isCorrect: answer.isCorrect,
      selectedOption: matchedAcceptedOption,
      selectedLetter: null,
      correctOption: primaryCorrect,
      correctLetter: null,
      selectedExplanationText: null,
      correctExplanationText: null,
      optionFeedbacks: [],
      selectedCorrectCount: answer.isCorrect ? 1 : 0,
      totalCorrectCount: 1,
      wrongSelectedCount: answer.isCorrect ? 0 : 1,
      missedCorrectCount: answer.isCorrect ? 0 : 1,
      submittedText: answer.submittedText,
      acceptedAnswers,
      matchedAcceptedOption,
      generalExplanationText: trimmedGeneral || null,
      usedGeneralAsFallback: false,
      otherOptionsWithExplanation: [],
    }
  }

  const selectedIdSet = new Set(answer.selectedOptionIds)
  const optionFeedbacks: LabeledOptionFeedback[] = []
  let selectedCorrectCount = 0
  let totalCorrectCount = 0
  let wrongSelectedCount = 0
  let missedCorrectCount = 0

  for (let i = 0; i < question.options.length; i += 1) {
    const option = question.options[i]!
    const isSelected = selectedIdSet.has(option.id)
    const isCorrect = option.isCorrect
    if (isCorrect) totalCorrectCount += 1

    let status: OptionFeedbackStatus
    if (isSelected && isCorrect) {
      status = 'correct_selected'
      selectedCorrectCount += 1
    } else if (isSelected && !isCorrect) {
      status = 'wrong_selected'
      wrongSelectedCount += 1
    } else if (!isSelected && isCorrect) {
      status = 'missed_correct'
      missedCorrectCount += 1
    } else {
      status = 'neutral_unselected'
    }

    optionFeedbacks.push({
      option,
      letter: getOptionLetter(i),
      explanationText: trimOrEmpty(option.explanation) || null,
      isSelected,
      isCorrect,
      status,
    })
  }

  if (question.type === 'MULTIPLE_CHOICE') {
    const otherOptionsWithExplanation: OtherOptionExplanation[] = optionFeedbacks
      .filter((item) => item.status === 'neutral_unselected' && Boolean(item.explanationText))
      .map((item) => ({
        option: item.option,
        letter: item.letter,
        explanation: item.explanationText!,
      }))

    const firstSelected = optionFeedbacks.find((item) => item.isSelected) ?? null
    const firstCorrect = optionFeedbacks.find((item) => item.isCorrect) ?? null

    return {
      type: 'MULTIPLE_CHOICE',
      isCorrect: answer.isCorrect,
      selectedOption: firstSelected?.option ?? null,
      selectedLetter: firstSelected?.letter ?? null,
      correctOption: firstCorrect?.option ?? null,
      correctLetter: firstCorrect?.letter ?? null,
      selectedExplanationText: firstSelected?.explanationText ?? null,
      correctExplanationText: firstCorrect?.explanationText ?? null,
      optionFeedbacks,
      selectedCorrectCount,
      totalCorrectCount,
      wrongSelectedCount,
      missedCorrectCount,
      submittedText: null,
      acceptedAnswers: [],
      matchedAcceptedOption: null,
      generalExplanationText: trimmedGeneral || null,
      usedGeneralAsFallback: false,
      otherOptionsWithExplanation,
    }
  }

  // SINGLE_CHOICE & TRUE_FALSE
  const primarySelectedId = answer.selectedOptionIds[0]
  const selectedIndex = primarySelectedId
    ? question.options.findIndex((opt) => opt.id === primarySelectedId)
    : -1
  const correctIndex = question.options.findIndex((opt) => opt.isCorrect)

  const selectedOption = selectedIndex >= 0 ? (question.options[selectedIndex] ?? null) : null
  const correctOption = correctIndex >= 0 ? question.options[correctIndex] : undefined

  if (!correctOption) {
    throw new Error('Không thể tạo giải thích vì thiếu đáp án đúng.')
  }

  const trimmedSelected = trimOrEmpty(selectedOption?.explanation)
  const trimmedCorrect = trimOrEmpty(correctOption.explanation)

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
    type: question.type,
    isCorrect,
    selectedOption,
    selectedLetter: selectedOption ? getOptionLetter(selectedIndex) : null,
    correctOption,
    correctLetter: getOptionLetter(correctIndex),
    selectedExplanationText,
    correctExplanationText,
    optionFeedbacks,
    selectedCorrectCount,
    totalCorrectCount,
    wrongSelectedCount,
    missedCorrectCount,
    submittedText: null,
    acceptedAnswers: [],
    matchedAcceptedOption: null,
    generalExplanationText,
    usedGeneralAsFallback,
    otherOptionsWithExplanation,
  }
}
