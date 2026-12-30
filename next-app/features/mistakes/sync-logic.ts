import type { MistakeResolveReason, MistakeStatus, MistakeSyncSummary } from './schemas'

export interface MistakeStateSnapshot {
  status: MistakeStatus
  wrongCount: number
  firstWrongAt: Date
  lastWrongAt: Date
  resolvedAt: Date | null
  resolvedReason: MistakeResolveReason | null
}

export interface MistakeAnswerEvent {
  isCorrect: boolean
  usedHint: boolean
  answeredAt: Date
}

export type MistakeTransitionEffect =
  'added' | 'incremented' | 'reopened' | 'auto_resolved' | 'kept_active_with_hint'

export interface MistakeTransition {
  effect: MistakeTransitionEffect
  shouldPersist: boolean
  nextState: MistakeStateSnapshot
}

export interface ReplayAttemptAnswerInput {
  id: string
  questionId: string | null
  isCorrect: boolean
  usedHint: boolean
  answeredAt: Date | string
}

export interface ReplayedMistakeRecord extends MistakeStateSnapshot {
  questionId: string
  createdAt: Date
  updatedAt: Date
}

export function createEmptyMistakeSyncSummary(): MistakeSyncSummary {
  return {
    addedCount: 0,
    reopenedCount: 0,
    incrementedCount: 0,
    autoResolvedCount: 0,
    keptWithHintCount: 0,
  }
}

export function hasMistakeSyncChanges(summary: MistakeSyncSummary | null | undefined): boolean {
  if (!summary) return false
  return (
    summary.addedCount > 0 ||
    summary.reopenedCount > 0 ||
    summary.incrementedCount > 0 ||
    summary.autoResolvedCount > 0 ||
    summary.keptWithHintCount > 0
  )
}

export function recordTransitionInSummary(
  summary: MistakeSyncSummary,
  effect: MistakeTransitionEffect,
): void {
  switch (effect) {
    case 'added':
      summary.addedCount += 1
      break
    case 'incremented':
      summary.incrementedCount += 1
      break
    case 'reopened':
      summary.reopenedCount += 1
      break
    case 'auto_resolved':
      summary.autoResolvedCount += 1
      break
    case 'kept_active_with_hint':
      summary.keptWithHintCount += 1
      break
  }
}

/**
 * Quy tắc vòng đời Kho câu sai (M10):
 * - Trả lời sai:
 *   - Chưa có bản ghi -> tạo mới ACTIVE (wrongCount = 1).
 *   - Đang ACTIVE -> tăng wrongCount, cập nhật lastWrongAt.
 *   - Đang RESOLVED -> mở lại ACTIVE, cộng dồn wrongCount, xóa resolvedAt/resolvedReason.
 * - Trả lời đúng KHÔNG dùng gợi ý:
 *   - Đang ACTIVE -> tự động gỡ sang RESOLVED (resolvedReason = AUTO_CORRECT), giữ nguyên wrongCount.
 *   - Chưa có hoặc đã RESOLVED -> không thay đổi.
 * - Trả lời đúng CÓ dùng gợi ý:
 *   - Đang ACTIVE -> giữ lại trong kho (không tự gỡ, không tăng wrongCount).
 *   - Chưa có hoặc đã RESOLVED -> không thay đổi.
 */
export function applyAnswerToMistakeState(
  current: MistakeStateSnapshot | null,
  event: MistakeAnswerEvent,
): MistakeTransition | null {
  const { isCorrect, usedHint, answeredAt } = event

  if (!isCorrect) {
    if (!current) {
      return {
        effect: 'added',
        shouldPersist: true,
        nextState: {
          status: 'ACTIVE',
          wrongCount: 1,
          firstWrongAt: answeredAt,
          lastWrongAt: answeredAt,
          resolvedAt: null,
          resolvedReason: null,
        },
      }
    }

    const firstWrongAt =
      answeredAt.getTime() < current.firstWrongAt.getTime() ? answeredAt : current.firstWrongAt
    const lastWrongAt =
      answeredAt.getTime() > current.lastWrongAt.getTime() ? answeredAt : current.lastWrongAt

    return {
      effect: current.status === 'RESOLVED' ? 'reopened' : 'incremented',
      shouldPersist: true,
      nextState: {
        status: 'ACTIVE',
        wrongCount: current.wrongCount + 1,
        firstWrongAt,
        lastWrongAt,
        resolvedAt: null,
        resolvedReason: null,
      },
    }
  }

  if (!current || current.status !== 'ACTIVE') {
    return null
  }

  if (usedHint) {
    return {
      effect: 'kept_active_with_hint',
      shouldPersist: false,
      nextState: current,
    }
  }

  return {
    effect: 'auto_resolved',
    shouldPersist: true,
    nextState: {
      status: 'RESOLVED',
      wrongCount: current.wrongCount,
      firstWrongAt: current.firstWrongAt,
      lastWrongAt: current.lastWrongAt,
      resolvedAt: answeredAt,
      resolvedReason: 'AUTO_CORRECT',
    },
  }
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value)
}

/**
 * Replay danh sách AttemptAnswer theo đúng thứ tự thời gian (answeredAt ASC, id ASC)
 * để tái tạo trạng thái Kho câu sai nhất quán với quy tắc M10 và SQL backfill.
 * Nếu cung cấp `allowedQuestionIds`, chỉ replay các câu hỏi còn tồn tại trong tập đó.
 */
export function replayAttemptAnswersForMistakes(
  answers: readonly ReplayAttemptAnswerInput[],
  allowedQuestionIds?: ReadonlySet<string>,
): Map<string, ReplayedMistakeRecord> {
  const normalized: Array<{
    id: string
    questionId: string
    questionKey: string
    isCorrect: boolean
    usedHint: boolean
    answeredAt: Date
    answeredAtMs: number
  }> = []

  for (const ans of answers) {
    if (!ans.questionId) continue
    const questionKey = ans.questionId.toLowerCase()
    if (allowedQuestionIds && !allowedQuestionIds.has(questionKey)) {
      continue
    }
    const answeredAt = toDate(ans.answeredAt)
    const answeredAtMs = answeredAt.getTime()
    if (Number.isNaN(answeredAtMs)) continue

    normalized.push({
      id: ans.id,
      questionId: ans.questionId,
      questionKey,
      isCorrect: ans.isCorrect,
      usedHint: ans.usedHint,
      answeredAt,
      answeredAtMs,
    })
  }

  normalized.sort((a, b) => {
    if (a.answeredAtMs !== b.answeredAtMs) {
      return a.answeredAtMs - b.answeredAtMs
    }
    return a.id.localeCompare(b.id)
  })

  const stateByQuestionKey = new Map<string, ReplayedMistakeRecord>()

  for (const item of normalized) {
    const existing = stateByQuestionKey.get(item.questionKey) ?? null
    const transition = applyAnswerToMistakeState(existing, {
      isCorrect: item.isCorrect,
      usedHint: item.usedHint,
      answeredAt: item.answeredAt,
    })
    if (!transition || !transition.shouldPersist) {
      continue
    }

    const next = transition.nextState
    stateByQuestionKey.set(item.questionKey, {
      questionId: existing?.questionId ?? item.questionId,
      status: next.status,
      wrongCount: next.wrongCount,
      firstWrongAt: next.firstWrongAt,
      lastWrongAt: next.lastWrongAt,
      resolvedAt: next.resolvedAt,
      resolvedReason: next.resolvedReason,
      createdAt: existing?.createdAt ?? next.firstWrongAt,
      updatedAt: next.resolvedAt ?? next.lastWrongAt,
    })
  }

  return stateByQuestionKey
}
