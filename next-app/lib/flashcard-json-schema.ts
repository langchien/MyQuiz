import { z } from 'zod'
import {
  extractJsonPayload,
  formatJsonSyntaxErrorVi,
  isValidImageUrl,
  isValidUuid,
  type JsonExtractionResult,
  type JsonSyntaxErrorDetail,
} from './quiz-json-schema'
import { MAX_TAGS_PER_QUIZ_SET, normalizeTagNameForCompare, validateTagName } from './tag-utils'

export const MAX_CARDS_PER_DECK = 500
export const DECK_TITLE_MAX_LENGTH = 200
export const DECK_DESCRIPTION_MAX_LENGTH = 1_000
export const CARD_TEXT_MAX_LENGTH = 10_000
export const CARD_HINT_MAX_LENGTH = 2_000
export const MAX_TAGS_PER_DECK = MAX_TAGS_PER_QUIZ_SET

export const SUPPORTED_FLASHCARD_STATUSES = ['NEW', 'LEARNING', 'MASTERED'] as const
export type SupportedFlashcardStatus = (typeof SUPPORTED_FLASHCARD_STATUSES)[number]

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type FlashcardImportIssueSeverity = 'error' | 'warning'

export type FlashcardImportIssueCode =
  | 'EMPTY_INPUT'
  | 'INVALID_JSON'
  | 'INVALID_ROOT_TYPE'
  | 'MISSING_TITLE'
  | 'TITLE_TOO_LONG'
  | 'INVALID_DESCRIPTION'
  | 'DESCRIPTION_TOO_LONG'
  | 'MISSING_CARDS'
  | 'EMPTY_CARDS'
  | 'TOO_MANY_CARDS'
  | 'INVALID_CARD_ITEM'
  | 'MISSING_CARD_FRONT'
  | 'MISSING_CARD_BACK'
  | 'CARD_TEXT_TOO_LONG'
  | 'INVALID_FIELD_TYPE'
  | 'INVALID_CARD_ID'
  | 'DUPLICATE_CARD_ID'
  | 'INVALID_IMAGE_URL'
  | 'INVALID_TAGS'
  | 'DUPLICATE_CARD_FRONT'

export interface FlashcardImportIssue {
  severity: FlashcardImportIssueSeverity
  code: FlashcardImportIssueCode
  message: string
  /** 1-based card index for direct UI display */
  cardNumber?: number
  field?: string
  location?: JsonSyntaxErrorDetail
}

export const normalizedFlashcardSchema = z.object({
  id: z.string().regex(UUID_REGEX).nullable(),
  front: z.string().min(1).max(CARD_TEXT_MAX_LENGTH),
  back: z.string().min(1).max(CARD_TEXT_MAX_LENGTH),
  hint: z.string().max(CARD_HINT_MAX_LENGTH).nullable(),
  frontImageUrl: z.string().nullable(),
  backImageUrl: z.string().nullable(),
})

export const normalizedFlashcardDeckImportSchema = z.object({
  title: z.string().min(1).max(DECK_TITLE_MAX_LENGTH),
  description: z.string().max(DECK_DESCRIPTION_MAX_LENGTH).nullable(),
  tags: z.array(z.string().min(1)).max(MAX_TAGS_PER_DECK),
  cards: z.array(normalizedFlashcardSchema).max(MAX_CARDS_PER_DECK),
})

export type NormalizedFlashcardImportCard = z.infer<typeof normalizedFlashcardSchema>
export type NormalizedFlashcardDeckImport = z.infer<typeof normalizedFlashcardDeckImportSchema>

export interface FlashcardImportSummary {
  totalCards: number
  validCards: number
  invalidCards: number
  cardsWithHint: number
  cardsWithImages: number
  errorCount: number
  warningCount: number
}

export interface FlashcardImportValidationResult {
  valid: boolean
  errors: FlashcardImportIssue[]
  warnings: FlashcardImportIssue[]
  data: NormalizedFlashcardDeckImport | null
  summary: FlashcardImportSummary
  extraction: JsonExtractionResult
}

export interface ValidateParsedFlashcardOptions {
  allowEmptyCards?: boolean
  extraction?: JsonExtractionResult
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeFrontKey(front: string): string {
  return front.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi')
}

export function validateParsedFlashcardObject(
  parsed: unknown,
  options: ValidateParsedFlashcardOptions = {},
): FlashcardImportValidationResult {
  const { allowEmptyCards = false } = options
  const extraction: JsonExtractionResult = options.extraction ?? {
    jsonText: '',
    hadBom: false,
    strippedCodeFence: false,
    strippedSurroundingText: false,
  }

  const errors: FlashcardImportIssue[] = []
  const warnings: FlashcardImportIssue[] = []

  const buildResult = (
    data: NormalizedFlashcardDeckImport | null,
    counts: {
      totalCards: number
      validCards: number
      invalidCards: number
      cardsWithHint: number
      cardsWithImages: number
    },
  ): FlashcardImportValidationResult => ({
    valid: errors.length === 0 && data !== null,
    errors,
    warnings,
    data: errors.length === 0 ? data : null,
    summary: {
      ...counts,
      errorCount: errors.length,
      warningCount: warnings.length,
    },
    extraction,
  })

  if (!isPlainObject(parsed)) {
    errors.push({
      severity: 'error',
      code: 'INVALID_ROOT_TYPE',
      message: 'Dữ liệu gốc của bộ thẻ Flashcard phải là một JSON Object ({ "title": ..., "cards": [...] }).',
    })
    return buildResult(null, {
      totalCards: 0,
      validCards: 0,
      invalidCards: 0,
      cardsWithHint: 0,
      cardsWithImages: 0,
    })
  }

  // 1. Validate title
  let title = ''
  if (typeof parsed.title !== 'string' || parsed.title.trim().length === 0) {
    errors.push({
      severity: 'error',
      code: 'MISSING_TITLE',
      field: 'title',
      message: 'Thiếu trường bắt buộc "title" (tên bộ thẻ Flashcard) hoặc tên đang để trống.',
    })
  } else {
    title = parsed.title.trim()
    if (title.length > DECK_TITLE_MAX_LENGTH) {
      errors.push({
        severity: 'error',
        code: 'TITLE_TOO_LONG',
        field: 'title',
        message: `Tên bộ thẻ tối đa ${DECK_TITLE_MAX_LENGTH} ký tự (hiện tại ${title.length} ký tự).`,
      })
    }
  }

  // 2. Validate description (optional)
  let description: string | null = null
  if (parsed.description !== undefined && parsed.description !== null) {
    if (typeof parsed.description !== 'string') {
      errors.push({
        severity: 'error',
        code: 'INVALID_DESCRIPTION',
        field: 'description',
        message: 'Trường "description" phải là chuỗi văn bản hoặc null.',
      })
    } else {
      const trimmed = parsed.description.trim()
      if (trimmed.length > DECK_DESCRIPTION_MAX_LENGTH) {
        errors.push({
          severity: 'error',
          code: 'DESCRIPTION_TOO_LONG',
          field: 'description',
          message: `Mô tả bộ thẻ tối đa ${DECK_DESCRIPTION_MAX_LENGTH} ký tự.`,
        })
      } else {
        description = trimmed.length > 0 ? trimmed : null
      }
    }
  }

  // 3. Validate optional tags
  const normalizedTags: string[] = []
  if (parsed.tags !== undefined && parsed.tags !== null) {
    if (!Array.isArray(parsed.tags)) {
      warnings.push({
        severity: 'warning',
        code: 'INVALID_TAGS',
        field: 'tags',
        message: 'Trường "tags" không phải mảng chuỗi nên sẽ được bỏ qua.',
      })
    } else {
      const seenTagNorms = new Set<string>()
      let invalidTagCount = 0
      for (const rawTag of parsed.tags) {
        if (typeof rawTag !== 'string') {
          invalidTagCount += 1
          continue
        }
        const checked = validateTagName(rawTag)
        if (!checked.ok) {
          invalidTagCount += 1
          continue
        }
        if (seenTagNorms.has(checked.normalizedName)) {
          continue
        }
        if (normalizedTags.length >= MAX_TAGS_PER_DECK) {
          warnings.push({
            severity: 'warning',
            code: 'INVALID_TAGS',
            field: 'tags',
            message: `Chỉ giữ tối đa ${MAX_TAGS_PER_DECK} Tag đầu tiên cho bộ thẻ.`,
          })
          break
        }
        seenTagNorms.add(checked.normalizedName)
        normalizedTags.push(checked.name)
      }
      if (invalidTagCount > 0) {
        warnings.push({
          severity: 'warning',
          code: 'INVALID_TAGS',
          field: 'tags',
          message: `Đã bỏ qua ${invalidTagCount} Tag không hợp lệ trong trường "tags".`,
        })
      }
    }
  }

  // 4. Validate cards array
  if (!Array.isArray(parsed.cards)) {
    errors.push({
      severity: 'error',
      code: 'MISSING_CARDS',
      field: 'cards',
      message: 'Thiếu trường bắt buộc "cards" (mảng danh sách các thẻ Flashcard).',
    })
    return buildResult(null, {
      totalCards: 0,
      validCards: 0,
      invalidCards: 0,
      cardsWithHint: 0,
      cardsWithImages: 0,
    })
  }

  const rawCards = parsed.cards
  if (rawCards.length === 0 && !allowEmptyCards) {
    errors.push({
      severity: 'error',
      code: 'EMPTY_CARDS',
      field: 'cards',
      message: 'Danh sách "cards" đang rỗng. Bộ thẻ phải có ít nhất 1 thẻ.',
    })
    return buildResult(null, {
      totalCards: 0,
      validCards: 0,
      invalidCards: 0,
      cardsWithHint: 0,
      cardsWithImages: 0,
    })
  }

  if (rawCards.length > MAX_CARDS_PER_DECK) {
    errors.push({
      severity: 'error',
      code: 'TOO_MANY_CARDS',
      field: 'cards',
      message: `Bộ thẻ có ${rawCards.length} thẻ, vượt quá giới hạn tối đa ${MAX_CARDS_PER_DECK} thẻ mỗi bộ.`,
    })
    return buildResult(null, {
      totalCards: rawCards.length,
      validCards: 0,
      invalidCards: rawCards.length,
      cardsWithHint: 0,
      cardsWithImages: 0,
    })
  }

  const normalizedCards: NormalizedFlashcardImportCard[] = []
  const seenIds = new Map<string, number>()
  const seenFronts = new Map<string, number>()
  let validCards = 0
  let invalidCards = 0
  let cardsWithHint = 0
  let cardsWithImages = 0

  for (let i = 0; i < rawCards.length; i += 1) {
    const cardNumber = i + 1
    const rawCard = rawCards[i]
    const cardErrorsBefore = errors.length

    if (!isPlainObject(rawCard)) {
      errors.push({
        severity: 'error',
        code: 'INVALID_CARD_ITEM',
        cardNumber,
        message: `Thẻ ${cardNumber}: mỗi phần tử trong "cards" phải là một JSON Object.`,
      })
      invalidCards += 1
      continue
    }

    // id (optional UUID)
    let cardId: string | null = null
    if (rawCard.id !== undefined && rawCard.id !== null) {
      if (typeof rawCard.id !== 'string' || !isValidUuid(rawCard.id.trim())) {
        errors.push({
          severity: 'error',
          code: 'INVALID_CARD_ID',
          cardNumber,
          field: 'id',
          message: `Thẻ ${cardNumber}: trường "id" không đúng định dạng UUID.`,
        })
      } else {
        const lowerId = rawCard.id.trim().toLowerCase()
        const prevCardNum = seenIds.get(lowerId)
        if (prevCardNum !== undefined) {
          errors.push({
            severity: 'error',
            code: 'DUPLICATE_CARD_ID',
            cardNumber,
            field: 'id',
            message: `Thẻ ${cardNumber}: mã "id" bị trùng với Thẻ ${prevCardNum}.`,
          })
        } else {
          seenIds.set(lowerId, cardNumber)
          cardId = lowerId
        }
      }
    }

    // front (required)
    let front = ''
    if (typeof rawCard.front !== 'string' || rawCard.front.trim().length === 0) {
      errors.push({
        severity: 'error',
        code: 'MISSING_CARD_FRONT',
        cardNumber,
        field: 'front',
        message: `Thẻ ${cardNumber}: thiếu nội dung mặt trước ("front") hoặc đang để trống.`,
      })
    } else {
      front = rawCard.front.trim()
      if (front.length > CARD_TEXT_MAX_LENGTH) {
        errors.push({
          severity: 'error',
          code: 'CARD_TEXT_TOO_LONG',
          cardNumber,
          field: 'front',
          message: `Thẻ ${cardNumber}: nội dung mặt trước vượt quá ${CARD_TEXT_MAX_LENGTH} ký tự.`,
        })
      } else {
        const frontKey = normalizeFrontKey(front)
        const prevNum = seenFronts.get(frontKey)
        if (prevNum !== undefined) {
          warnings.push({
            severity: 'warning',
            code: 'DUPLICATE_CARD_FRONT',
            cardNumber,
            field: 'front',
            message: `Thẻ ${cardNumber}: nội dung mặt trước trùng với Thẻ ${prevNum}.`,
          })
        } else {
          seenFronts.set(frontKey, cardNumber)
        }
      }
    }

    // back (required)
    let back = ''
    if (typeof rawCard.back !== 'string' || rawCard.back.trim().length === 0) {
      errors.push({
        severity: 'error',
        code: 'MISSING_CARD_BACK',
        cardNumber,
        field: 'back',
        message: `Thẻ ${cardNumber}: thiếu nội dung mặt sau ("back") hoặc đang để trống.`,
      })
    } else {
      back = rawCard.back.trim()
      if (back.length > CARD_TEXT_MAX_LENGTH) {
        errors.push({
          severity: 'error',
          code: 'CARD_TEXT_TOO_LONG',
          cardNumber,
          field: 'back',
          message: `Thẻ ${cardNumber}: nội dung mặt sau vượt quá ${CARD_TEXT_MAX_LENGTH} ký tự.`,
        })
      }
    }

    // hint (optional)
    let hint: string | null = null
    if (rawCard.hint !== undefined && rawCard.hint !== null) {
      if (typeof rawCard.hint !== 'string') {
        errors.push({
          severity: 'error',
          code: 'INVALID_FIELD_TYPE',
          cardNumber,
          field: 'hint',
          message: `Thẻ ${cardNumber}: trường "hint" phải là chuỗi văn bản hoặc null.`,
        })
      } else {
        const trimmed = rawCard.hint.trim()
        if (trimmed.length > CARD_HINT_MAX_LENGTH) {
          errors.push({
            severity: 'error',
            code: 'CARD_TEXT_TOO_LONG',
            cardNumber,
            field: 'hint',
            message: `Thẻ ${cardNumber}: gợi ý ("hint") tối đa ${CARD_HINT_MAX_LENGTH} ký tự.`,
          })
        } else {
          hint = trimmed.length > 0 ? trimmed : null
        }
      }
    }

    // frontImageUrl (optional)
    let frontImageUrl: string | null = null
    if (rawCard.frontImageUrl !== undefined && rawCard.frontImageUrl !== null) {
      if (typeof rawCard.frontImageUrl !== 'string') {
        errors.push({
          severity: 'error',
          code: 'INVALID_IMAGE_URL',
          cardNumber,
          field: 'frontImageUrl',
          message: `Thẻ ${cardNumber}: trường "frontImageUrl" phải là chuỗi đường dẫn ảnh hoặc null.`,
        })
      } else {
        const trimmed = rawCard.frontImageUrl.trim()
        if (trimmed.length > 0) {
          if (!isValidImageUrl(trimmed)) {
            errors.push({
              severity: 'error',
              code: 'INVALID_IMAGE_URL',
              cardNumber,
              field: 'frontImageUrl',
              message: `Thẻ ${cardNumber}: "frontImageUrl" không hợp lệ (chỉ chấp nhận http(s):// hoặc /api/uploads/...).`,
            })
          } else {
            frontImageUrl = trimmed
          }
        }
      }
    }

    // backImageUrl (optional)
    let backImageUrl: string | null = null
    if (rawCard.backImageUrl !== undefined && rawCard.backImageUrl !== null) {
      if (typeof rawCard.backImageUrl !== 'string') {
        errors.push({
          severity: 'error',
          code: 'INVALID_IMAGE_URL',
          cardNumber,
          field: 'backImageUrl',
          message: `Thẻ ${cardNumber}: trường "backImageUrl" phải là chuỗi đường dẫn ảnh hoặc null.`,
        })
      } else {
        const trimmed = rawCard.backImageUrl.trim()
        if (trimmed.length > 0) {
          if (!isValidImageUrl(trimmed)) {
            errors.push({
              severity: 'error',
              code: 'INVALID_IMAGE_URL',
              cardNumber,
              field: 'backImageUrl',
              message: `Thẻ ${cardNumber}: "backImageUrl" không hợp lệ (chỉ chấp nhận http(s):// hoặc /api/uploads/...).`,
            })
          } else {
            backImageUrl = trimmed
          }
        }
      }
    }

    if (errors.length === cardErrorsBefore) {
      validCards += 1
      if (hint) cardsWithHint += 1
      if (frontImageUrl || backImageUrl) cardsWithImages += 1
      normalizedCards.push({
        id: cardId,
        front,
        back,
        hint,
        frontImageUrl,
        backImageUrl,
      })
    } else {
      invalidCards += 1
    }
  }

  const normalizedDeck: NormalizedFlashcardDeckImport | null =
    errors.length === 0
      ? {
          title,
          description,
          tags: normalizedTags,
          cards: normalizedCards,
        }
      : null

  return buildResult(normalizedDeck, {
    totalCards: rawCards.length,
    validCards,
    invalidCards,
    cardsWithHint,
    cardsWithImages,
  })
}

export function validateFlashcardImportJson(rawInput: string): FlashcardImportValidationResult {
  const extraction = extractJsonPayload(rawInput)

  if (extraction.jsonText.length === 0) {
    return {
      valid: false,
      errors: [
        {
          severity: 'error',
          code: 'EMPTY_INPUT',
          message: 'Nội dung JSON bộ thẻ đang trống. Hãy dán mã JSON hoặc tải lên tệp .json.',
        },
      ],
      warnings: [],
      data: null,
      summary: {
        totalCards: 0,
        validCards: 0,
        invalidCards: 0,
        cardsWithHint: 0,
        cardsWithImages: 0,
        errorCount: 1,
        warningCount: 0,
      },
      extraction,
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(extraction.jsonText)
  } catch (error) {
    const formatted = formatJsonSyntaxErrorVi(extraction.jsonText, error)
    return {
      valid: false,
      errors: [
        {
          severity: 'error',
          code: 'INVALID_JSON',
          message: formatted.message,
          location: formatted.location,
        },
      ],
      warnings: [],
      data: null,
      summary: {
        totalCards: 0,
        validCards: 0,
        invalidCards: 0,
        cardsWithHint: 0,
        cardsWithImages: 0,
        errorCount: 1,
        warningCount: 0,
      },
      extraction,
    }
  }

  return validateParsedFlashcardObject(parsed, { extraction })
}

export function normalizeFlashcardTagNames(tags: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of tags) {
    const checked = validateTagName(raw)
    if (!checked.ok) continue
    const norm = normalizeTagNameForCompare(checked.name)
    if (seen.has(norm)) continue
    seen.add(norm)
    result.push(checked.name)
  }
  return result
}
