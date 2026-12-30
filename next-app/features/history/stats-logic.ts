import { normalizeForSearch, tokenizeSearchQuery } from '@/features/search/search-filter'
import {
  DEFAULT_STATS_TIMEZONE,
  MAX_STATS_QUERY_LENGTH,
  type AttemptSourceType,
  type DailyActivityPoint,
  type OutcomeBreakdown,
  type RecentAttemptItem,
  type StatsSourceFilter,
  type StatsTimeRange,
  type WeakQuizSetStat,
  type WeakTagStat,
} from './schemas'

export type RawStatsSearchParams = Record<string, string | string[] | undefined>

export interface ParsedStatsSearchParams {
  range: StatsTimeRange
  source: StatsSourceFilter
  query: string
}

function firstParamValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export function parseStatsSearchParams(raw: RawStatsSearchParams): ParsedStatsSearchParams {
  const rangeRaw = firstParamValue(raw['range'])?.trim().toLowerCase()
  const range: StatsTimeRange =
    rangeRaw === '7d' || rangeRaw === '30d' || rangeRaw === 'all' ? rangeRaw : 'all'

  const sourceRaw = firstParamValue(raw['source'])?.trim().toUpperCase()
  let source: StatsSourceFilter = 'ALL'
  if (
    sourceRaw === 'QUIZ_SET' ||
    sourceRaw === 'CUSTOM_PRACTICE' ||
    sourceRaw === 'MISTAKE_REVIEW'
  ) {
    source = sourceRaw
  }

  const query = (firstParamValue(raw['q']) ?? '').trim().slice(0, MAX_STATS_QUERY_LENGTH)

  return { range, source, query }
}

export interface StatsUrlOptions {
  range?: StatsTimeRange
  source?: StatsSourceFilter
  query?: string
}

export function buildStatsUrl(options: StatsUrlOptions = {}): string {
  const params = new URLSearchParams()
  if (options.range && options.range !== 'all') {
    params.set('range', options.range)
  }
  if (options.source && options.source !== 'ALL') {
    params.set('source', options.source)
  }
  const trimmedQuery = options.query?.trim()
  if (trimmedQuery) {
    params.set('q', trimmedQuery.slice(0, MAX_STATS_QUERY_LENGTH))
  }
  const qs = params.toString()
  return qs ? `/stats?${qs}` : '/stats'
}

export function computeOutcomeBreakdown(counts: {
  total: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
}): OutcomeBreakdown {
  const { total, correctWithoutHintCount, correctWithHintCount, wrongCount } = counts
  if (total <= 0) {
    return {
      accuracyPercent: 0,
      independentAccuracyPercent: 0,
      hintRatePercent: 0,
      wrongRatePercent: 0,
      struggleRatePercent: 0,
    }
  }

  return {
    accuracyPercent: Math.round(((correctWithoutHintCount + correctWithHintCount) / total) * 100),
    independentAccuracyPercent: Math.round((correctWithoutHintCount / total) * 100),
    hintRatePercent: Math.round((correctWithHintCount / total) * 100),
    wrongRatePercent: Math.round((wrongCount / total) * 100),
    struggleRatePercent: Math.round(((wrongCount + correctWithHintCount) / total) * 100),
  }
}

function getDatePartsInTimeZone(
  date: Date,
  timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })

  const parts = formatter.formatToParts(date)
  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const raw = parts.find((part) => part.type === type)?.value ?? '0'
    return Number.parseInt(raw, 10)
  }

  const hour = read('hour')
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: hour === 24 ? 0 : hour,
    minute: read('minute'),
    second: read('second'),
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatDateKeyInTimeZone(
  date: Date,
  timeZone: string = DEFAULT_STATS_TIMEZONE,
): string {
  const parts = getDatePartsInTimeZone(date, timeZone)
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [yearStr, monthStr, dayStr] = dateKey.split('-')
  const year = Number.parseInt(yearStr ?? '1970', 10)
  const month = Number.parseInt(monthStr ?? '1', 10)
  const day = Number.parseInt(dayStr ?? '1', 10)
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays))
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`
}

function formatShortDayLabel(dateKey: string): string {
  const [, monthStr, dayStr] = dateKey.split('-')
  return `${dayStr ?? '01'}/${monthStr ?? '01'}`
}

/**
 * Chuyển mốc `00:00:00.000` của một ngày lịch (`YYYY-MM-DD`) trong `timeZone`
 * sang đối tượng `Date` UTC tương ứng (xử lý cả múi giờ cố định và DST).
 */
export function getStartOfDayUtc(dateKey: string, timeZone: string = DEFAULT_STATS_TIMEZONE): Date {
  const [yearStr, monthStr, dayStr] = dateKey.split('-')
  const year = Number.parseInt(yearStr ?? '1970', 10)
  const month = Number.parseInt(monthStr ?? '1', 10)
  const day = Number.parseInt(dayStr ?? '1', 10)

  const targetUtcWall = Date.UTC(year, month - 1, day, 0, 0, 0)

  const computeOffsetMs = (candidateMs: number): number => {
    const p = getDatePartsInTimeZone(new Date(candidateMs), timeZone)
    const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
    return wallAsUtc - candidateMs
  }

  const firstOffset = computeOffsetMs(targetUtcWall)
  const firstGuess = targetUtcWall - firstOffset
  const secondOffset = computeOffsetMs(firstGuess)
  return new Date(targetUtcWall - secondOffset)
}

export function getDaysForTimeRange(range: StatsTimeRange): number | null {
  if (range === '7d') return 7
  if (range === '30d') return 30
  return null
}

export function getDailyChartWindowDays(range: StatsTimeRange): number {
  return range === '7d' ? 7 : 14
}

export function resolveDailyWindowCutoff(
  days: number,
  now: Date = new Date(),
  timeZone: string = DEFAULT_STATS_TIMEZONE,
): Date {
  const safeDays = Math.max(1, Math.floor(days))
  const todayKey = formatDateKeyInTimeZone(now, timeZone)
  const startKey = shiftDateKey(todayKey, -(safeDays - 1))
  return getStartOfDayUtc(startKey, timeZone)
}

/**
 * Trả về mốc `completedAt >= cutoff` cho bộ lọc `7d` (7 ngày gần nhất tính cả hôm nay)
 * hoặc `30d` (30 ngày gần nhất tính cả hôm nay) theo `timeZone`; trả `null` cho `all`.
 */
export function resolveTimeRangeCutoff(
  range: StatsTimeRange,
  now: Date = new Date(),
  timeZone: string = DEFAULT_STATS_TIMEZONE,
): Date | null {
  const days = getDaysForTimeRange(range)
  if (days === null) return null
  return resolveDailyWindowCutoff(days, now, timeZone)
}

export interface DailyActivityInputAttempt {
  completedAt: Date
  totalQuestions: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
}

export function buildDailyActivitySeries(
  attempts: readonly DailyActivityInputAttempt[],
  options: {
    days: number
    now?: Date
    timeZone?: string
  },
): DailyActivityPoint[] {
  const days = Math.max(1, Math.floor(options.days))
  const now = options.now ?? new Date()
  const timeZone = options.timeZone ?? DEFAULT_STATS_TIMEZONE
  const todayKey = formatDateKeyInTimeZone(now, timeZone)

  const points: DailyActivityPoint[] = []
  const byKey = new Map<string, DailyActivityPoint>()

  for (let offset = -(days - 1); offset <= 0; offset += 1) {
    const dateKey = shiftDateKey(todayKey, offset)
    const point: DailyActivityPoint = {
      dateKey,
      label: formatShortDayLabel(dateKey),
      attemptCount: 0,
      totalQuestions: 0,
      correctWithoutHintCount: 0,
      correctWithHintCount: 0,
      wrongCount: 0,
    }
    points.push(point)
    byKey.set(dateKey, point)
  }

  for (const attempt of attempts) {
    const key = formatDateKeyInTimeZone(attempt.completedAt, timeZone)
    const bucket = byKey.get(key)
    if (!bucket) continue
    bucket.attemptCount += 1
    bucket.totalQuestions += attempt.totalQuestions
    bucket.correctWithoutHintCount += attempt.correctWithoutHintCount
    bucket.correctWithHintCount += attempt.correctWithHintCount
    bucket.wrongCount += attempt.wrongCount
  }

  return points
}

export interface RawQuizSetAnswerAgg {
  quizSetId: string
  title: string
  folderId: string
  totalAnswered: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
  lastPracticedAt: Date | null
}

export interface ActiveMistakeQuizSetInfo {
  quizSetId: string
  title: string
  folderId: string
  activeMistakeCount: number
}

function getStruggleSortScore(item: {
  totalAnswered: number
  wrongCount: number
  correctWithHintCount: number
  activeMistakeCount: number
}): number {
  if (item.totalAnswered > 0) {
    return (item.wrongCount + item.correctWithHintCount) / item.totalAnswered
  }
  return item.activeMistakeCount > 0 ? 1 : 0
}

export function rankWeakQuizSets(params: {
  answerRows: readonly RawQuizSetAnswerAgg[]
  activeMistakesBySet: ReadonlyMap<string, ActiveMistakeQuizSetInfo>
  folderPathById: ReadonlyMap<string, string>
  includeActiveMistakeOnly: boolean
}): WeakQuizSetStat[] {
  const { answerRows, activeMistakesBySet, folderPathById, includeActiveMistakeOnly } = params
  const merged = new Map<string, WeakQuizSetStat>()

  for (const row of answerRows) {
    const activeMistakeCount = activeMistakesBySet.get(row.quizSetId)?.activeMistakeCount ?? 0
    if (row.wrongCount === 0 && row.correctWithHintCount === 0 && activeMistakeCount === 0) {
      continue
    }

    const breakdown = computeOutcomeBreakdown({
      total: row.totalAnswered,
      correctWithoutHintCount: row.correctWithoutHintCount,
      correctWithHintCount: row.correctWithHintCount,
      wrongCount: row.wrongCount,
    })

    merged.set(row.quizSetId, {
      quizSetId: row.quizSetId,
      title: row.title,
      folderId: row.folderId,
      folderPath: folderPathById.get(row.folderId) ?? 'Thư mục',
      totalAnswered: row.totalAnswered,
      correctWithoutHintCount: row.correctWithoutHintCount,
      correctWithHintCount: row.correctWithHintCount,
      wrongCount: row.wrongCount,
      activeMistakeCount,
      lastPracticedAtIso: row.lastPracticedAt ? row.lastPracticedAt.toISOString() : null,
      ...breakdown,
    })
  }

  if (includeActiveMistakeOnly) {
    for (const info of activeMistakesBySet.values()) {
      if (info.activeMistakeCount <= 0 || merged.has(info.quizSetId)) continue
      const breakdown = computeOutcomeBreakdown({
        total: 0,
        correctWithoutHintCount: 0,
        correctWithHintCount: 0,
        wrongCount: 0,
      })
      merged.set(info.quizSetId, {
        quizSetId: info.quizSetId,
        title: info.title,
        folderId: info.folderId,
        folderPath: folderPathById.get(info.folderId) ?? 'Thư mục',
        totalAnswered: 0,
        correctWithoutHintCount: 0,
        correctWithHintCount: 0,
        wrongCount: 0,
        activeMistakeCount: info.activeMistakeCount,
        lastPracticedAtIso: null,
        ...breakdown,
      })
    }
  }

  return [...merged.values()].sort((a, b) => {
    const scoreDiff = getStruggleSortScore(b) - getStruggleSortScore(a)
    if (Math.abs(scoreDiff) > 1e-9) return scoreDiff > 0 ? 1 : -1
    if (b.activeMistakeCount !== a.activeMistakeCount) {
      return b.activeMistakeCount - a.activeMistakeCount
    }
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount
    if (b.totalAnswered !== a.totalAnswered) return b.totalAnswered - a.totalAnswered
    const titleCmp = a.title.localeCompare(b.title, 'vi', { sensitivity: 'base' })
    if (titleCmp !== 0) return titleCmp
    return a.quizSetId.localeCompare(b.quizSetId)
  })
}

export interface RawTagAnswerAgg {
  tagId: string
  name: string
  totalAnswered: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
  lastPracticedAt: Date | null
}

export interface ActiveMistakeTagInfo {
  tagId: string
  name: string
  activeMistakeCount: number
}

export function rankWeakTags(params: {
  answerRows: readonly RawTagAnswerAgg[]
  activeMistakesByTag: ReadonlyMap<string, ActiveMistakeTagInfo>
  quizSetCountByTag: ReadonlyMap<string, number>
  includeActiveMistakeOnly: boolean
}): WeakTagStat[] {
  const { answerRows, activeMistakesByTag, quizSetCountByTag, includeActiveMistakeOnly } = params
  const merged = new Map<string, WeakTagStat>()

  for (const row of answerRows) {
    const activeMistakeCount = activeMistakesByTag.get(row.tagId)?.activeMistakeCount ?? 0
    if (row.wrongCount === 0 && row.correctWithHintCount === 0 && activeMistakeCount === 0) {
      continue
    }

    const breakdown = computeOutcomeBreakdown({
      total: row.totalAnswered,
      correctWithoutHintCount: row.correctWithoutHintCount,
      correctWithHintCount: row.correctWithHintCount,
      wrongCount: row.wrongCount,
    })

    merged.set(row.tagId, {
      tagId: row.tagId,
      name: row.name,
      quizSetCount: quizSetCountByTag.get(row.tagId) ?? 0,
      totalAnswered: row.totalAnswered,
      correctWithoutHintCount: row.correctWithoutHintCount,
      correctWithHintCount: row.correctWithHintCount,
      wrongCount: row.wrongCount,
      activeMistakeCount,
      lastPracticedAtIso: row.lastPracticedAt ? row.lastPracticedAt.toISOString() : null,
      ...breakdown,
    })
  }

  if (includeActiveMistakeOnly) {
    for (const info of activeMistakesByTag.values()) {
      if (info.activeMistakeCount <= 0 || merged.has(info.tagId)) continue
      const breakdown = computeOutcomeBreakdown({
        total: 0,
        correctWithoutHintCount: 0,
        correctWithHintCount: 0,
        wrongCount: 0,
      })
      merged.set(info.tagId, {
        tagId: info.tagId,
        name: info.name,
        quizSetCount: quizSetCountByTag.get(info.tagId) ?? 0,
        totalAnswered: 0,
        correctWithoutHintCount: 0,
        correctWithHintCount: 0,
        wrongCount: 0,
        activeMistakeCount: info.activeMistakeCount,
        lastPracticedAtIso: null,
        ...breakdown,
      })
    }
  }

  return [...merged.values()].sort((a, b) => {
    const scoreDiff = getStruggleSortScore(b) - getStruggleSortScore(a)
    if (Math.abs(scoreDiff) > 1e-9) return scoreDiff > 0 ? 1 : -1
    if (b.activeMistakeCount !== a.activeMistakeCount) {
      return b.activeMistakeCount - a.activeMistakeCount
    }
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount
    if (b.totalAnswered !== a.totalAnswered) return b.totalAnswered - a.totalAnswered
    const nameCmp = a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' })
    if (nameCmp !== 0) return nameCmp
    return a.tagId.localeCompare(b.tagId)
  })
}

export function filterRecentAttempts(
  items: readonly RecentAttemptItem[],
  filter: { source: StatsSourceFilter; query: string },
): RecentAttemptItem[] {
  const tokens = tokenizeSearchQuery(filter.query)

  return items.filter((item) => {
    if (filter.source !== 'ALL' && item.sourceType !== filter.source) {
      return false
    }
    if (tokens.length > 0) {
      const haystack = normalizeForSearch(
        [item.sourceTitle, item.quizSetTitleCurrent ?? ''].join(' '),
      )
      if (!tokens.every((token) => haystack.includes(token))) {
        return false
      }
    }
    return true
  })
}

export function getAttemptSourceLabel(sourceType: AttemptSourceType): string {
  if (sourceType === 'CUSTOM_PRACTICE') return 'Tổng hợp'
  if (sourceType === 'MISTAKE_REVIEW') return 'Kho câu sai'
  return 'Bộ đề'
}
