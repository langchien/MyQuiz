export const SUPPORTED_QUESTION_TYPES = [
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'FILL_BLANK',
  'TRUE_FALSE',
] as const

export type SupportedQuestionType = (typeof SUPPORTED_QUESTION_TYPES)[number]

export const MIN_OPTIONS_PER_QUESTION = 2
export const MAX_OPTIONS_PER_QUESTION = 8
export const STANDARD_OPTIONS_PER_QUESTION = 4
export const TRUE_FALSE_OPTION_COUNT = 2
export const MIN_MULTIPLE_CHOICE_CORRECT = 2
export const MIN_FILL_BLANK_ANSWERS = 1
export const MAX_FILL_BLANK_ANSWERS = 20
export const FILL_BLANK_ANSWER_MAX_LENGTH = 500

export const TRUE_FALSE_DEFAULT_TEXTS = {
  trueLabel: 'Đúng',
  falseLabel: 'Sai',
} as const

export interface QuestionTypeMetadata {
  type: SupportedQuestionType
  label: string
  shortLabel: string
  description: string
}

export const QUESTION_TYPE_META: Record<SupportedQuestionType, QuestionTypeMetadata> = {
  SINGLE_CHOICE: {
    type: 'SINGLE_CHOICE',
    label: 'Trắc nghiệm 1 đáp án',
    shortLabel: '1 đáp án',
    description: 'Chọn duy nhất một phương án đúng.',
  },
  MULTIPLE_CHOICE: {
    type: 'MULTIPLE_CHOICE',
    label: 'Chọn nhiều đáp án',
    shortLabel: 'Nhiều đáp án',
    description: 'Chọn tất cả phương án đúng rồi bấm Kiểm tra đáp án.',
  },
  FILL_BLANK: {
    type: 'FILL_BLANK',
    label: 'Điền từ vào chỗ trống',
    shortLabel: 'Điền từ',
    description: 'Nhập trực tiếp câu trả lời vào ô trống.',
  },
  TRUE_FALSE: {
    type: 'TRUE_FALSE',
    label: 'Đúng / Sai',
    shortLabel: 'Đúng / Sai',
    description: 'Xác định nhận định đã cho là Đúng hay Sai.',
  },
}

export function isSupportedQuestionType(value: string): value is SupportedQuestionType {
  return (SUPPORTED_QUESTION_TYPES as readonly string[]).includes(value)
}

export function getQuestionTypeLabel(type: string): string {
  if (isSupportedQuestionType(type)) {
    return QUESTION_TYPE_META[type].label
  }
  return type
}

export function getQuestionTypeShortLabel(type: string): string {
  if (isSupportedQuestionType(type)) {
    return QUESTION_TYPE_META[type].shortLabel
  }
  return type
}

/**
 * Chuẩn hóa chuỗi đầu vào cho câu hỏi điền từ:
 * 1. Unicode NFC (tránh sai lệch dấu tổ hợp tiếng Việt NFD/NFC).
 * 2. Đổi khoảng trắng toàn chiều rộng tiếng Nhật (\u3000) thành space thường,
 *    cắt khoảng trắng hai đầu và gộp nhiều khoảng trắng liên tiếp thành 1 khoảng trắng.
 * 3. Khi `caseSensitive = false`, chuyển về chữ thường; giữ nguyên dấu câu & Hiragana/Katakana.
 */
export function normalizeFillBlankAnswer(value: string, caseSensitive: boolean): string {
  const collapsed = value
    .normalize('NFC')
    .replace(/\u3000/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
  return caseSensitive ? collapsed : collapsed.toLowerCase()
}

export interface FillBlankEvaluationResult {
  isCorrect: boolean
  matchedOptionId: string | null
}

export function evaluateFillBlankAnswer(
  submittedText: string,
  acceptedOptions: ReadonlyArray<{ id: string; text: string; isCorrect?: boolean }>,
  caseSensitive: boolean,
): FillBlankEvaluationResult {
  const normalizedInput = normalizeFillBlankAnswer(submittedText, caseSensitive)
  if (normalizedInput.length === 0) {
    return { isCorrect: false, matchedOptionId: null }
  }

  for (const option of acceptedOptions) {
    if (option.isCorrect === false) continue
    const normalizedAccepted = normalizeFillBlankAnswer(option.text, caseSensitive)
    if (normalizedAccepted.length > 0 && normalizedAccepted === normalizedInput) {
      return { isCorrect: true, matchedOptionId: option.id }
    }
  }

  return { isCorrect: false, matchedOptionId: null }
}

/**
 * Chấm điểm câu Chọn nhiều đáp án đúng theo quy tắc đúng tuyệt đối (all-or-nothing):
 * tập phương án người học chọn phải khớp chính xác 100% tập các phương án `isCorrect === true`.
 */
export function evaluateMultipleChoiceAnswer(
  selectedOptionIds: readonly string[],
  options: ReadonlyArray<{ id: string; isCorrect: boolean }>,
): boolean {
  const correctIds = new Set<string>()
  for (const option of options) {
    if (option.isCorrect) {
      correctIds.add(option.id)
    }
  }
  if (correctIds.size === 0) {
    return false
  }

  const selectedSet = new Set(selectedOptionIds)
  if (selectedSet.size !== correctIds.size) {
    return false
  }

  for (const selectedId of selectedSet) {
    if (!correctIds.has(selectedId)) {
      return false
    }
  }

  return true
}

/**
 * Kiểm tra một câu hỏi có đủ điều kiện hợp lệ để đưa vào phiên luyện tập cho cả 4 dạng bài hay không.
 */
export function isValidPracticeQuestion(question: {
  type: string
  options: ReadonlyArray<{ text?: string; isCorrect: boolean }>
}): boolean {
  if (!isSupportedQuestionType(question.type)) {
    return false
  }

  const optionCount = question.options.length
  let correctCount = 0
  let nonEmptyCorrectCount = 0
  for (const option of question.options) {
    if (option.isCorrect) {
      correctCount += 1
      if (option.text === undefined || option.text.trim().length > 0) {
        nonEmptyCorrectCount += 1
      }
    }
  }

  switch (question.type) {
    case 'SINGLE_CHOICE':
      return (
        optionCount >= MIN_OPTIONS_PER_QUESTION &&
        optionCount <= MAX_OPTIONS_PER_QUESTION &&
        correctCount === 1
      )

    case 'MULTIPLE_CHOICE':
      return (
        optionCount >= MIN_OPTIONS_PER_QUESTION &&
        optionCount <= MAX_OPTIONS_PER_QUESTION &&
        correctCount >= MIN_MULTIPLE_CHOICE_CORRECT
      )

    case 'TRUE_FALSE':
      return optionCount === TRUE_FALSE_OPTION_COUNT && correctCount === 1

    case 'FILL_BLANK':
      return (
        correctCount >= MIN_FILL_BLANK_ANSWERS &&
        correctCount <= MAX_FILL_BLANK_ANSWERS &&
        nonEmptyCorrectCount === correctCount
      )
  }
}
