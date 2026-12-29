import { z } from 'zod'

export const SUPPORTED_QUESTION_TYPES = ['SINGLE_CHOICE'] as const

export type SupportedQuestionType = (typeof SUPPORTED_QUESTION_TYPES)[number]

export const MIN_OPTIONS_PER_QUESTION = 2
export const MAX_OPTIONS_PER_QUESTION = 8
export const STANDARD_OPTIONS_PER_QUESTION = 4

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const INTERNAL_UPLOAD_PATH_REGEX = /^\/api\/uploads\/[^\s?#]+$/

export type QuizImportIssueSeverity = 'error' | 'warning'

export type QuizImportIssueCode =
  | 'EMPTY_INPUT'
  | 'INVALID_JSON'
  | 'INVALID_ROOT_TYPE'
  | 'MISSING_TITLE'
  | 'INVALID_DESCRIPTION'
  | 'MISSING_QUESTIONS'
  | 'EMPTY_QUESTIONS'
  | 'INVALID_QUESTION_ITEM'
  | 'MISSING_QUESTION_CONTENT'
  | 'UNSUPPORTED_QUESTION_TYPE'
  | 'INVALID_FIELD_TYPE'
  | 'MISSING_OPTIONS'
  | 'TOO_FEW_OPTIONS'
  | 'TOO_MANY_OPTIONS'
  | 'INVALID_OPTION_ITEM'
  | 'MISSING_OPTION_TEXT'
  | 'INVALID_OPTION_IS_CORRECT'
  | 'MISSING_CORRECT_OPTION'
  | 'MULTIPLE_CORRECT_OPTIONS'
  | 'DUPLICATE_QUESTION_ID'
  | 'INVALID_QUESTION_ID'
  | 'NON_STANDARD_OPTION_COUNT'
  | 'DUPLICATE_OPTION_TEXT'
  | 'MISSING_HINT'
  | 'MISSING_OPTION_EXPLANATION'
  | 'INVALID_IMAGE_URL'

export interface QuizImportIssue {
  severity: QuizImportIssueSeverity
  code: QuizImportIssueCode
  message: string
  /** 1-based question index for direct UI display */
  questionNumber?: number
  /** 1-based option index for direct UI display */
  optionNumber?: number
  field?: string
}

export const normalizedOptionSchema = z.object({
  text: z.string().min(1),
  isCorrect: z.boolean(),
  explanation: z.string().nullable(),
})

export const normalizedQuestionSchema = z
  .object({
    id: z.string().regex(UUID_REGEX).nullable(),
    type: z.enum(SUPPORTED_QUESTION_TYPES),
    content: z.string().min(1),
    hint: z.string().nullable(),
    explanation: z.string().nullable(),
    imageUrl: z.string().nullable(),
    explanationImageUrl: z.string().nullable(),
    options: z
      .array(normalizedOptionSchema)
      .min(MIN_OPTIONS_PER_QUESTION)
      .max(MAX_OPTIONS_PER_QUESTION),
  })
  .superRefine((question, ctx) => {
    if (question.type === 'SINGLE_CHOICE') {
      const correctCount = question.options.filter((opt) => opt.isCorrect).length
      if (correctCount !== 1) {
        ctx.addIssue({
          code: 'custom',
          message: 'Câu hỏi SINGLE_CHOICE phải có đúng 1 đáp án đúng.',
          path: ['options'],
        })
      }
    }
  })

export const normalizedQuizImportSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable(),
  questions: z.array(normalizedQuestionSchema).min(1),
})

export type NormalizedOptionImport = z.infer<typeof normalizedOptionSchema>
export type NormalizedQuestionImport = z.infer<typeof normalizedQuestionSchema>
export type NormalizedQuizImport = z.infer<typeof normalizedQuizImportSchema>

export interface QuizImportValidationSummary {
  totalQuestions: number
  validQuestions: number
  errorCount: number
  warningCount: number
}

export interface QuizImportValidationResult {
  valid: boolean
  errors: QuizImportIssue[]
  warnings: QuizImportIssue[]
  data: NormalizedQuizImport | null
  summary: QuizImportValidationSummary
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

export function isValidImageUrl(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.length === 0) return false

  if (INTERNAL_UPLOAD_PATH_REGEX.test(trimmed)) {
    return !trimmed.includes('..')
  }

  try {
    const parsed = new URL(trimmed)
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0
    )
  } catch {
    return false
  }
}

/**
 * Strips surrounding Markdown code fences (e.g. ```json ... ```) commonly
 * included when copying answers from Gemini. Does not touch code fences nested
 * inside JSON string values when the input already starts with `{` or `[`.
 */
export function stripJsonCodeFence(raw: string): string {
  const cleaned = raw.replace(/^\uFEFF/, '').trim()
  if (cleaned.length === 0) return ''

  const wrappedFence = cleaned.match(/^```(?:json)?[ \t]*\r?\n([\s\S]*)\r?\n?```$/i)
  if (wrappedFence?.[1] !== undefined) {
    return wrappedFence[1].trim()
  }

  if (!cleaned.startsWith('{') && !cleaned.startsWith('[')) {
    const embeddedJsonFence = cleaned.match(/```json[ \t]*\r?\n([\s\S]*?)\r?\n```(?=\s|$)/i)
    if (embeddedJsonFence?.[1] !== undefined) {
      return embeddedJsonFence[1].trim()
    }

    const embeddedGenericFence = cleaned.match(/```[ \t]*\r?\n([\s\S]*?)\r?\n```(?=\s|$)/)
    if (embeddedGenericFence?.[1] !== undefined) {
      return embeddedGenericFence[1].trim()
    }
  }

  return cleaned
}

function buildResult(
  errors: QuizImportIssue[],
  warnings: QuizImportIssue[],
  data: NormalizedQuizImport | null,
  totalQuestions: number,
  validQuestions: number,
): QuizImportValidationResult {
  return {
    valid: errors.length === 0 && data !== null,
    errors,
    warnings,
    data: errors.length === 0 ? data : null,
    summary: {
      totalQuestions,
      validQuestions,
      errorCount: errors.length,
      warningCount: warnings.length,
    },
  }
}

const rawRootSchema = z.record(z.string(), z.unknown())

function validateOptionalImageField(
  rawValue: unknown,
  field: 'imageUrl' | 'explanationImageUrl',
  questionNumber: number,
  warnings: QuizImportIssue[],
): string | null {
  if (rawValue === undefined || rawValue === null) {
    return null
  }
  if (typeof rawValue !== 'string') {
    warnings.push({
      severity: 'warning',
      code: 'INVALID_IMAGE_URL',
      questionNumber,
      field,
      message: `Câu ${questionNumber}: Trường "${field}" không phải chuỗi URL hợp lệ và sẽ được bỏ qua.`,
    })
    return null
  }
  const trimmed = rawValue.trim()
  if (trimmed.length === 0) {
    return null
  }
  if (!isValidImageUrl(trimmed)) {
    warnings.push({
      severity: 'warning',
      code: 'INVALID_IMAGE_URL',
      questionNumber,
      field,
      message: `Câu ${questionNumber}: Đường dẫn ảnh "${field}" không hợp lệ (chỉ chấp nhận http(s):// hoặc /api/uploads/...) và sẽ được bỏ qua.`,
    })
    return null
  }
  return trimmed
}

export function validateQuizImportJson(rawInput: string): QuizImportValidationResult {
  const errors: QuizImportIssue[] = []
  const warnings: QuizImportIssue[] = []

  const jsonText = stripJsonCodeFence(rawInput)
  if (jsonText.length === 0) {
    errors.push({
      severity: 'error',
      code: 'EMPTY_INPUT',
      message: 'Nội dung JSON đang trống. Hãy dán mã JSON hoặc tải file .json lên.',
    })
    return buildResult(errors, warnings, null, 0, 0)
  }

  let parsedUnknown: unknown
  try {
    parsedUnknown = JSON.parse(jsonText)
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Cú pháp JSON không hợp lệ.'
    errors.push({
      severity: 'error',
      code: 'INVALID_JSON',
      message: `Không thể đọc JSON do lỗi cú pháp: ${detail}`,
    })
    return buildResult(errors, warnings, null, 0, 0)
  }

  const rootParsed = rawRootSchema.safeParse(parsedUnknown)
  if (!rootParsed.success) {
    errors.push({
      severity: 'error',
      code: 'INVALID_ROOT_TYPE',
      message:
        'Dữ liệu gốc phải là một JSON Object có dạng { "title": "...", "questions": [...] }.',
    })
    return buildResult(errors, warnings, null, 0, 0)
  }

  const root = rootParsed.data

  // 1. Validate title (required blocking)
  let normalizedTitle = ''
  if (typeof root.title !== 'string' || root.title.trim().length === 0) {
    errors.push({
      severity: 'error',
      code: 'MISSING_TITLE',
      field: 'title',
      message: 'Thiếu trường bắt buộc "title" (tên bộ đề) hoặc tên bộ đề đang để trống.',
    })
  } else {
    normalizedTitle = root.title.trim()
  }

  // 2. Validate description (optional)
  let normalizedDescription: string | null = null
  if (root.description !== undefined && root.description !== null) {
    if (typeof root.description !== 'string') {
      errors.push({
        severity: 'error',
        code: 'INVALID_DESCRIPTION',
        field: 'description',
        message: 'Trường "description" phải là chuỗi văn bản hoặc null.',
      })
    } else {
      const trimmedDesc = root.description.trim()
      normalizedDescription = trimmedDesc.length > 0 ? trimmedDesc : null
    }
  }

  // 3. Validate questions array
  if (!Array.isArray(root.questions)) {
    errors.push({
      severity: 'error',
      code: 'MISSING_QUESTIONS',
      field: 'questions',
      message: 'Thiếu trường bắt buộc "questions" dạng mảng danh sách câu hỏi.',
    })
    return buildResult(errors, warnings, null, 0, 0)
  }

  if (root.questions.length === 0) {
    errors.push({
      severity: 'error',
      code: 'EMPTY_QUESTIONS',
      field: 'questions',
      message: 'Danh sách "questions" đang rỗng. Cần ít nhất 1 câu hỏi.',
    })
    return buildResult(errors, warnings, null, 0, 0)
  }

  const normalizedQuestions: NormalizedQuestionImport[] = []
  const seenQuestionIds = new Map<string, number>()
  let validQuestions = 0

  for (let i = 0; i < root.questions.length; i += 1) {
    const questionNumber = i + 1
    const rawQuestion = root.questions[i]
    const errorCountBefore = errors.length

    if (!isPlainObject(rawQuestion)) {
      errors.push({
        severity: 'error',
        code: 'INVALID_QUESTION_ITEM',
        questionNumber,
        message: `Câu ${questionNumber}: Mỗi phần tử trong "questions" phải là một JSON Object.`,
      })
      continue
    }

    // id (optional; invalid UUID -> warning + null; duplicate valid UUID -> error)
    let normalizedId: string | null = null
    if (rawQuestion.id !== undefined && rawQuestion.id !== null) {
      if (typeof rawQuestion.id !== 'string') {
        warnings.push({
          severity: 'warning',
          code: 'INVALID_QUESTION_ID',
          questionNumber,
          field: 'id',
          message: `Câu ${questionNumber}: Trường "id" không phải chuỗi UUID hợp lệ, hệ thống sẽ tự cấp ID mới khi lưu.`,
        })
      } else {
        const trimmedId = rawQuestion.id.trim()
        if (trimmedId.length > 0) {
          if (!isValidUuid(trimmedId)) {
            warnings.push({
              severity: 'warning',
              code: 'INVALID_QUESTION_ID',
              questionNumber,
              field: 'id',
              message: `Câu ${questionNumber}: Mã "id" ("${trimmedId}") không đúng chuẩn UUID, hệ thống sẽ tự cấp UUID mới khi lưu.`,
            })
          } else {
            const canonicalId = trimmedId.toLowerCase()
            const previousQuestionNumber = seenQuestionIds.get(canonicalId)
            if (previousQuestionNumber !== undefined) {
              errors.push({
                severity: 'error',
                code: 'DUPLICATE_QUESTION_ID',
                questionNumber,
                field: 'id',
                message: `Câu ${questionNumber}: Mã "id" bị trùng với Câu ${previousQuestionNumber}.`,
              })
            } else {
              seenQuestionIds.set(canonicalId, questionNumber)
              normalizedId = canonicalId
            }
          }
        }
      }
    }

    // type (defaults to SINGLE_CHOICE when omitted/null/empty)
    let normalizedType: SupportedQuestionType = 'SINGLE_CHOICE'
    if (rawQuestion.type !== undefined && rawQuestion.type !== null) {
      if (typeof rawQuestion.type !== 'string') {
        errors.push({
          severity: 'error',
          code: 'UNSUPPORTED_QUESTION_TYPE',
          questionNumber,
          field: 'type',
          message: `Câu ${questionNumber}: Trường "type" phải là chuỗi (hiện hỗ trợ: ${SUPPORTED_QUESTION_TYPES.join(', ')}).`,
        })
      } else {
        const trimmedType = rawQuestion.type.trim()
        if (trimmedType.length > 0) {
          if ((SUPPORTED_QUESTION_TYPES as readonly string[]).includes(trimmedType)) {
            normalizedType = trimmedType as SupportedQuestionType
          } else {
            errors.push({
              severity: 'error',
              code: 'UNSUPPORTED_QUESTION_TYPE',
              questionNumber,
              field: 'type',
              message: `Câu ${questionNumber}: Loại câu hỏi "${trimmedType}" chưa được hỗ trợ ở phiên bản hiện tại (chỉ hỗ trợ: ${SUPPORTED_QUESTION_TYPES.join(', ')}).`,
            })
          }
        }
      }
    }

    // question content (required)
    let normalizedContent = ''
    if (typeof rawQuestion.question !== 'string' || rawQuestion.question.trim().length === 0) {
      errors.push({
        severity: 'error',
        code: 'MISSING_QUESTION_CONTENT',
        questionNumber,
        field: 'question',
        message: `Câu ${questionNumber}: Thiếu nội dung câu hỏi ("question").`,
      })
    } else {
      normalizedContent = rawQuestion.question.trim()
    }

    // hint (optional -> warning when missing)
    let normalizedHint: string | null = null
    if (rawQuestion.hint === undefined || rawQuestion.hint === null) {
      warnings.push({
        severity: 'warning',
        code: 'MISSING_HINT',
        questionNumber,
        field: 'hint',
        message: `Câu ${questionNumber}: Chưa có gợi ý ("hint"). Bạn vẫn có thể lưu và bổ sung sau.`,
      })
    } else if (typeof rawQuestion.hint !== 'string') {
      errors.push({
        severity: 'error',
        code: 'INVALID_FIELD_TYPE',
        questionNumber,
        field: 'hint',
        message: `Câu ${questionNumber}: Trường "hint" phải là chuỗi văn bản hoặc null.`,
      })
    } else {
      const trimmedHint = rawQuestion.hint.trim()
      if (trimmedHint.length === 0) {
        warnings.push({
          severity: 'warning',
          code: 'MISSING_HINT',
          questionNumber,
          field: 'hint',
          message: `Câu ${questionNumber}: Gợi ý ("hint") đang để trống.`,
        })
      } else {
        normalizedHint = trimmedHint
      }
    }

    // general explanation (optional)
    let normalizedExplanation: string | null = null
    if (rawQuestion.explanation !== undefined && rawQuestion.explanation !== null) {
      if (typeof rawQuestion.explanation !== 'string') {
        errors.push({
          severity: 'error',
          code: 'INVALID_FIELD_TYPE',
          questionNumber,
          field: 'explanation',
          message: `Câu ${questionNumber}: Trường "explanation" phải là chuỗi văn bản hoặc null.`,
        })
      } else {
        const trimmedExp = rawQuestion.explanation.trim()
        normalizedExplanation = trimmedExp.length > 0 ? trimmedExp : null
      }
    }

    // imageUrl & explanationImageUrl (optional; invalid URL -> warning + null)
    const normalizedImageUrl = validateOptionalImageField(
      rawQuestion.imageUrl,
      'imageUrl',
      questionNumber,
      warnings,
    )
    const normalizedExplanationImageUrl = validateOptionalImageField(
      rawQuestion.explanationImageUrl,
      'explanationImageUrl',
      questionNumber,
      warnings,
    )

    // options
    const normalizedOptions: NormalizedOptionImport[] = []
    if (!Array.isArray(rawQuestion.options)) {
      errors.push({
        severity: 'error',
        code: 'MISSING_OPTIONS',
        questionNumber,
        field: 'options',
        message: `Câu ${questionNumber}: Thiếu danh sách phương án ("options").`,
      })
    } else {
      const optionCount = rawQuestion.options.length
      if (optionCount < MIN_OPTIONS_PER_QUESTION) {
        errors.push({
          severity: 'error',
          code: 'TOO_FEW_OPTIONS',
          questionNumber,
          field: 'options',
          message: `Câu ${questionNumber}: Cần ít nhất ${MIN_OPTIONS_PER_QUESTION} phương án trả lời (hiện có ${optionCount}).`,
        })
      } else if (optionCount > MAX_OPTIONS_PER_QUESTION) {
        errors.push({
          severity: 'error',
          code: 'TOO_MANY_OPTIONS',
          questionNumber,
          field: 'options',
          message: `Câu ${questionNumber}: Tối đa ${MAX_OPTIONS_PER_QUESTION} phương án trả lời (hiện có ${optionCount}).`,
        })
      } else if (optionCount !== STANDARD_OPTIONS_PER_QUESTION) {
        warnings.push({
          severity: 'warning',
          code: 'NON_STANDARD_OPTION_COUNT',
          questionNumber,
          field: 'options',
          message: `Câu ${questionNumber}: Có ${optionCount} phương án (khác chuẩn ${STANDARD_OPTIONS_PER_QUESTION} phương án A/B/C/D).`,
        })
      }

      const seenOptionTexts = new Map<string, number>()
      let correctCount = 0
      let hasInvalidOptionStructure = false

      for (let j = 0; j < rawQuestion.options.length; j += 1) {
        const optionNumber = j + 1
        const rawOption = rawQuestion.options[j]

        if (!isPlainObject(rawOption)) {
          hasInvalidOptionStructure = true
          errors.push({
            severity: 'error',
            code: 'INVALID_OPTION_ITEM',
            questionNumber,
            optionNumber,
            field: 'options',
            message: `Câu ${questionNumber}, Phương án ${optionNumber}: Mỗi phương án phải là một JSON Object { "text", "isCorrect", "explanation?" }.`,
          })
          continue
        }

        let optText = ''
        if (typeof rawOption.text !== 'string' || rawOption.text.trim().length === 0) {
          errors.push({
            severity: 'error',
            code: 'MISSING_OPTION_TEXT',
            questionNumber,
            optionNumber,
            field: 'options.text',
            message: `Câu ${questionNumber}, Phương án ${optionNumber}: Thiếu nội dung phương án ("text").`,
          })
        } else {
          optText = rawOption.text.trim()
          const normalizedKey = optText.replace(/\s+/g, ' ').toLowerCase()
          const duplicateAt = seenOptionTexts.get(normalizedKey)
          if (duplicateAt !== undefined) {
            warnings.push({
              severity: 'warning',
              code: 'DUPLICATE_OPTION_TEXT',
              questionNumber,
              optionNumber,
              field: 'options.text',
              message: `Câu ${questionNumber}, Phương án ${optionNumber}: Nội dung bị trùng với Phương án ${duplicateAt}.`,
            })
          } else {
            seenOptionTexts.set(normalizedKey, optionNumber)
          }
        }

        let optIsCorrect = false
        if (typeof rawOption.isCorrect !== 'boolean') {
          hasInvalidOptionStructure = true
          errors.push({
            severity: 'error',
            code: 'INVALID_OPTION_IS_CORRECT',
            questionNumber,
            optionNumber,
            field: 'options.isCorrect',
            message: `Câu ${questionNumber}, Phương án ${optionNumber}: Trường "isCorrect" phải là giá trị boolean (true hoặc false).`,
          })
        } else {
          optIsCorrect = rawOption.isCorrect
          if (optIsCorrect) {
            correctCount += 1
          }
        }

        let optExplanation: string | null = null
        if (rawOption.explanation === undefined || rawOption.explanation === null) {
          warnings.push({
            severity: 'warning',
            code: 'MISSING_OPTION_EXPLANATION',
            questionNumber,
            optionNumber,
            field: 'options.explanation',
            message: `Câu ${questionNumber}, Phương án ${optionNumber}: Thiếu giải thích riêng cho phương án ${optIsCorrect ? 'đúng' : 'này'}.`,
          })
        } else if (typeof rawOption.explanation !== 'string') {
          errors.push({
            severity: 'error',
            code: 'INVALID_FIELD_TYPE',
            questionNumber,
            optionNumber,
            field: 'options.explanation',
            message: `Câu ${questionNumber}, Phương án ${optionNumber}: Trường "explanation" phải là chuỗi văn bản hoặc null.`,
          })
        } else {
          const trimmedOptExp = rawOption.explanation.trim()
          if (trimmedOptExp.length === 0) {
            warnings.push({
              severity: 'warning',
              code: 'MISSING_OPTION_EXPLANATION',
              questionNumber,
              optionNumber,
              field: 'options.explanation',
              message: `Câu ${questionNumber}, Phương án ${optionNumber}: Phần giải thích đang để trống.`,
            })
          } else {
            optExplanation = trimmedOptExp
          }
        }

        normalizedOptions.push({
          text: optText,
          isCorrect: optIsCorrect,
          explanation: optExplanation,
        })
      }

      if (
        normalizedType === 'SINGLE_CHOICE' &&
        optionCount >= MIN_OPTIONS_PER_QUESTION &&
        optionCount <= MAX_OPTIONS_PER_QUESTION &&
        !hasInvalidOptionStructure
      ) {
        if (correctCount === 0) {
          errors.push({
            severity: 'error',
            code: 'MISSING_CORRECT_OPTION',
            questionNumber,
            field: 'options',
            message: `Câu ${questionNumber}: Chưa có phương án nào được đánh dấu "isCorrect": true.`,
          })
        } else if (correctCount > 1) {
          errors.push({
            severity: 'error',
            code: 'MULTIPLE_CORRECT_OPTIONS',
            questionNumber,
            field: 'options',
            message: `Câu ${questionNumber}: Câu hỏi một đáp án (SINGLE_CHOICE) chỉ được có duy nhất 1 phương án đúng (hiện có ${correctCount}).`,
          })
        }
      }
    }

    if (errors.length === errorCountBefore) {
      validQuestions += 1
      normalizedQuestions.push({
        id: normalizedId,
        type: normalizedType,
        content: normalizedContent,
        hint: normalizedHint,
        explanation: normalizedExplanation,
        imageUrl: normalizedImageUrl,
        explanationImageUrl: normalizedExplanationImageUrl,
        options: normalizedOptions,
      })
    }
  }

  if (errors.length > 0) {
    return buildResult(errors, warnings, null, root.questions.length, validQuestions)
  }

  const candidate: NormalizedQuizImport = {
    title: normalizedTitle,
    description: normalizedDescription,
    questions: normalizedQuestions,
  }

  const finalCheck = normalizedQuizImportSchema.safeParse(candidate)
  if (!finalCheck.success) {
    for (const issue of finalCheck.error.issues) {
      errors.push({
        severity: 'error',
        code: 'INVALID_FIELD_TYPE',
        field: issue.path.join('.'),
        message: issue.message,
      })
    }
    return buildResult(errors, warnings, null, root.questions.length, validQuestions)
  }

  return buildResult(errors, warnings, finalCheck.data, root.questions.length, validQuestions)
}
