import { isValidFolderUuid } from '@/features/folders/schemas'
import { dedupeIds } from './custom-practice'
import {
  MAX_CUSTOM_PRACTICE_QUESTIONS,
  MAX_FILTER_TAGS,
  type CustomPracticeFilter,
} from './schemas'

export type RawSearchParams = Record<string, string | string[] | undefined>

export interface ParsedCustomPracticeParams {
  filter: CustomPracticeFilter
  /** `null` = lấy tất cả (tối đa 500 câu). */
  limit: number | null
  /** `true` khi URL có tham số `limit` (kể cả `limit=all`). */
  limitSpecified: boolean
  shuffleQuestions: boolean
  /** Dùng để buộc phiên mới "Rút bộ câu mới" (đổi nonce → server lấy mẫu lại). */
  nonce: string | null
  /** `true` khi URL có `folderId` / `tagIds` sai định dạng UUID. */
  hasInvalidParams: boolean
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export function parseCustomPracticeSearchParams(
  params: RawSearchParams,
): ParsedCustomPracticeParams {
  let hasInvalidParams = false

  const folderRaw = firstValue(params['folderId'])?.trim()
  let folderId: string | null = null
  if (folderRaw) {
    if (isValidFolderUuid(folderRaw)) {
      folderId = folderRaw
    } else {
      hasInvalidParams = true
    }
  }

  const tagRaw = (Array.isArray(params['tagIds']) ? params['tagIds'] : [params['tagIds']])
    .filter((item): item is string => typeof item === 'string')
    .flatMap((item) => item.split(','))
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
  const validTagIds: string[] = []
  for (const token of tagRaw) {
    if (isValidFolderUuid(token)) {
      validTagIds.push(token)
    } else {
      hasInvalidParams = true
    }
  }
  const tagIds = dedupeIds(validTagIds).slice(0, MAX_FILTER_TAGS)

  const tagMatchMode = firstValue(params['tagMode']) === 'all' ? 'all' : 'any'

  let limit: number | null = null
  let limitSpecified = false
  const limitRaw = firstValue(params['limit'])?.trim()
  if (limitRaw === 'all') {
    limitSpecified = true
  } else if (limitRaw && /^\d+$/.test(limitRaw)) {
    const parsed = Number.parseInt(limitRaw, 10)
    if (parsed >= 1) {
      limit = Math.min(parsed, MAX_CUSTOM_PRACTICE_QUESTIONS)
      limitSpecified = true
    }
  }

  const shuffleQuestions = firstValue(params['shuffle']) !== '0'
  const nonceRaw = firstValue(params['n'])?.trim()

  return {
    filter: { folderId, tagIds, tagMatchMode },
    limit,
    limitSpecified,
    shuffleQuestions,
    nonce: nonceRaw ? nonceRaw.slice(0, 32) : null,
    hasInvalidParams,
  }
}

export interface CustomPracticeUrlOptions {
  /** Số câu; `'all'` = tất cả (ghi tường minh `limit=all`); `null`/`undefined` = bỏ qua. */
  limit?: number | 'all' | null
  shuffleQuestions?: boolean
  nonce?: string | null
}

export function buildCustomPracticeQuery(
  filter: CustomPracticeFilter,
  options: CustomPracticeUrlOptions = {},
): string {
  const query = new URLSearchParams()
  if (filter.folderId) query.set('folderId', filter.folderId)
  if (filter.tagIds.length > 0) {
    query.set('tagIds', filter.tagIds.join(','))
    if (filter.tagMatchMode === 'all') query.set('tagMode', 'all')
  }
  if (options.limit === 'all') {
    query.set('limit', 'all')
  } else if (options.limit !== undefined && options.limit !== null) {
    query.set('limit', String(options.limit))
  }
  if (options.shuffleQuestions === false) query.set('shuffle', '0')
  if (options.nonce) query.set('n', options.nonce)
  return query.toString()
}

export function buildCustomPracticeConfigUrl(
  filter: CustomPracticeFilter,
  options: CustomPracticeUrlOptions = {},
): string {
  const query = buildCustomPracticeQuery(filter, options)
  return query ? `/practice/custom?${query}` : '/practice/custom'
}

export function buildCustomPracticeSessionUrl(
  filter: CustomPracticeFilter,
  options: CustomPracticeUrlOptions = {},
): string {
  const query = buildCustomPracticeQuery(filter, options)
  return query ? `/practice/custom/session?${query}` : '/practice/custom/session'
}
