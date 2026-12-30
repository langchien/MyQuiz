import {
  IMAGE_URL_MAX_LENGTH,
  MAX_OPTIONS_PER_QUESTION,
  MIN_OPTIONS_PER_QUESTION,
  OPTION_EXPLANATION_MAX_LENGTH,
  OPTION_TEXT_MAX_LENGTH,
  QUESTION_CONTENT_MAX_LENGTH,
  QUESTION_EXPLANATION_MAX_LENGTH,
  QUESTION_HINT_MAX_LENGTH,
  type EditableOption,
  type EditableQuestion,
  type QuestionPayloadInput,
} from './schemas'
import { isValidImageUrl } from '@/lib/quiz-json-schema'

export interface QuestionOptionDraft {
  /** Stable React key for option rows across edits and reorders */
  clientKey: string
  /** Existing QuestionOption UUID in DB, or null for newly added options */
  id: string | null
  text: string
  isCorrect: boolean
  explanation: string
}

export interface QuestionDraft {
  content: string
  hint: string
  explanation: string
  imageUrl: string | null
  explanationImageUrl: string | null
  options: QuestionOptionDraft[]
}

export interface QuestionOptionValidationError {
  text?: string
  explanation?: string
}

export interface QuestionDraftValidationErrors {
  content?: string
  hint?: string
  explanation?: string
  imageUrl?: string
  explanationImageUrl?: string
  options?: string
  optionErrors: Record<string, QuestionOptionValidationError>
}

export type DraftSourceQuestion = Pick<EditableQuestion, 'content' | 'hint' | 'explanation'> & {
  imageUrl?: string | null
  explanationImageUrl?: string | null
  options: ReadonlyArray<EditableOption>
}

let draftOptionKeyCounter = 0

/**
 * Pure helper to move an element from `fromIndex` to `toIndex`.
 * Clamps `toIndex` into `[0, items.length - 1]` and never mutates the input array.
 */
export function moveItemToIndex<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (items.length <= 1) {
    return [...items]
  }
  if (!Number.isInteger(fromIndex) || fromIndex < 0 || fromIndex >= items.length) {
    return [...items]
  }
  if (!Number.isFinite(toIndex)) {
    return [...items]
  }

  const clampedTarget = Math.max(0, Math.min(items.length - 1, Math.trunc(toIndex)))
  if (clampedTarget === fromIndex) {
    return [...items]
  }

  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(clampedTarget, 0, moved!)
  return next
}

/**
 * Creates a blank option draft with a unique clientKey for adding new options in the editor.
 */
export function createEmptyOptionDraft(clientKey?: string): QuestionOptionDraft {
  draftOptionKeyCounter += 1
  return {
    clientKey: clientKey ?? `draft-option-${draftOptionKeyCounter}`,
    id: null,
    text: '',
    isCorrect: false,
    explanation: '',
  }
}

/**
 * Creates an empty draft for adding a new question.
 * Leaves `isCorrect` unchecked on all options so the user explicitly chooses the right answer.
 */
export function createEmptyQuestionDraft(optionCount = 4): QuestionDraft {
  const safeCount = Number.isFinite(optionCount)
    ? Math.max(
        MIN_OPTIONS_PER_QUESTION,
        Math.min(MAX_OPTIONS_PER_QUESTION, Math.trunc(optionCount)),
      )
    : 4

  return {
    content: '',
    hint: '',
    explanation: '',
    imageUrl: null,
    explanationImageUrl: null,
    options: Array.from({ length: safeCount }, (_, index) => ({
      clientKey: `new-option-${index + 1}`,
      id: null,
      text: '',
      isCorrect: false,
      explanation: '',
    })),
  }
}

/**
 * Converts an EditableQuestion or PracticeQuestion into an editable form draft.
 * Sorts options by canonical DB position so QuickEdit during shuffled practice preserves DB order.
 */
export function questionToDraft(question: DraftSourceQuestion): QuestionDraft {
  const orderedOptions = [...question.options].sort(
    (a, b) => a.position - b.position || a.id.localeCompare(b.id),
  )

  return {
    content: question.content,
    hint: question.hint ?? '',
    explanation: question.explanation ?? '',
    imageUrl: question.imageUrl ?? null,
    explanationImageUrl: question.explanationImageUrl ?? null,
    options: orderedOptions.map((opt) => ({
      clientKey: opt.id,
      id: opt.id,
      text: opt.text,
      isCorrect: opt.isCorrect,
      explanation: opt.explanation ?? '',
    })),
  }
}

/**
 * Compares two drafts after trimming whitespace to determine if there are unsaved changes.
 */
export function isQuestionDraftDirty(initial: QuestionDraft, current: QuestionDraft): boolean {
  if (initial.content.trim() !== current.content.trim()) {
    return true
  }
  if (initial.hint.trim() !== current.hint.trim()) {
    return true
  }
  if (initial.explanation.trim() !== current.explanation.trim()) {
    return true
  }
  if ((initial.imageUrl ?? '').trim() !== (current.imageUrl ?? '').trim()) {
    return true
  }
  if ((initial.explanationImageUrl ?? '').trim() !== (current.explanationImageUrl ?? '').trim()) {
    return true
  }
  if (initial.options.length !== current.options.length) {
    return true
  }

  for (let i = 0; i < initial.options.length; i += 1) {
    const a = initial.options[i]!
    const b = current.options[i]!
    if (a.id !== b.id) return true
    if (a.text.trim() !== b.text.trim()) return true
    if (a.isCorrect !== b.isCorrect) return true
    if (a.explanation.trim() !== b.explanation.trim()) return true
  }

  return false
}

/**
 * Converts a form draft into the payload expected by `createQuestionAction` / `updateQuestionAction`.
 */
export function draftToQuestionPayload(draft: QuestionDraft): QuestionPayloadInput {
  const normalizedImageUrl = draft.imageUrl?.trim() ?? ''
  const normalizedExplanationImageUrl = draft.explanationImageUrl?.trim() ?? ''

  return {
    content: draft.content,
    hint: draft.hint,
    explanation: draft.explanation,
    imageUrl: normalizedImageUrl.length > 0 ? normalizedImageUrl : null,
    explanationImageUrl:
      normalizedExplanationImageUrl.length > 0 ? normalizedExplanationImageUrl : null,
    options: draft.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
      isCorrect: opt.isCorrect,
      explanation: opt.explanation,
    })),
  }
}

/**
 * Performs client-side field-level validation matching the server Zod schema rules.
 */
export function validateQuestionDraftClient(draft: QuestionDraft): QuestionDraftValidationErrors {
  const errors: QuestionDraftValidationErrors = {
    optionErrors: {},
  }

  const trimmedContent = draft.content.trim()
  if (trimmedContent.length === 0) {
    errors.content = 'Nội dung câu hỏi không được để trống.'
  } else if (trimmedContent.length > QUESTION_CONTENT_MAX_LENGTH) {
    errors.content = `Nội dung câu hỏi tối đa ${QUESTION_CONTENT_MAX_LENGTH} ký tự.`
  }

  if (draft.hint.trim().length > QUESTION_HINT_MAX_LENGTH) {
    errors.hint = `Gợi ý tối đa ${QUESTION_HINT_MAX_LENGTH} ký tự.`
  }

  if (draft.explanation.trim().length > QUESTION_EXPLANATION_MAX_LENGTH) {
    errors.explanation = `Giải thích chung tối đa ${QUESTION_EXPLANATION_MAX_LENGTH} ký tự.`
  }

  const trimmedImageUrl = draft.imageUrl?.trim() ?? ''
  if (trimmedImageUrl.length > IMAGE_URL_MAX_LENGTH) {
    errors.imageUrl = `Đường dẫn ảnh câu hỏi tối đa ${IMAGE_URL_MAX_LENGTH} ký tự.`
  } else if (trimmedImageUrl.length > 0 && !isValidImageUrl(trimmedImageUrl)) {
    errors.imageUrl =
      'Đường dẫn ảnh câu hỏi không hợp lệ (chỉ chấp nhận ảnh tải lên hoặc liên kết http(s)://).'
  }

  const trimmedExplanationImageUrl = draft.explanationImageUrl?.trim() ?? ''
  if (trimmedExplanationImageUrl.length > IMAGE_URL_MAX_LENGTH) {
    errors.explanationImageUrl = `Đường dẫn ảnh giải thích tối đa ${IMAGE_URL_MAX_LENGTH} ký tự.`
  } else if (
    trimmedExplanationImageUrl.length > 0 &&
    !isValidImageUrl(trimmedExplanationImageUrl)
  ) {
    errors.explanationImageUrl =
      'Đường dẫn ảnh giải thích không hợp lệ (chỉ chấp nhận ảnh tải lên hoặc liên kết http(s)://).'
  }

  if (draft.options.length < MIN_OPTIONS_PER_QUESTION) {
    errors.options = `Mỗi câu hỏi cần tối thiểu ${MIN_OPTIONS_PER_QUESTION} phương án.`
  } else if (draft.options.length > MAX_OPTIONS_PER_QUESTION) {
    errors.options = `Mỗi câu hỏi tối đa ${MAX_OPTIONS_PER_QUESTION} phương án.`
  } else {
    const correctCount = draft.options.filter((opt) => opt.isCorrect).length
    if (correctCount !== 1) {
      errors.options = 'Câu hỏi trắc nghiệm 1 đáp án phải chọn đúng 1 đáp án đúng.'
    }
  }

  for (const opt of draft.options) {
    const optError: QuestionOptionValidationError = {}
    const trimmedText = opt.text.trim()
    if (trimmedText.length === 0) {
      optError.text = 'Nội dung phương án không được để trống.'
    } else if (trimmedText.length > OPTION_TEXT_MAX_LENGTH) {
      optError.text = `Nội dung phương án tối đa ${OPTION_TEXT_MAX_LENGTH} ký tự.`
    }

    if (opt.explanation.trim().length > OPTION_EXPLANATION_MAX_LENGTH) {
      optError.explanation = `Giải thích phương án tối đa ${OPTION_EXPLANATION_MAX_LENGTH} ký tự.`
    }

    if (optError.text || optError.explanation) {
      errors.optionErrors[opt.clientKey] = optError
    }
  }

  return errors
}

export function hasQuestionDraftErrors(errors: QuestionDraftValidationErrors): boolean {
  return Boolean(
    errors.content ||
    errors.hint ||
    errors.explanation ||
    errors.imageUrl ||
    errors.explanationImageUrl ||
    errors.options ||
    Object.keys(errors.optionErrors).length > 0,
  )
}
