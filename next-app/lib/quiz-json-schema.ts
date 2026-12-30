import { z } from 'zod'
import {
  FILL_BLANK_ANSWER_MAX_LENGTH,
  MAX_FILL_BLANK_ANSWERS,
  MAX_OPTIONS_PER_QUESTION,
  MIN_FILL_BLANK_ANSWERS,
  MIN_MULTIPLE_CHOICE_CORRECT,
  MIN_OPTIONS_PER_QUESTION,
  STANDARD_OPTIONS_PER_QUESTION,
  SUPPORTED_QUESTION_TYPES,
  TRUE_FALSE_DEFAULT_TEXTS,
  TRUE_FALSE_OPTION_COUNT,
  isSupportedQuestionType,
  normalizeFillBlankAnswer,
  type SupportedQuestionType,
} from './question-types'
import { MAX_TAGS_PER_QUIZ_SET, TAG_NAME_MAX_LENGTH, validateTagName } from './tag-utils'

export {
  FILL_BLANK_ANSWER_MAX_LENGTH,
  MAX_FILL_BLANK_ANSWERS,
  MAX_OPTIONS_PER_QUESTION,
  MIN_FILL_BLANK_ANSWERS,
  MIN_MULTIPLE_CHOICE_CORRECT,
  MIN_OPTIONS_PER_QUESTION,
  STANDARD_OPTIONS_PER_QUESTION,
  SUPPORTED_QUESTION_TYPES,
  TRUE_FALSE_DEFAULT_TEXTS,
  TRUE_FALSE_OPTION_COUNT,
  type SupportedQuestionType,
}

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
  | 'TOO_FEW_CORRECT_OPTIONS'
  | 'ALL_OPTIONS_CORRECT'
  | 'INVALID_TRUE_FALSE_OPTION_COUNT'
  | 'INVALID_CORRECT_ANSWER'
  | 'MISSING_ACCEPTED_ANSWERS'
  | 'EMPTY_ACCEPTED_ANSWERS'
  | 'TOO_MANY_ACCEPTED_ANSWERS'
  | 'INVALID_ACCEPTED_ANSWER_ITEM'
  | 'DUPLICATE_ACCEPTED_ANSWER'
  | 'MISSING_QUESTION_EXPLANATION'
  | 'DUPLICATE_QUESTION_ID'
  | 'INVALID_QUESTION_ID'
  | 'NON_STANDARD_OPTION_COUNT'
  | 'DUPLICATE_OPTION_TEXT'
  | 'MISSING_HINT'
  | 'MISSING_OPTION_EXPLANATION'
  | 'INVALID_IMAGE_URL'
  | 'INVALID_TAGS'

export interface JsonSyntaxErrorDetail {
  line?: number
  column?: number
  position?: number
  snippet?: string
  hint?: string
}

export interface JsonExtractionResult {
  jsonText: string
  hadBom: boolean
  strippedCodeFence: boolean
  strippedSurroundingText: boolean
}

export interface QuizImportIssue {
  severity: QuizImportIssueSeverity
  code: QuizImportIssueCode
  message: string
  /** 1-based question index for direct UI display */
  questionNumber?: number
  /** 1-based option index for direct UI display */
  optionNumber?: number
  field?: string
  location?: JsonSyntaxErrorDetail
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
    caseSensitive: z.boolean().default(false),
    options: z.array(normalizedOptionSchema).min(1).max(MAX_FILL_BLANK_ANSWERS),
  })
  .superRefine((question, ctx) => {
    const correctCount = question.options.filter((opt) => opt.isCorrect).length
    if (question.type === 'SINGLE_CHOICE') {
      if (
        question.options.length < MIN_OPTIONS_PER_QUESTION ||
        question.options.length > MAX_OPTIONS_PER_QUESTION
      ) {
        ctx.addIssue({
          code: 'custom',
          message: `Câu hỏi SINGLE_CHOICE phải có từ ${MIN_OPTIONS_PER_QUESTION} đến ${MAX_OPTIONS_PER_QUESTION} phương án.`,
          path: ['options'],
        })
      } else if (correctCount !== 1) {
        ctx.addIssue({
          code: 'custom',
          message: 'Câu hỏi SINGLE_CHOICE phải có đúng 1 đáp án đúng.',
          path: ['options'],
        })
      }
      return
    }

    if (question.type === 'MULTIPLE_CHOICE') {
      if (
        question.options.length < MIN_OPTIONS_PER_QUESTION ||
        question.options.length > MAX_OPTIONS_PER_QUESTION
      ) {
        ctx.addIssue({
          code: 'custom',
          message: `Câu hỏi MULTIPLE_CHOICE phải có từ ${MIN_OPTIONS_PER_QUESTION} đến ${MAX_OPTIONS_PER_QUESTION} phương án.`,
          path: ['options'],
        })
      } else if (correctCount < MIN_MULTIPLE_CHOICE_CORRECT) {
        ctx.addIssue({
          code: 'custom',
          message: `Câu hỏi MULTIPLE_CHOICE phải có ít nhất ${MIN_MULTIPLE_CHOICE_CORRECT} đáp án đúng.`,
          path: ['options'],
        })
      }
      return
    }

    if (question.type === 'TRUE_FALSE') {
      if (question.options.length !== TRUE_FALSE_OPTION_COUNT) {
        ctx.addIssue({
          code: 'custom',
          message: `Câu hỏi TRUE_FALSE phải có đúng ${TRUE_FALSE_OPTION_COUNT} phương án (Đúng / Sai).`,
          path: ['options'],
        })
      } else if (correctCount !== 1) {
        ctx.addIssue({
          code: 'custom',
          message: 'Câu hỏi TRUE_FALSE phải có đúng 1 đáp án đúng.',
          path: ['options'],
        })
      }
      return
    }

    if (question.type === 'FILL_BLANK') {
      if (
        question.options.length < MIN_FILL_BLANK_ANSWERS ||
        question.options.length > MAX_FILL_BLANK_ANSWERS
      ) {
        ctx.addIssue({
          code: 'custom',
          message: `Câu hỏi FILL_BLANK phải có từ ${MIN_FILL_BLANK_ANSWERS} đến ${MAX_FILL_BLANK_ANSWERS} đáp án được chấp nhận.`,
          path: ['options'],
        })
      } else if (correctCount !== question.options.length) {
        ctx.addIssue({
          code: 'custom',
          message: 'Mọi đáp án chấp nhận của câu hỏi FILL_BLANK phải được đánh dấu đúng.',
          path: ['options'],
        })
      }
    }
  })

export const normalizedQuizImportAllowEmptySchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable(),
  tags: z.array(z.string().min(1).max(TAG_NAME_MAX_LENGTH)).max(MAX_TAGS_PER_QUIZ_SET).default([]),
  questions: z.array(normalizedQuestionSchema),
})

export const normalizedQuizImportSchema = normalizedQuizImportAllowEmptySchema.extend({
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
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return false

  if (INTERNAL_UPLOAD_PATH_REGEX.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.includes('\\')) {
      return false
    }
    const lower = trimmed.toLowerCase()
    return !lower.includes('%2e') && !lower.includes('%2f') && !lower.includes('%5c')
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

function findBalancedJsonObject(text: string, startIndex: number): number {
  let depth = 0
  let inString = false
  let escaped = false

  for (let i = startIndex; i < text.length; i += 1) {
    const ch = text[i]
    if (inString) {
      if (escaped) {
        escaped = false
      } else if (ch === '\\') {
        escaped = true
      } else if (ch === '"') {
        inString = false
      }
      continue
    }

    if (ch === '"') {
      inString = true
    } else if (ch === '{') {
      depth += 1
    } else if (ch === '}') {
      depth -= 1
      if (depth === 0) {
        return i
      }
    }
  }

  return -1
}

function extractFirstValidBalancedObject(text: string): string | null {
  let searchFrom = 0
  let attempts = 0
  let firstCandidate: string | null = null

  while (attempts < 8) {
    const start = text.indexOf('{', searchFrom)
    if (start === -1) break
    attempts += 1

    const end = findBalancedJsonObject(text, start)
    if (end === -1) {
      searchFrom = start + 1
      continue
    }

    const candidate = text.slice(start, end + 1).trim()
    if (firstCandidate === null) {
      firstCandidate = candidate
    }
    try {
      JSON.parse(candidate)
      return candidate
    } catch {
      searchFrom = start + 1
    }
  }

  return firstCandidate
}

function extractEmbeddedCodeFence(
  text: string,
): { content: string; hasSurroundingText: boolean } | null {
  const lines = text.split(/\r?\n/)
  const blocks: Array<{ isJson: boolean; content: string; hasSurroundingText: boolean }> = []

  let i = 0
  while (i < lines.length) {
    const openMatch = lines[i]?.trim().match(/^(`{3,}|~{3,})([a-zA-Z0-9_-]*)$/)
    if (openMatch) {
      const marker = openMatch[1]
      const lang = (openMatch[2] ?? '').toLowerCase()
      const closePattern = new RegExp(`^${marker[0]}{${marker.length},}$`)

      let closeLine = -1
      for (let j = i + 1; j < lines.length; j += 1) {
        if (closePattern.test((lines[j] ?? '').trim())) {
          closeLine = j
          break
        }
      }

      if (closeLine !== -1) {
        const beforeHasText = lines.slice(0, i).some((line) => line.trim().length > 0)
        const afterHasText = lines.slice(closeLine + 1).some((line) => line.trim().length > 0)
        blocks.push({
          isJson: lang === 'json',
          content: lines
            .slice(i + 1, closeLine)
            .join('\n')
            .trim(),
          hasSurroundingText: beforeHasText || afterHasText,
        })
        i = closeLine + 1
        continue
      }
    }
    i += 1
  }

  if (blocks.length === 0) {
    return null
  }

  const preferred = blocks.find((b) => b.isJson) ?? blocks[0]
  return preferred
    ? { content: preferred.content, hasSurroundingText: preferred.hasSurroundingText }
    : null
}

/**
 * Extracts clean JSON text from raw pasted input or uploaded file content.
 * Handles UTF-8 BOM, 3+/4+ backtick or tilde Markdown fences, and intro/outro
 * prose commonly copied from Gemini responses without altering JSON string contents.
 */
export function extractJsonPayload(raw: string): JsonExtractionResult {
  const hadBom = raw.startsWith('\uFEFF')
  const cleaned = (hadBom ? raw.slice(1) : raw).trim()

  if (cleaned.length === 0) {
    return {
      jsonText: '',
      hadBom,
      strippedCodeFence: false,
      strippedSurroundingText: false,
    }
  }

  // 1. Line-based Markdown code fence extraction when input starts with a fence (handles multi-block safely)
  if (cleaned.startsWith('```') || cleaned.startsWith('~~~')) {
    const fenced = extractEmbeddedCodeFence(cleaned)
    if (fenced !== null) {
      return {
        jsonText: fenced.content,
        hadBom,
        strippedCodeFence: true,
        strippedSurroundingText: fenced.hasSurroundingText,
      }
    }

    // Fallback for single-line/no-trailing-newline closing fence (e.g. ```json\n{"a":1}```)
    const wrappedFence = cleaned.match(/^(`{3,}|~{3,})(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n?\1$/i)
    if (wrappedFence?.[2] !== undefined) {
      return {
        jsonText: wrappedFence[2].trim(),
        hadBom,
        strippedCodeFence: true,
        strippedSurroundingText: false,
      }
    }
  }

  // 2. Input already starts with JSON root object/array
  if (cleaned.startsWith('{') || cleaned.startsWith('[')) {
    if (cleaned.startsWith('{')) {
      try {
        JSON.parse(cleaned)
        return {
          jsonText: cleaned,
          hadBom,
          strippedCodeFence: false,
          strippedSurroundingText: false,
        }
      } catch {
        // Check if user pasted valid JSON followed by trailing AI outro prose
        const end = findBalancedJsonObject(cleaned, 0)
        if (end !== -1 && end < cleaned.length - 1) {
          const prefix = cleaned.slice(0, end + 1)
          try {
            JSON.parse(prefix)
            return {
              jsonText: prefix,
              hadBom,
              strippedCodeFence: false,
              strippedSurroundingText: true,
            }
          } catch {
            // Preserve original malformed JSON so syntax error reports exact line/column
          }
        }
      }
    }

    return {
      jsonText: cleaned,
      hadBom,
      strippedCodeFence: false,
      strippedSurroundingText: false,
    }
  }

  // 3. Embedded Markdown code fence inside Gemini intro/outro prose
  const embeddedFence = extractEmbeddedCodeFence(cleaned)
  if (embeddedFence !== null) {
    return {
      jsonText: embeddedFence.content,
      hadBom,
      strippedCodeFence: true,
      strippedSurroundingText: embeddedFence.hasSurroundingText,
    }
  }

  // 4. Raw JSON object surrounded by prose without any Markdown code fence
  const extractedObject = extractFirstValidBalancedObject(cleaned)
  if (extractedObject !== null) {
    return {
      jsonText: extractedObject,
      hadBom,
      strippedCodeFence: false,
      strippedSurroundingText: true,
    }
  }

  return {
    jsonText: cleaned,
    hadBom,
    strippedCodeFence: false,
    strippedSurroundingText: false,
  }
}

/**
 * Strips surrounding Markdown code fences (e.g. ```json ... ```) commonly
 * included when copying answers from Gemini. Does not touch code fences nested
 * inside JSON string values when the input already starts with `{` or `[`.
 */
export function stripJsonCodeFence(raw: string): string {
  return extractJsonPayload(raw).jsonText
}

function getLineColumnFromPosition(
  text: string,
  position: number,
): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(position, text.length))
  let line = 1
  let lastLineStart = 0
  for (let i = 0; i < clamped; i += 1) {
    if (text[i] === '\n') {
      line += 1
      lastLineStart = i + 1
    }
  }
  return { line, column: clamped - lastLineStart + 1 }
}

function buildLineSnippet(text: string, line: number, column: number): string | undefined {
  const lines = text.split(/\r?\n/)
  const targetLine = lines[line - 1]
  if (targetLine === undefined) return undefined

  const maxLen = 100
  if (targetLine.length <= maxLen) {
    return targetLine
  }

  const colIdx = Math.max(0, column - 1)
  const start = Math.max(0, colIdx - 40)
  const end = Math.min(targetLine.length, start + maxLen)
  const prefix = start > 0 ? '…' : ''
  const suffix = end < targetLine.length ? '…' : ''
  return `${prefix}${targetLine.slice(start, end)}${suffix}`
}

function hasTrailingCommaNearPosition(text: string, position: number | undefined): boolean {
  if (position === undefined) return false
  const clamped = Math.max(0, Math.min(position, text.length))

  let cursor = clamped
  while (cursor < text.length && /\s/.test(text[cursor] ?? '')) {
    cursor += 1
  }
  const tokenAtPos = text[cursor]
  if (tokenAtPos !== '}' && tokenAtPos !== ']') {
    return false
  }

  let back = cursor - 1
  while (back >= 0 && /\s/.test(text[back] ?? '')) {
    back -= 1
  }
  return text[back] === ','
}

function findBracketMismatchPosition(
  text: string,
): { position: number; expected: string; actual: string } | null {
  const stack: Array<{ open: '{' | '['; expected: '}' | ']' }> = []
  let inString = false
  let escaped = false

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inString) {
      if (escaped) {
        escaped = false
      } else if (ch === '\\') {
        escaped = true
      } else if (ch === '"') {
        inString = false
      }
      continue
    }

    if (ch === '"') {
      inString = true
    } else if (ch === '{') {
      stack.push({ open: '{', expected: '}' })
    } else if (ch === '[') {
      stack.push({ open: '[', expected: ']' })
    } else if (ch === '}' || ch === ']') {
      const top = stack.pop()
      if (!top) {
        return { position: i, expected: 'không có ngoặc mở tương ứng', actual: ch }
      }
      if (top.expected !== ch) {
        return { position: i, expected: top.expected, actual: ch }
      }
    }
  }

  return null
}

export function formatJsonSyntaxErrorVi(
  jsonText: string,
  error: unknown,
): { message: string; location: JsonSyntaxErrorDetail } {
  const rawDetail = error instanceof Error ? error.message : 'Cú pháp JSON không hợp lệ.'
  const positionMatch = rawDetail.match(/at position (\d+)/i)
  const lineColMatch = rawDetail.match(/line (\d+) column (\d+)/i)

  let position = positionMatch?.[1] ? Number.parseInt(positionMatch[1], 10) : undefined
  let line = lineColMatch?.[1] ? Number.parseInt(lineColMatch[1], 10) : undefined
  let column = lineColMatch?.[2] ? Number.parseInt(lineColMatch[2], 10) : undefined
  let mismatchInfo: { position: number; expected: string; actual: string } | null = null

  if (position === undefined && line === undefined) {
    mismatchInfo = findBracketMismatchPosition(jsonText)
    if (mismatchInfo !== null) {
      position = mismatchInfo.position
    } else if (/Unexpected end of JSON input/i.test(rawDetail) && jsonText.length > 0) {
      position = jsonText.length
    }
  }

  if ((line === undefined || column === undefined) && position !== undefined) {
    const computed = getLineColumnFromPosition(jsonText, position)
    line = computed.line
    column = computed.column
  }

  const isTruncatedAtEof =
    /Unexpected end of JSON input/i.test(rawDetail) ||
    (position !== undefined && position >= jsonText.length)

  let hint: string | undefined
  if (isTruncatedAtEof) {
    hint =
      'Gợi ý: Nội dung JSON có thể bị cắt ngang giữa chừng (khi AI xuất quá dài). Hãy yêu cầu Gemini xuất lại đầy đủ.'
  } else if (mismatchInfo !== null) {
    hint = `Gợi ý: Ngoặc đóng "${mismatchInfo.actual}" không khớp (đang cần "${mismatchInfo.expected}").`
  } else if (hasTrailingCommaNearPosition(jsonText, position)) {
    hint = 'Gợi ý: Có dấu phẩy thừa (,) ngay trước dấu đóng ngoặc } hoặc ].'
  } else if (/Unterminated string|Bad control character/i.test(rawDetail)) {
    hint =
      'Gợi ý: Có chuỗi chưa đóng ngoặc kép (") hoặc chứa ký tự xuống dòng thật chưa escape thành \\n.'
  } else if (/Expected double-quoted property name/i.test(rawDetail)) {
    hint =
      'Gợi ý: Tên khóa JSON phải nằm trong ngoặc kép ("...") và không có dấu phẩy thừa ở phần tử cuối.'
  } else if (/Expected ','/i.test(rawDetail)) {
    hint = 'Gợi ý: Kiểm tra thiếu dấu phẩy (,) giữa các thuộc tính hoặc phần tử trong mảng.'
  } else if (/Expected ':'/i.test(rawDetail)) {
    hint = 'Gợi ý: Kiểm tra thiếu dấu hai chấm (:) sau tên thuộc tính JSON.'
  }

  const snippet =
    line !== undefined && column !== undefined
      ? buildLineSnippet(jsonText, line, column)
      : undefined

  const locationPrefix =
    line !== undefined && column !== undefined
      ? `Lỗi cú pháp JSON tại dòng ${line}, cột ${column}`
      : 'Không thể đọc JSON do lỗi cú pháp'

  const message = hint ? `${locationPrefix}. ${hint}` : `${locationPrefix}: ${rawDetail}`

  return {
    message,
    location: {
      line,
      column,
      position,
      snippet,
      hint,
    },
  }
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

function validateOptionalTagsField(rawValue: unknown, warnings: QuizImportIssue[]): string[] {
  if (rawValue === undefined || rawValue === null) {
    return []
  }
  if (!Array.isArray(rawValue)) {
    warnings.push({
      severity: 'warning',
      code: 'INVALID_TAGS',
      field: 'tags',
      message:
        'Trường tùy chọn "tags" phải là mảng chuỗi (ví dụ: ["kanji-n4", "on-thi"]) và sẽ được bỏ qua.',
    })
    return []
  }

  const normalizedTags: string[] = []
  const seenNormalized = new Set<string>()
  let overflowWarned = false

  for (let i = 0; i < rawValue.length; i += 1) {
    const rawItem = rawValue[i]
    if (typeof rawItem !== 'string') {
      warnings.push({
        severity: 'warning',
        code: 'INVALID_TAGS',
        field: 'tags',
        message: `Thẻ Tag thứ ${i + 1} trong trường "tags" không phải chuỗi văn bản và sẽ được bỏ qua.`,
      })
      continue
    }

    const checked = validateTagName(rawItem)
    if (!checked.ok) {
      warnings.push({
        severity: 'warning',
        code: 'INVALID_TAGS',
        field: 'tags',
        message: `Thẻ Tag thứ ${i + 1} ("${rawItem}") không hợp lệ (${checked.error}) và sẽ được bỏ qua.`,
      })
      continue
    }

    if (seenNormalized.has(checked.normalizedName)) {
      continue
    }

    if (normalizedTags.length >= MAX_TAGS_PER_QUIZ_SET) {
      if (!overflowWarned) {
        overflowWarned = true
        warnings.push({
          severity: 'warning',
          code: 'INVALID_TAGS',
          field: 'tags',
          message: `Trường "tags" có nhiều hơn ${MAX_TAGS_PER_QUIZ_SET} thẻ hợp lệ; hệ thống chỉ giữ ${MAX_TAGS_PER_QUIZ_SET} thẻ đầu tiên.`,
        })
      }
      continue
    }

    seenNormalized.add(checked.normalizedName)
    normalizedTags.push(checked.name)
  }

  return normalizedTags
}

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

export interface ValidateParsedQuizOptions {
  allowEmptyQuestions?: boolean
}

export function validateParsedQuizObject(
  parsedUnknown: unknown,
  options: ValidateParsedQuizOptions = {},
): QuizImportValidationResult {
  const { allowEmptyQuestions = false } = options
  const errors: QuizImportIssue[] = []
  const warnings: QuizImportIssue[] = []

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

  // 2.5. Validate tags (optional; invalid entries emit warnings and never block import)
  const normalizedTags = validateOptionalTagsField(root.tags, warnings)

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
    if (allowEmptyQuestions) {
      warnings.push({
        severity: 'warning',
        code: 'EMPTY_QUESTIONS',
        field: 'questions',
        message: 'Bộ đề chưa có câu hỏi nào; vẫn có thể nhập và bổ sung câu hỏi sau.',
      })
    } else {
      errors.push({
        severity: 'error',
        code: 'EMPTY_QUESTIONS',
        field: 'questions',
        message: 'Danh sách "questions" đang rỗng. Cần ít nhất 1 câu hỏi.',
      })
      return buildResult(errors, warnings, null, 0, 0)
    }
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
    let hasValidType = true
    if (rawQuestion.type !== undefined && rawQuestion.type !== null) {
      if (typeof rawQuestion.type !== 'string') {
        hasValidType = false
        errors.push({
          severity: 'error',
          code: 'UNSUPPORTED_QUESTION_TYPE',
          questionNumber,
          field: 'type',
          message: `Câu ${questionNumber}: Trường "type" phải là chuỗi (hỗ trợ: ${SUPPORTED_QUESTION_TYPES.join(', ')}).`,
        })
      } else {
        const trimmedType = rawQuestion.type.trim()
        if (trimmedType.length > 0) {
          if (isSupportedQuestionType(trimmedType)) {
            normalizedType = trimmedType
          } else {
            hasValidType = false
            errors.push({
              severity: 'error',
              code: 'UNSUPPORTED_QUESTION_TYPE',
              questionNumber,
              field: 'type',
              message: `Câu ${questionNumber}: Loại câu hỏi "${trimmedType}" không được hỗ trợ (chỉ hỗ trợ: ${SUPPORTED_QUESTION_TYPES.join(', ')}).`,
            })
          }
        }
      }
    }

    // caseSensitive (optional boolean, meaningful for FILL_BLANK)
    let normalizedCaseSensitive = false
    if (rawQuestion.caseSensitive !== undefined && rawQuestion.caseSensitive !== null) {
      if (typeof rawQuestion.caseSensitive !== 'boolean') {
        errors.push({
          severity: 'error',
          code: 'INVALID_FIELD_TYPE',
          questionNumber,
          field: 'caseSensitive',
          message: `Câu ${questionNumber}: Trường "caseSensitive" phải là giá trị boolean (true hoặc false).`,
        })
      } else if (normalizedType === 'FILL_BLANK') {
        normalizedCaseSensitive = rawQuestion.caseSensitive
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

    // options / acceptedAnswers validation by question type
    const normalizedOptions: NormalizedOptionImport[] = []
    if (hasValidType && normalizedType === 'FILL_BLANK') {
      if (!Array.isArray(rawQuestion.acceptedAnswers)) {
        errors.push({
          severity: 'error',
          code: 'MISSING_ACCEPTED_ANSWERS',
          questionNumber,
          field: 'acceptedAnswers',
          message: `Câu ${questionNumber}: Câu hỏi điền từ (FILL_BLANK) cần trường "acceptedAnswers" dạng mảng chuỗi các đáp án được chấp nhận.`,
        })
      } else if (rawQuestion.acceptedAnswers.length === 0) {
        errors.push({
          severity: 'error',
          code: 'EMPTY_ACCEPTED_ANSWERS',
          questionNumber,
          field: 'acceptedAnswers',
          message: `Câu ${questionNumber}: Danh sách "acceptedAnswers" đang rỗng. Cần ít nhất ${MIN_FILL_BLANK_ANSWERS} đáp án được chấp nhận.`,
        })
      } else if (rawQuestion.acceptedAnswers.length > MAX_FILL_BLANK_ANSWERS) {
        errors.push({
          severity: 'error',
          code: 'TOO_MANY_ACCEPTED_ANSWERS',
          questionNumber,
          field: 'acceptedAnswers',
          message: `Câu ${questionNumber}: Tối đa ${MAX_FILL_BLANK_ANSWERS} đáp án chấp nhận (hiện có ${rawQuestion.acceptedAnswers.length}).`,
        })
      } else {
        const seenNormalizedAnswers = new Map<string, number>()

        for (let j = 0; j < rawQuestion.acceptedAnswers.length; j += 1) {
          const answerNumber = j + 1
          const rawAns = rawQuestion.acceptedAnswers[j]

          if (typeof rawAns !== 'string' || rawAns.trim().length === 0) {
            errors.push({
              severity: 'error',
              code: 'INVALID_ACCEPTED_ANSWER_ITEM',
              questionNumber,
              optionNumber: answerNumber,
              field: 'acceptedAnswers',
              message: `Câu ${questionNumber}, Đáp án ${answerNumber}: Mỗi phần tử trong "acceptedAnswers" phải là chuỗi không rỗng.`,
            })
            continue
          }

          const trimmedAns = rawAns.trim()
          if (trimmedAns.length > FILL_BLANK_ANSWER_MAX_LENGTH) {
            errors.push({
              severity: 'error',
              code: 'INVALID_ACCEPTED_ANSWER_ITEM',
              questionNumber,
              optionNumber: answerNumber,
              field: 'acceptedAnswers',
              message: `Câu ${questionNumber}, Đáp án ${answerNumber}: Độ dài tối đa ${FILL_BLANK_ANSWER_MAX_LENGTH} ký tự.`,
            })
            continue
          }

          const canonicalKey = normalizeFillBlankAnswer(trimmedAns, normalizedCaseSensitive)
          const duplicateAt = seenNormalizedAnswers.get(canonicalKey)
          if (duplicateAt !== undefined) {
            warnings.push({
              severity: 'warning',
              code: 'DUPLICATE_ACCEPTED_ANSWER',
              questionNumber,
              optionNumber: answerNumber,
              field: 'acceptedAnswers',
              message: `Câu ${questionNumber}, Đáp án ${answerNumber} ("${trimmedAns}") trùng với Đáp án ${duplicateAt} sau khi chuẩn hóa và sẽ được gộp tự động.`,
            })
            continue
          }

          seenNormalizedAnswers.set(canonicalKey, answerNumber)
          normalizedOptions.push({
            text: trimmedAns,
            isCorrect: true,
            explanation: null,
          })
        }
      }

      if (normalizedExplanation === null) {
        warnings.push({
          severity: 'warning',
          code: 'MISSING_QUESTION_EXPLANATION',
          questionNumber,
          field: 'explanation',
          message: `Câu ${questionNumber}: Câu hỏi điền từ chưa có giải thích chung ("explanation"). Bạn vẫn có thể lưu và bổ sung sau.`,
        })
      }
    } else if (
      hasValidType &&
      normalizedType === 'TRUE_FALSE' &&
      (rawQuestion.options === undefined || rawQuestion.options === null)
    ) {
      // Shorthand support for TRUE_FALSE: { "type": "TRUE_FALSE", "question": "...", "correctAnswer": true }
      if (typeof rawQuestion.correctAnswer === 'boolean') {
        normalizedOptions.push(
          {
            text: TRUE_FALSE_DEFAULT_TEXTS.trueLabel,
            isCorrect: rawQuestion.correctAnswer === true,
            explanation: null,
          },
          {
            text: TRUE_FALSE_DEFAULT_TEXTS.falseLabel,
            isCorrect: rawQuestion.correctAnswer === false,
            explanation: null,
          },
        )
        if (normalizedExplanation === null) {
          warnings.push({
            severity: 'warning',
            code: 'MISSING_QUESTION_EXPLANATION',
            questionNumber,
            field: 'explanation',
            message: `Câu ${questionNumber}: Câu hỏi Đúng/Sai dùng dạng gọn ("correctAnswer") nhưng chưa có giải thích ("explanation").`,
          })
        }
      } else if (rawQuestion.correctAnswer !== undefined && rawQuestion.correctAnswer !== null) {
        errors.push({
          severity: 'error',
          code: 'INVALID_CORRECT_ANSWER',
          questionNumber,
          field: 'correctAnswer',
          message: `Câu ${questionNumber}: Trường "correctAnswer" của câu Đúng/Sai phải là giá trị boolean (true hoặc false).`,
        })
      } else {
        errors.push({
          severity: 'error',
          code: 'MISSING_OPTIONS',
          questionNumber,
          field: 'options',
          message: `Câu ${questionNumber}: Câu hỏi Đúng/Sai (TRUE_FALSE) cần "options" gồm 2 phương án Đúng/Sai hoặc trường "correctAnswer" (true/false).`,
        })
      }
    } else if (!Array.isArray(rawQuestion.options)) {
      errors.push({
        severity: 'error',
        code: 'MISSING_OPTIONS',
        questionNumber,
        field: 'options',
        message: `Câu ${questionNumber}: Thiếu danh sách phương án ("options").`,
      })
    } else {
      const optionCount = rawQuestion.options.length
      if (hasValidType && normalizedType === 'TRUE_FALSE') {
        if (optionCount !== TRUE_FALSE_OPTION_COUNT) {
          errors.push({
            severity: 'error',
            code: 'INVALID_TRUE_FALSE_OPTION_COUNT',
            questionNumber,
            field: 'options',
            message: `Câu ${questionNumber}: Câu hỏi Đúng/Sai (TRUE_FALSE) phải có đúng ${TRUE_FALSE_OPTION_COUNT} phương án (hiện có ${optionCount}).`,
          })
        }
      } else if (optionCount < MIN_OPTIONS_PER_QUESTION) {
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
      } else if (
        hasValidType &&
        normalizedType === 'SINGLE_CHOICE' &&
        optionCount !== STANDARD_OPTIONS_PER_QUESTION
      ) {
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

      if (hasValidType && !hasInvalidOptionStructure) {
        if (
          normalizedType === 'SINGLE_CHOICE' &&
          optionCount >= MIN_OPTIONS_PER_QUESTION &&
          optionCount <= MAX_OPTIONS_PER_QUESTION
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
        } else if (
          normalizedType === 'MULTIPLE_CHOICE' &&
          optionCount >= MIN_OPTIONS_PER_QUESTION &&
          optionCount <= MAX_OPTIONS_PER_QUESTION
        ) {
          if (correctCount === 0) {
            errors.push({
              severity: 'error',
              code: 'MISSING_CORRECT_OPTION',
              questionNumber,
              field: 'options',
              message: `Câu ${questionNumber}: Chưa có phương án nào được đánh dấu "isCorrect": true.`,
            })
          } else if (correctCount < MIN_MULTIPLE_CHOICE_CORRECT) {
            errors.push({
              severity: 'error',
              code: 'TOO_FEW_CORRECT_OPTIONS',
              questionNumber,
              field: 'options',
              message: `Câu ${questionNumber}: Câu hỏi nhiều đáp án (MULTIPLE_CHOICE) phải có ít nhất ${MIN_MULTIPLE_CHOICE_CORRECT} phương án đúng (hiện có ${correctCount}). Nếu chỉ có 1 đáp án đúng, hãy đổi "type" sang "SINGLE_CHOICE".`,
            })
          } else if (correctCount === optionCount) {
            warnings.push({
              severity: 'warning',
              code: 'ALL_OPTIONS_CORRECT',
              questionNumber,
              field: 'options',
              message: `Câu ${questionNumber}: Tất cả ${optionCount} phương án đều đang được đánh dấu là đáp án đúng.`,
            })
          }
        } else if (normalizedType === 'TRUE_FALSE' && optionCount === TRUE_FALSE_OPTION_COUNT) {
          if (correctCount === 0) {
            errors.push({
              severity: 'error',
              code: 'MISSING_CORRECT_OPTION',
              questionNumber,
              field: 'options',
              message: `Câu ${questionNumber}: Câu hỏi Đúng/Sai phải có 1 phương án được đánh dấu "isCorrect": true.`,
            })
          } else if (correctCount > 1) {
            errors.push({
              severity: 'error',
              code: 'MULTIPLE_CORRECT_OPTIONS',
              questionNumber,
              field: 'options',
              message: `Câu ${questionNumber}: Câu hỏi Đúng/Sai chỉ được có duy nhất 1 phương án đúng (hiện có ${correctCount}).`,
            })
          }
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
        caseSensitive: normalizedCaseSensitive,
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
    tags: normalizedTags,
    questions: normalizedQuestions,
  }

  const targetSchema = allowEmptyQuestions
    ? normalizedQuizImportAllowEmptySchema
    : normalizedQuizImportSchema
  const finalCheck = targetSchema.safeParse(candidate)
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
    const formatted = formatJsonSyntaxErrorVi(jsonText, error)
    errors.push({
      severity: 'error',
      code: 'INVALID_JSON',
      message: formatted.message,
      location: formatted.location,
    })
    return buildResult(errors, warnings, null, 0, 0)
  }

  return validateParsedQuizObject(parsedUnknown, { allowEmptyQuestions: false })
}
