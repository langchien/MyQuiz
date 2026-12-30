import { fisherYatesShuffle } from '@/features/quiz/engine'
import { MAX_CUSTOM_PRACTICE_QUESTIONS, type TagMatchMode } from './schemas'

export const SOURCE_TITLE_LIMIT = 200

export function dedupeIds(ids: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const id of ids) {
    const key = id.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      result.push(id)
    }
  }
  return result
}

/**
 * - Không chọn Tag nào: luôn khớp.
 * - `any` (OR): bộ đề có ít nhất một Tag trong danh sách chọn.
 * - `all` (AND): bộ đề có đầy đủ mọi Tag trong danh sách chọn.
 */
export function matchesTagFilter(
  quizSetTagIds: ReadonlySet<string>,
  selectedTagIds: readonly string[],
  mode: TagMatchMode,
): boolean {
  if (selectedTagIds.length === 0) {
    return true
  }
  return mode === 'all'
    ? selectedTagIds.every((tagId) => quizSetTagIds.has(tagId))
    : selectedTagIds.some((tagId) => quizSetTagIds.has(tagId))
}

/**
 * Lấy mẫu ngẫu nhiên không hoàn lại (dedupe theo `id`), tối đa `limit` phần tử
 * (`null` = tất cả, nhưng không vượt `MAX_CUSTOM_PRACTICE_QUESTIONS`).
 */
export function sampleQuestionsWithoutReplacement<T extends { id: string }>(
  questions: readonly T[],
  limit: number | null,
  rng: () => number = Math.random,
): T[] {
  const seen = new Set<string>()
  const unique: T[] = []
  for (const question of questions) {
    if (!seen.has(question.id)) {
      seen.add(question.id)
      unique.push(question)
    }
  }

  const cap = Math.min(
    limit === null ? MAX_CUSTOM_PRACTICE_QUESTIONS : Math.max(0, Math.floor(limit)),
    MAX_CUSTOM_PRACTICE_QUESTIONS,
  )
  return fisherYatesShuffle(unique, rng).slice(0, cap)
}

export interface CustomPracticeTitleInput {
  folderPathLabel: string | null
  tagNames: readonly string[]
  tagMatchMode: TagMatchMode
}

export function buildCustomPracticeTitle(input: CustomPracticeTitleInput): string {
  const { folderPathLabel, tagMode, tagNames } = {
    folderPathLabel: input.folderPathLabel?.trim() || null,
    tagMode: input.tagMatchMode,
    tagNames: input.tagNames.map((name) => name.trim()).filter((name) => name.length > 0),
  }

  const separator = tagMode === 'all' ? ' và ' : ' hoặc '
  const tagLabel = tagNames.map((name) => `#${name}`).join(separator)

  let body: string
  if (folderPathLabel && tagLabel) {
    body = `${folderPathLabel} · ${tagLabel}`
  } else if (folderPathLabel) {
    body = folderPathLabel
  } else if (tagLabel) {
    body = tagLabel
  } else {
    body = 'Toàn bộ kho đề'
  }

  const title = `Tổng hợp: ${body}`
  return title.length > SOURCE_TITLE_LIMIT ? `${title.slice(0, SOURCE_TITLE_LIMIT - 1)}…` : title
}

export type LimitChoice = '10' | '20' | '30' | '50' | 'all' | 'custom'

export interface ResolvedLimit {
  /** `false` khi ô nhập số tùy chỉnh không hợp lệ. */
  valid: boolean
  /** Giá trị `limit` đưa lên URL (`null` = tất cả). */
  limit: number | null
  /** Số câu thực tế của phiên sau khi chặn bởi pool và trần 500. */
  sessionCount: number
}

export function resolveCustomPracticeLimit(
  choice: LimitChoice,
  customLimitText: string,
  poolSize: number,
): ResolvedLimit {
  const maxCount = Math.min(Math.max(0, poolSize), MAX_CUSTOM_PRACTICE_QUESTIONS)

  if (choice === 'all') {
    return { valid: true, limit: null, sessionCount: maxCount }
  }

  let requested: number
  if (choice === 'custom') {
    const text = customLimitText.trim()
    if (!/^\d+$/.test(text)) {
      return { valid: false, limit: null, sessionCount: 0 }
    }
    requested = Number.parseInt(text, 10)
    if (requested < 1 || requested > MAX_CUSTOM_PRACTICE_QUESTIONS) {
      return { valid: false, limit: null, sessionCount: 0 }
    }
  } else {
    requested = Number.parseInt(choice, 10)
  }

  const limit = Math.min(requested, MAX_CUSTOM_PRACTICE_QUESTIONS)
  return { valid: true, limit, sessionCount: Math.min(limit, maxCount) }
}
