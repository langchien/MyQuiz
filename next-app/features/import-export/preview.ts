import {
  extractJsonPayload,
  validateQuizImportJson,
  type NormalizedQuestionImport,
  type QuizImportIssue,
} from '@/lib/quiz-json-schema'
import { MAX_TAGS_PER_QUIZ_SET, dedupeTagNames } from '@/lib/tag-utils'
import {
  MAX_IMPORT_FILE_BYTES,
  type PreviewOptionItem,
  type PreviewQuestionItem,
  type PreviewQuestionStatus,
  type QuizImportPreviewReport,
} from './schemas'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function validateImportFileMeta(
  file: {
    name: string
    size: number
    type?: string
  },
  maxBytes: number = MAX_IMPORT_FILE_BYTES,
): { ok: true } | { ok: false; error: string } {
  const lowerName = file.name.trim().toLowerCase()
  const lowerType = (file.type ?? '').trim().toLowerCase()

  const isJsonExt = lowerName.endsWith('.json')
  const isJsonMime = lowerType === 'application/json' || lowerType === 'text/json'

  if (!isJsonExt && !isJsonMime) {
    return {
      ok: false,
      error: `Tệp "${file.name}" không đúng định dạng .json. Vui lòng chọn tệp JSON hợp lệ.`,
    }
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: `Tệp "${file.name}" đang rỗng (0 byte).`,
    }
  }

  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `Tệp "${file.name}" vượt quá giới hạn ${formatMegabytes(maxBytes)} (kích thước hiện tại: ${formatMegabytes(file.size)}).`,
    }
  }

  return { ok: true }
}

function deriveStatus(
  errors: readonly QuizImportIssue[],
  warnings: readonly QuizImportIssue[],
): PreviewQuestionStatus {
  if (errors.length > 0) return 'error'
  if (warnings.length > 0) return 'warning'
  return 'valid'
}

function buildPreviewQuestionFromNormalized(
  question: NormalizedQuestionImport,
  questionNumber: number,
  errors: QuizImportIssue[],
  warnings: QuizImportIssue[],
): PreviewQuestionItem {
  const isFillBlank = question.type === 'FILL_BLANK'

  return {
    questionNumber,
    id: question.id,
    type: question.type,
    content: question.content,
    hint: question.hint,
    explanation: question.explanation,
    imageUrl: question.imageUrl,
    explanationImageUrl: question.explanationImageUrl,
    caseSensitive: question.caseSensitive,
    acceptedAnswers: isFillBlank ? question.options.map((opt) => opt.text) : [],
    options: isFillBlank
      ? []
      : question.options.map((opt, idx) => ({
          optionNumber: idx + 1,
          text: opt.text,
          isCorrect: opt.isCorrect,
          explanation: opt.explanation,
        })),
    status: deriveStatus(errors, warnings),
    errors,
    warnings,
  }
}

function buildPreviewQuestionFromRaw(
  rawQuestion: unknown,
  questionNumber: number,
  errors: QuizImportIssue[],
  warnings: QuizImportIssue[],
): PreviewQuestionItem {
  if (!isPlainObject(rawQuestion)) {
    return {
      questionNumber,
      id: null,
      type: 'SINGLE_CHOICE',
      content: '',
      hint: null,
      explanation: null,
      imageUrl: null,
      explanationImageUrl: null,
      caseSensitive: false,
      acceptedAnswers: [],
      options: [],
      status: deriveStatus(errors, warnings),
      errors,
      warnings,
    }
  }

  const rawType =
    typeof rawQuestion.type === 'string' && rawQuestion.type.trim().length > 0
      ? rawQuestion.type.trim()
      : 'SINGLE_CHOICE'

  const acceptedAnswers: string[] = Array.isArray(rawQuestion.acceptedAnswers)
    ? rawQuestion.acceptedAnswers
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
    : []

  let options: PreviewOptionItem[] = Array.isArray(rawQuestion.options)
    ? rawQuestion.options.map((rawOption, idx) => {
        if (!isPlainObject(rawOption)) {
          return {
            optionNumber: idx + 1,
            text: '',
            isCorrect: null,
            explanation: null,
          }
        }
        return {
          optionNumber: idx + 1,
          text: typeof rawOption.text === 'string' ? rawOption.text.trim() : '',
          isCorrect: typeof rawOption.isCorrect === 'boolean' ? rawOption.isCorrect : null,
          explanation:
            typeof rawOption.explanation === 'string' && rawOption.explanation.trim().length > 0
              ? rawOption.explanation.trim()
              : null,
        }
      })
    : []

  if (
    rawType === 'TRUE_FALSE' &&
    options.length === 0 &&
    typeof rawQuestion.correctAnswer === 'boolean'
  ) {
    options = [
      {
        optionNumber: 1,
        text: 'Đúng',
        isCorrect: rawQuestion.correctAnswer === true,
        explanation: null,
      },
      {
        optionNumber: 2,
        text: 'Sai',
        isCorrect: rawQuestion.correctAnswer === false,
        explanation: null,
      },
    ]
  }

  return {
    questionNumber,
    id:
      typeof rawQuestion.id === 'string' && rawQuestion.id.trim().length > 0
        ? rawQuestion.id.trim()
        : null,
    type: rawType,
    content: typeof rawQuestion.question === 'string' ? rawQuestion.question.trim() : '',
    hint:
      typeof rawQuestion.hint === 'string' && rawQuestion.hint.trim().length > 0
        ? rawQuestion.hint.trim()
        : null,
    explanation:
      typeof rawQuestion.explanation === 'string' && rawQuestion.explanation.trim().length > 0
        ? rawQuestion.explanation.trim()
        : null,
    imageUrl:
      typeof rawQuestion.imageUrl === 'string' && rawQuestion.imageUrl.trim().length > 0
        ? rawQuestion.imageUrl.trim()
        : null,
    explanationImageUrl:
      typeof rawQuestion.explanationImageUrl === 'string' &&
      rawQuestion.explanationImageUrl.trim().length > 0
        ? rawQuestion.explanationImageUrl.trim()
        : null,
    caseSensitive: rawQuestion.caseSensitive === true,
    acceptedAnswers,
    options,
    status: deriveStatus(errors, warnings),
    errors,
    warnings,
  }
}

/**
 * Builds a complete Preview report from raw pasted/uploaded JSON, preserving
 * per-question visibility even when blocking errors prevent saving.
 */
export function buildImportPreview(rawInput: string): QuizImportPreviewReport {
  const extraction = extractJsonPayload(rawInput)
  const validation = validateQuizImportJson(rawInput)

  const rootErrors: QuizImportIssue[] = []
  const rootWarnings: QuizImportIssue[] = []
  const errorsByQuestion = new Map<number, QuizImportIssue[]>()
  const warningsByQuestion = new Map<number, QuizImportIssue[]>()

  for (const issue of validation.errors) {
    if (issue.questionNumber === undefined) {
      rootErrors.push(issue)
    } else {
      const list = errorsByQuestion.get(issue.questionNumber)
      if (list) list.push(issue)
      else errorsByQuestion.set(issue.questionNumber, [issue])
    }
  }

  for (const issue of validation.warnings) {
    if (issue.questionNumber === undefined) {
      rootWarnings.push(issue)
    } else {
      const list = warningsByQuestion.get(issue.questionNumber)
      if (list) list.push(issue)
      else warningsByQuestion.set(issue.questionNumber, [issue])
    }
  }

  // Fast path when validation succeeded: use canonical normalized data directly
  if (validation.valid && validation.data) {
    const questions = validation.data.questions.map((question, idx) => {
      const questionNumber = idx + 1
      return buildPreviewQuestionFromNormalized(
        question,
        questionNumber,
        errorsByQuestion.get(questionNumber) ?? [],
        warningsByQuestion.get(questionNumber) ?? [],
      )
    })

    return {
      validation,
      extraction,
      suggestedTitle: validation.data.title,
      suggestedDescription: validation.data.description ?? '',
      suggestedTags: validation.data.tags,
      rootErrors,
      rootWarnings,
      questions,
    }
  }

  // Best-effort parse so users can inspect valid vs faulty questions inline before fixing
  let suggestedTitle = ''
  let suggestedDescription = ''
  let suggestedTags: string[] = []
  let questions: PreviewQuestionItem[] = []

  if (extraction.jsonText.length > 0) {
    try {
      const parsed: unknown = JSON.parse(extraction.jsonText)
      if (isPlainObject(parsed)) {
        if (typeof parsed.title === 'string') {
          suggestedTitle = parsed.title.trim()
        }
        if (typeof parsed.description === 'string') {
          suggestedDescription = parsed.description.trim()
        }
        if (Array.isArray(parsed.tags)) {
          const stringTags = parsed.tags.filter((item): item is string => typeof item === 'string')
          suggestedTags = dedupeTagNames(stringTags)
            .slice(0, MAX_TAGS_PER_QUIZ_SET)
            .map((item) => item.name)
        }
        if (Array.isArray(parsed.questions)) {
          questions = parsed.questions.map((rawQuestion, idx) => {
            const questionNumber = idx + 1
            return buildPreviewQuestionFromRaw(
              rawQuestion,
              questionNumber,
              errorsByQuestion.get(questionNumber) ?? [],
              warningsByQuestion.get(questionNumber) ?? [],
            )
          })
        }
      }
    } catch {
      // Syntax error already captured in rootErrors by validateQuizImportJson
    }
  }

  return {
    validation,
    extraction,
    suggestedTitle,
    suggestedDescription,
    suggestedTags,
    rootErrors,
    rootWarnings,
    questions,
  }
}
