import {
  FILL_BLANK_ANSWER_MAX_LENGTH,
  MAX_FILL_BLANK_ANSWERS,
  MIN_FILL_BLANK_ANSWERS,
  MIN_MULTIPLE_CHOICE_CORRECT,
  TRUE_FALSE_DEFAULT_TEXTS,
  TRUE_FALSE_OPTION_COUNT,
  normalizeFillBlankAnswer,
  type SupportedQuestionType,
} from '@/lib/question-types'
import { isValidImageUrl } from '@/lib/quiz-json-schema'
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
  type: SupportedQuestionType
  caseSensitive: boolean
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
  type?: SupportedQuestionType
  caseSensitive?: boolean
  imageUrl?: string | null
  explanationImageUrl?: string | null
  options: ReadonlyArray<EditableOption>
}

let draftOptionKeyCounter = 0

function nextDraftOptionKey(prefix = 'draft-option'): string {
  draftOptionKeyCounter += 1
  return `${prefix}-${draftOptionKeyCounter}`
}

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
export function createEmptyOptionDraft(
  clientKey?: string,
  options: { isCorrect?: boolean } = {},
): QuestionOptionDraft {
  return {
    clientKey: clientKey ?? nextDraftOptionKey(),
    id: null,
    text: '',
    isCorrect: options.isCorrect ?? false,
    explanation: '',
  }
}

/**
 * Creates an empty draft for adding a new question of any supported type.
 */
export function createEmptyQuestionDraft(
  optionCount = 4,
  type: SupportedQuestionType = 'SINGLE_CHOICE',
): QuestionDraft {
  if (type === 'TRUE_FALSE') {
    return {
      type: 'TRUE_FALSE',
      caseSensitive: false,
      content: '',
      hint: '',
      explanation: '',
      imageUrl: null,
      explanationImageUrl: null,
      options: [
        {
          clientKey: nextDraftOptionKey('tf-true'),
          id: null,
          text: TRUE_FALSE_DEFAULT_TEXTS.trueLabel,
          isCorrect: false,
          explanation: '',
        },
        {
          clientKey: nextDraftOptionKey('tf-false'),
          id: null,
          text: TRUE_FALSE_DEFAULT_TEXTS.falseLabel,
          isCorrect: false,
          explanation: '',
        },
      ],
    }
  }

  if (type === 'FILL_BLANK') {
    return {
      type: 'FILL_BLANK',
      caseSensitive: false,
      content: '',
      hint: '',
      explanation: '',
      imageUrl: null,
      explanationImageUrl: null,
      options: [
        {
          clientKey: nextDraftOptionKey('fill-answer'),
          id: null,
          text: '',
          isCorrect: true,
          explanation: '',
        },
      ],
    }
  }

  const safeCount = Number.isFinite(optionCount)
    ? Math.max(
        MIN_OPTIONS_PER_QUESTION,
        Math.min(MAX_OPTIONS_PER_QUESTION, Math.trunc(optionCount)),
      )
    : 4

  return {
    type,
    caseSensitive: false,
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
 * Converts a QuestionDraft smoothly to another QuestionType while preserving user text where sensible.
 */
export function convertQuestionDraftType(
  draft: QuestionDraft,
  nextType: SupportedQuestionType,
): QuestionDraft {
  if (draft.type === nextType) {
    return draft
  }

  if (nextType === 'TRUE_FALSE') {
    return {
      ...draft,
      type: 'TRUE_FALSE',
      caseSensitive: false,
      options: [
        {
          clientKey: nextDraftOptionKey('tf-true'),
          id: null,
          text: TRUE_FALSE_DEFAULT_TEXTS.trueLabel,
          isCorrect: false,
          explanation: '',
        },
        {
          clientKey: nextDraftOptionKey('tf-false'),
          id: null,
          text: TRUE_FALSE_DEFAULT_TEXTS.falseLabel,
          isCorrect: false,
          explanation: '',
        },
      ],
    }
  }

  if (nextType === 'FILL_BLANK') {
    const seedTexts = draft.options
      .filter((opt) => opt.isCorrect && opt.text.trim().length > 0)
      .slice(0, MAX_FILL_BLANK_ANSWERS)

    const nextOptions: QuestionOptionDraft[] =
      seedTexts.length > 0
        ? seedTexts.map((opt) => ({
            clientKey: nextDraftOptionKey('fill-answer'),
            id: null,
            text: opt.text,
            isCorrect: true,
            explanation: '',
          }))
        : [createEmptyOptionDraft(undefined, { isCorrect: true })]

    return {
      ...draft,
      type: 'FILL_BLANK',
      caseSensitive: draft.caseSensitive,
      options: nextOptions,
    }
  }

  // Target is SINGLE_CHOICE or MULTIPLE_CHOICE
  if (draft.type === 'SINGLE_CHOICE' || draft.type === 'MULTIPLE_CHOICE') {
    let keptFirstCorrect = false
    const nextOptions = draft.options.map((opt) => {
      if (nextType === 'SINGLE_CHOICE') {
        if (opt.isCorrect && !keptFirstCorrect) {
          keptFirstCorrect = true
          return { ...opt }
        }
        return { ...opt, isCorrect: false }
      }
      return { ...opt }
    })

    return {
      ...draft,
      type: nextType,
      caseSensitive: false,
      options: nextOptions,
    }
  }

  // Converting from TRUE_FALSE or FILL_BLANK into SINGLE_CHOICE / MULTIPLE_CHOICE
  const preservedOptions: QuestionOptionDraft[] = draft.options
    .filter((opt) => opt.text.trim().length > 0)
    .slice(0, MAX_OPTIONS_PER_QUESTION)
    .map((opt, index) => ({
      clientKey: nextDraftOptionKey(),
      id: null,
      text: opt.text,
      isCorrect: nextType === 'SINGLE_CHOICE' ? index === 0 && opt.isCorrect : opt.isCorrect,
      explanation: opt.explanation,
    }))

  while (preservedOptions.length < 4) {
    preservedOptions.push(createEmptyOptionDraft())
  }

  return {
    ...draft,
    type: nextType,
    caseSensitive: false,
    options: preservedOptions,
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
    type: question.type ?? 'SINGLE_CHOICE',
    caseSensitive: Boolean(question.caseSensitive),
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
  if (initial.type !== current.type) {
    return true
  }
  if (initial.type === 'FILL_BLANK' && initial.caseSensitive !== current.caseSensitive) {
    return true
  }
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
  const isFillBlank = draft.type === 'FILL_BLANK'

  return {
    type: draft.type,
    caseSensitive: isFillBlank ? draft.caseSensitive : false,
    content: draft.content,
    hint: draft.hint,
    explanation: draft.explanation,
    imageUrl: normalizedImageUrl.length > 0 ? normalizedImageUrl : null,
    explanationImageUrl:
      normalizedExplanationImageUrl.length > 0 ? normalizedExplanationImageUrl : null,
    options: draft.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
      isCorrect: isFillBlank ? true : opt.isCorrect,
      explanation: isFillBlank ? null : opt.explanation,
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

  const correctCount = draft.options.filter((opt) => opt.isCorrect).length
  const optionCount = draft.options.length

  if (draft.type === 'SINGLE_CHOICE') {
    if (optionCount < MIN_OPTIONS_PER_QUESTION) {
      errors.options = `Mỗi câu hỏi cần tối thiểu ${MIN_OPTIONS_PER_QUESTION} phương án.`
    } else if (optionCount > MAX_OPTIONS_PER_QUESTION) {
      errors.options = `Mỗi câu hỏi tối đa ${MAX_OPTIONS_PER_QUESTION} phương án.`
    } else if (correctCount !== 1) {
      errors.options = 'Câu hỏi trắc nghiệm 1 đáp án phải chọn đúng 1 đáp án đúng.'
    }
  } else if (draft.type === 'MULTIPLE_CHOICE') {
    if (optionCount < MIN_OPTIONS_PER_QUESTION) {
      errors.options = `Mỗi câu hỏi cần tối thiểu ${MIN_OPTIONS_PER_QUESTION} phương án.`
    } else if (optionCount > MAX_OPTIONS_PER_QUESTION) {
      errors.options = `Mỗi câu hỏi tối đa ${MAX_OPTIONS_PER_QUESTION} phương án.`
    } else if (correctCount < MIN_MULTIPLE_CHOICE_CORRECT) {
      errors.options = `Câu hỏi nhiều đáp án phải chọn ít nhất ${MIN_MULTIPLE_CHOICE_CORRECT} đáp án đúng.`
    }
  } else if (draft.type === 'TRUE_FALSE') {
    if (optionCount !== TRUE_FALSE_OPTION_COUNT) {
      errors.options = `Câu hỏi Đúng / Sai phải có đúng ${TRUE_FALSE_OPTION_COUNT} phương án.`
    } else if (correctCount !== 1) {
      errors.options = 'Câu hỏi Đúng / Sai phải chọn đúng 1 đáp án đúng.'
    }
  } else if (draft.type === 'FILL_BLANK') {
    if (optionCount < MIN_FILL_BLANK_ANSWERS) {
      errors.options = `Câu hỏi điền từ cần ít nhất ${MIN_FILL_BLANK_ANSWERS} đáp án được chấp nhận.`
    } else if (optionCount > MAX_FILL_BLANK_ANSWERS) {
      errors.options = `Câu hỏi điền từ tối đa ${MAX_FILL_BLANK_ANSWERS} đáp án được chấp nhận.`
    }
  }

  const seenFillBlankKeys = new Set<string>()
  for (const opt of draft.options) {
    const optError: QuestionOptionValidationError = {}
    const trimmedText = opt.text.trim()
    if (trimmedText.length === 0) {
      optError.text =
        draft.type === 'FILL_BLANK'
          ? 'Đáp án chấp nhận không được để trống.'
          : 'Nội dung phương án không được để trống.'
    } else if (draft.type === 'FILL_BLANK' && trimmedText.length > FILL_BLANK_ANSWER_MAX_LENGTH) {
      optError.text = `Đáp án điền từ tối đa ${FILL_BLANK_ANSWER_MAX_LENGTH} ký tự.`
    } else if (trimmedText.length > OPTION_TEXT_MAX_LENGTH) {
      optError.text = `Nội dung phương án tối đa ${OPTION_TEXT_MAX_LENGTH} ký tự.`
    } else if (draft.type === 'FILL_BLANK') {
      const key = normalizeFillBlankAnswer(trimmedText, draft.caseSensitive)
      if (seenFillBlankKeys.has(key)) {
        optError.text = 'Đáp án này bị trùng với một đáp án chấp nhận khác sau khi chuẩn hóa.'
      } else {
        seenFillBlankKeys.add(key)
      }
    }

    if (
      draft.type !== 'FILL_BLANK' &&
      opt.explanation.trim().length > OPTION_EXPLANATION_MAX_LENGTH
    ) {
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
