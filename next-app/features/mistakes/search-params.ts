import { dedupeIds, matchesTagFilter } from '@/features/search/custom-practice'
import { normalizeForSearch, tokenizeSearchQuery } from '@/features/search/search-filter'
import type { TagMatchMode } from '@/features/search/schemas'
import {
  MAX_MISTAKE_FILTER_TAGS,
  MAX_MISTAKE_SESSION_QUESTIONS,
  MAX_SELECTED_PRACTICE_IDS,
  isValidMistakeUuid,
  type MistakeFilter,
  type MistakeItem,
  type MistakeSortDirection,
  type MistakeSortField,
  type MistakeStatus,
} from './schemas'

export type RawMistakeSearchParams = Record<string, string | string[] | undefined>

export interface ParsedMistakeSearchParams {
  filter: MistakeFilter
  sortField: MistakeSortField
  sortDirection: MistakeSortDirection
  limit: number | null
  shuffleQuestions: boolean
  selectedQuestionIds: string[]
  nonce: string | null
  hasInvalidParams: boolean
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function parseUuidList(
  raw: string | string[] | undefined,
  maxCount: number,
): {
  ids: string[]
  hasInvalid: boolean
} {
  const tokens = (Array.isArray(raw) ? raw : [raw])
    .filter((item): item is string => typeof item === 'string')
    .flatMap((item) => item.split(','))
    .map((item) => item.trim())
    .filter((item) => item.length > 0)

  const valid: string[] = []
  let hasInvalid = false
  for (const token of tokens) {
    if (isValidMistakeUuid(token)) {
      valid.push(token)
    } else {
      hasInvalid = true
    }
  }
  return {
    ids: dedupeIds(valid).slice(0, maxCount),
    hasInvalid,
  }
}

export function parseMistakeSearchParams(
  params: RawMistakeSearchParams,
): ParsedMistakeSearchParams {
  let hasInvalidParams = false

  const statusRaw = firstValue(params['status'])?.trim().toLowerCase()
  const status: MistakeStatus = statusRaw === 'resolved' ? 'RESOLVED' : 'ACTIVE'

  const folderRaw = firstValue(params['folderId'])?.trim()
  let folderId: string | null = null
  if (folderRaw) {
    if (isValidMistakeUuid(folderRaw)) {
      folderId = folderRaw
    } else {
      hasInvalidParams = true
    }
  }

  const parsedTags = parseUuidList(params['tagIds'], MAX_MISTAKE_FILTER_TAGS)
  if (parsedTags.hasInvalid) hasInvalidParams = true

  const tagMatchMode: TagMatchMode = firstValue(params['tagMode']) === 'all' ? 'all' : 'any'
  const query = (firstValue(params['q']) ?? '').trim().slice(0, 200)

  const sortRaw = firstValue(params['sort'])?.trim()
  let sortField: MistakeSortField = 'lastWrongAt'
  if (sortRaw === 'wrongCount' || sortRaw === 'quizSetTitle' || sortRaw === 'lastWrongAt') {
    sortField = sortRaw
  }

  const dirRaw = firstValue(params['dir'])?.trim()
  const defaultDir: MistakeSortDirection = sortField === 'quizSetTitle' ? 'asc' : 'desc'
  const sortDirection: MistakeSortDirection =
    dirRaw === 'asc' || dirRaw === 'desc' ? dirRaw : defaultDir

  let limit: number | null = null
  const limitRaw = firstValue(params['limit'])?.trim()
  if (limitRaw && limitRaw !== 'all') {
    if (/^\d+$/.test(limitRaw)) {
      const parsed = Number.parseInt(limitRaw, 10)
      if (parsed >= 1) {
        limit = Math.min(parsed, MAX_MISTAKE_SESSION_QUESTIONS)
      }
    } else {
      hasInvalidParams = true
    }
  }

  // Mặc định giữ đúng thứ tự bảng (shuffle = false) trừ khi bật shuffle=1
  const shuffleQuestions = firstValue(params['shuffle']) === '1'

  const parsedIds = parseUuidList(params['ids'], MAX_SELECTED_PRACTICE_IDS)
  if (parsedIds.hasInvalid) hasInvalidParams = true

  const nonceRaw = firstValue(params['n'])?.trim()

  return {
    filter: {
      status,
      folderId,
      tagIds: parsedTags.ids,
      tagMatchMode,
      query,
    },
    sortField,
    sortDirection,
    limit,
    shuffleQuestions,
    selectedQuestionIds: parsedIds.ids,
    nonce: nonceRaw ? nonceRaw.slice(0, 32) : null,
    hasInvalidParams,
  }
}

export interface MistakeUrlOptions {
  status?: MistakeStatus
  folderId?: string | null
  tagIds?: readonly string[]
  tagMatchMode?: TagMatchMode
  query?: string
  sortField?: MistakeSortField
  sortDirection?: MistakeSortDirection
  limit?: number | 'all' | null
  shuffleQuestions?: boolean
  selectedQuestionIds?: readonly string[]
  nonce?: string | null
}

function buildMistakeQueryString(
  options: MistakeUrlOptions,
  includePracticeParams: boolean,
): string {
  const params = new URLSearchParams()

  if (!includePracticeParams && options.status === 'RESOLVED') {
    params.set('status', 'resolved')
  }
  if (options.folderId) {
    params.set('folderId', options.folderId)
  }
  if (options.tagIds && options.tagIds.length > 0) {
    params.set('tagIds', options.tagIds.join(','))
    if (options.tagMatchMode === 'all') {
      params.set('tagMode', 'all')
    }
  }
  const trimmedQuery = options.query?.trim()
  if (trimmedQuery) {
    params.set('q', trimmedQuery)
  }

  const sortField = options.sortField ?? 'lastWrongAt'
  const defaultDir: MistakeSortDirection = sortField === 'quizSetTitle' ? 'asc' : 'desc'
  const sortDirection = options.sortDirection ?? defaultDir
  if (sortField !== 'lastWrongAt') {
    params.set('sort', sortField)
  }
  if (sortDirection !== defaultDir) {
    params.set('dir', sortDirection)
  }

  if (includePracticeParams) {
    if (options.selectedQuestionIds && options.selectedQuestionIds.length > 0) {
      params.set('ids', options.selectedQuestionIds.slice(0, MAX_SELECTED_PRACTICE_IDS).join(','))
    }
    if (options.limit === 'all') {
      params.set('limit', 'all')
    } else if (typeof options.limit === 'number' && options.limit >= 1) {
      params.set('limit', String(Math.min(options.limit, MAX_MISTAKE_SESSION_QUESTIONS)))
    }
    if (options.shuffleQuestions) {
      params.set('shuffle', '1')
    }
    if (options.nonce) {
      params.set('n', options.nonce)
    }
  }

  return params.toString()
}

export function buildMistakesListUrl(options: MistakeUrlOptions = {}): string {
  const qs = buildMistakeQueryString(options, false)
  return qs ? `/mistakes?${qs}` : '/mistakes'
}

export function buildMistakePracticeUrl(options: MistakeUrlOptions = {}): string {
  const qs = buildMistakeQueryString(options, true)
  return qs ? `/mistakes/practice?${qs}` : '/mistakes/practice'
}

export function matchesMistakeTextQuery(
  item: Pick<MistakeItem, 'question' | 'quizSetTitle' | 'folderPath' | 'tags'>,
  query: string,
): boolean {
  const tokens = tokenizeSearchQuery(query)
  if (tokens.length === 0) return true

  const haystack = normalizeForSearch(
    [
      item.question.content,
      item.quizSetTitle,
      item.folderPath,
      ...item.tags.map((tag) => tag.name),
    ].join(' '),
  )

  return tokens.every((token) => haystack.includes(token))
}

export function compareMistakeItems(
  a: Pick<MistakeItem, 'id' | 'lastWrongAtIso' | 'wrongCount' | 'quizSetTitle' | 'question'>,
  b: Pick<MistakeItem, 'id' | 'lastWrongAtIso' | 'wrongCount' | 'quizSetTitle' | 'question'>,
  sortField: MistakeSortField,
  sortDirection: MistakeSortDirection,
): number {
  const dir = sortDirection === 'asc' ? 1 : -1

  if (sortField === 'wrongCount') {
    if (a.wrongCount !== b.wrongCount) {
      return (a.wrongCount - b.wrongCount) * dir
    }
  } else if (sortField === 'quizSetTitle') {
    const titleOrder = a.quizSetTitle.localeCompare(b.quizSetTitle, 'vi', { sensitivity: 'base' })
    if (titleOrder !== 0) {
      return titleOrder * dir
    }
    if (a.question.position !== b.question.position) {
      return (a.question.position - b.question.position) * dir
    }
  } else {
    const aTime = Date.parse(a.lastWrongAtIso)
    const bTime = Date.parse(b.lastWrongAtIso)
    if (aTime !== bTime) {
      return (aTime - bTime) * dir
    }
  }

  // Deterministic tie-breakers
  const aLast = Date.parse(a.lastWrongAtIso)
  const bLast = Date.parse(b.lastWrongAtIso)
  if (aLast !== bLast) {
    return bLast - aLast
  }
  if (a.wrongCount !== b.wrongCount) {
    return b.wrongCount - a.wrongCount
  }
  return a.id.localeCompare(b.id)
}

export function filterMistakeItems(
  items: readonly MistakeItem[],
  filter: MistakeFilter,
): MistakeItem[] {
  const targetFolderId = filter.folderId?.toLowerCase() ?? null
  const selectedTagIds = filter.tagIds.map((id) => id.toLowerCase())

  return items.filter((item) => {
    if (item.status !== filter.status) {
      return false
    }
    if (
      targetFolderId !== null &&
      !item.folderAncestorIds.some((ancestorId) => ancestorId.toLowerCase() === targetFolderId)
    ) {
      return false
    }
    if (selectedTagIds.length > 0) {
      const itemTagSet = new Set(item.tags.map((tag) => tag.id.toLowerCase()))
      if (!matchesTagFilter(itemTagSet, selectedTagIds, filter.tagMatchMode)) {
        return false
      }
    }
    if (filter.query.trim().length > 0 && !matchesMistakeTextQuery(item, filter.query)) {
      return false
    }
    return true
  })
}

export function filterAndSortMistakeItems(
  items: readonly MistakeItem[],
  filter: MistakeFilter,
  sortField: MistakeSortField,
  sortDirection: MistakeSortDirection,
): MistakeItem[] {
  return filterMistakeItems(items, filter).sort((a, b) =>
    compareMistakeItems(a, b, sortField, sortDirection),
  )
}
