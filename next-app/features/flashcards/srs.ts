import type {
  FlashcardProgressView,
  FlashcardRating,
  FlashcardStudyCard,
  SupportedFlashcardStatus,
} from './schemas'

export const MAX_SRS_INTERVAL_DAYS = 180
export const MASTERED_INTERVAL_THRESHOLD_DAYS = 7

export interface SrsProgressSnapshot {
  status: SupportedFlashcardStatus
  intervalDays: number
  streak: number
  reviewCount: number
  lapseCount: number
  dueAt: Date | null
  lastReviewedAt: Date | null
}

export interface ComputedSrsState {
  status: SupportedFlashcardStatus
  intervalDays: number
  streak: number
  reviewCount: number
  lapseCount: number
  dueAt: Date
  lastReviewedAt: Date
}

export interface ComputeNextSrsOptions {
  now?: Date
  hadAgainInSession?: boolean
}

/**
 * Computes UTC 00:00:00 of the calendar date `intervalDays` after `now`.
 * For any `intervalDays >= 1`, this timestamp is strictly greater than `now`,
 * deterministic across host/Docker timezones, and makes "1 ngày" cards ready
 * right at the start of the next day.
 */
export function addCalendarDaysUtcStart(now: Date, intervalDays: number): Date {
  const safeDays = Math.max(1, Math.floor(intervalDays))
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + safeDays))
}

export function isCardDue(
  progress: { status: SupportedFlashcardStatus; dueAt: Date | string | null } | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!progress || progress.status === 'NEW' || progress.dueAt === null) {
    return true
  }
  const dueDate = progress.dueAt instanceof Date ? progress.dueAt : new Date(progress.dueAt)
  if (Number.isNaN(dueDate.getTime())) {
    return true
  }
  return dueDate.getTime() <= now.getTime()
}

export function toProgressView(
  progress: SrsProgressSnapshot | null | undefined,
  now: Date = new Date(),
): FlashcardProgressView {
  if (!progress) {
    return {
      status: 'NEW',
      intervalDays: 0,
      streak: 0,
      reviewCount: 0,
      lapseCount: 0,
      dueAt: null,
      lastReviewedAt: null,
      isDue: true,
    }
  }

  return {
    status: progress.status,
    intervalDays: progress.intervalDays,
    streak: progress.streak,
    reviewCount: progress.reviewCount,
    lapseCount: progress.lapseCount,
    dueAt: progress.dueAt ? progress.dueAt.toISOString() : null,
    lastReviewedAt: progress.lastReviewedAt ? progress.lastReviewedAt.toISOString() : null,
    isDue: isCardDue(progress, now),
  }
}

export function computeNextSrsState(
  current: SrsProgressSnapshot | null | undefined,
  rating: FlashcardRating,
  options: ComputeNextSrsOptions = {},
): ComputedSrsState {
  const now = options.now ?? new Date()
  const hadAgainInSession = options.hadAgainInSession ?? false

  const prevInterval = Math.max(0, current?.intervalDays ?? 0)
  const prevStreak = Math.max(0, current?.streak ?? 0)
  const prevReviewCount = Math.max(0, current?.reviewCount ?? 0)
  const prevLapseCount = Math.max(0, current?.lapseCount ?? 0)

  if (rating === 'AGAIN') {
    return {
      status: 'LEARNING',
      intervalDays: 0,
      streak: 0,
      reviewCount: prevReviewCount + 1,
      lapseCount: prevLapseCount + 1,
      dueAt: now,
      lastReviewedAt: now,
    }
  }

  if (rating === 'HARD') {
    const nextInterval = hadAgainInSession
      ? 1
      : prevInterval <= 0
        ? 1
        : Math.min(MAX_SRS_INTERVAL_DAYS, Math.max(1, Math.round(prevInterval * 1.2)))
    const nextStreak = hadAgainInSession ? 1 : Math.max(1, prevStreak)
    const status: SupportedFlashcardStatus =
      !hadAgainInSession && nextInterval >= MASTERED_INTERVAL_THRESHOLD_DAYS
        ? 'MASTERED'
        : 'LEARNING'

    return {
      status,
      intervalDays: nextInterval,
      streak: nextStreak,
      reviewCount: prevReviewCount + 1,
      lapseCount: prevLapseCount,
      dueAt: addCalendarDaysUtcStart(now, nextInterval),
      lastReviewedAt: now,
    }
  }

  // rating === 'GOOD'
  let nextInterval: number
  if (hadAgainInSession) {
    nextInterval = 1
  } else if (prevInterval <= 0) {
    nextInterval = 1
  } else if (prevInterval === 1) {
    nextInterval = 3
  } else if (prevInterval <= 3) {
    nextInterval = 7
  } else {
    nextInterval = Math.min(MAX_SRS_INTERVAL_DAYS, Math.round(prevInterval * 2))
  }

  const nextStreak = hadAgainInSession ? 1 : prevStreak + 1
  const status: SupportedFlashcardStatus =
    !hadAgainInSession && nextInterval >= MASTERED_INTERVAL_THRESHOLD_DAYS ? 'MASTERED' : 'LEARNING'

  return {
    status,
    intervalDays: nextInterval,
    streak: nextStreak,
    reviewCount: prevReviewCount + 1,
    lapseCount: prevLapseCount,
    dueAt: addCalendarDaysUtcStart(now, nextInterval),
    lastReviewedAt: now,
  }
}

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0) return 'Lặp lại'
  if (intervalDays === 1) return '1 ngày'
  return `${intervalDays} ngày`
}

export function previewNextIntervalLabels(
  current: FlashcardProgressView | SrsProgressSnapshot | null | undefined,
  hadAgainInSession: boolean,
  now: Date = new Date(),
): Record<FlashcardRating, string> {
  const snapshot: SrsProgressSnapshot | null = current
    ? {
        status: current.status,
        intervalDays: current.intervalDays,
        streak: current.streak,
        reviewCount: current.reviewCount,
        lapseCount: current.lapseCount,
        dueAt:
          current.dueAt === null
            ? null
            : current.dueAt instanceof Date
              ? current.dueAt
              : new Date(current.dueAt),
        lastReviewedAt:
          current.lastReviewedAt === null
            ? null
            : current.lastReviewedAt instanceof Date
              ? current.lastReviewedAt
              : new Date(current.lastReviewedAt),
      }
    : null

  const hardNext = computeNextSrsState(snapshot, 'HARD', { now, hadAgainInSession })
  const goodNext = computeNextSrsState(snapshot, 'GOOD', { now, hadAgainInSession })

  return {
    AGAIN: 'Lặp lại',
    HARD: formatIntervalLabel(hardNext.intervalDays),
    GOOD: formatIntervalLabel(goodNext.intervalDays),
  }
}

// ============================================================================
// Pure Study Session Queue Engine
// ============================================================================

export function shuffleCards<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const temp = copy[i]!
    copy[i] = copy[j]!
    copy[j] = temp
  }
  return copy
}

export interface StudySessionState {
  cardsById: Record<string, FlashcardStudyCard>
  initialCardIds: string[]
  queue: string[]
  completedIds: string[]
  hadAgainIds: string[]
  firstRatingByCardId: Record<string, FlashcardRating>
  totalReviewsDone: number
  isFlipped: boolean
  hintVisible: boolean
  choicesVisible: boolean
}

export function createStudySessionState(
  cards: readonly FlashcardStudyCard[],
  options: { shuffle?: boolean; rng?: () => number } = {},
): StudySessionState {
  const ordered = options.shuffle ? shuffleCards(cards, options.rng) : [...cards]
  const cardsById: Record<string, FlashcardStudyCard> = {}
  const initialCardIds: string[] = []

  for (const card of ordered) {
    const normalizedCard: FlashcardStudyCard =
      card.shuffleChoiceOptions && card.choiceOptions && card.choiceOptions.length > 1
        ? { ...card, choiceOptions: shuffleCards(card.choiceOptions, options.rng) }
        : card
    cardsById[card.id] = normalizedCard
    initialCardIds.push(card.id)
  }

  return {
    cardsById,
    initialCardIds,
    queue: [...initialCardIds],
    completedIds: [],
    hadAgainIds: [],
    firstRatingByCardId: {},
    totalReviewsDone: 0,
    isFlipped: false,
    hintVisible: false,
    choicesVisible: false,
  }
}

export function getCurrentStudyCard(state: StudySessionState): FlashcardStudyCard | null {
  const currentId = state.queue[0]
  if (!currentId) return null
  return state.cardsById[currentId] ?? null
}

export function applyStudyRating(
  state: StudySessionState,
  rating: FlashcardRating,
  updatedProgress?: FlashcardProgressView,
): StudySessionState {
  const currentId = state.queue[0]
  if (!currentId) {
    return state
  }

  const remainingQueue = state.queue.slice(1)
  const nextFirstRatings =
    state.firstRatingByCardId[currentId] === undefined
      ? { ...state.firstRatingByCardId, [currentId]: rating }
      : state.firstRatingByCardId

  const nextHadAgainIds =
    rating === 'AGAIN' && !state.hadAgainIds.includes(currentId)
      ? [...state.hadAgainIds, currentId]
      : state.hadAgainIds

  const nextQueue = rating === 'AGAIN' ? [...remainingQueue, currentId] : remainingQueue
  const nextCompletedIds =
    rating === 'AGAIN'
      ? state.completedIds
      : state.completedIds.includes(currentId)
        ? state.completedIds
        : [...state.completedIds, currentId]

  const currentCard = state.cardsById[currentId]
  const nextCardsById =
    updatedProgress && currentCard
      ? {
          ...state.cardsById,
          [currentId]: {
            ...currentCard,
            progress: updatedProgress,
          },
        }
      : state.cardsById

  return {
    ...state,
    cardsById: nextCardsById,
    queue: nextQueue,
    completedIds: nextCompletedIds,
    hadAgainIds: nextHadAgainIds,
    firstRatingByCardId: nextFirstRatings,
    totalReviewsDone: state.totalReviewsDone + 1,
    isFlipped: false,
    hintVisible: false,
    choicesVisible: false,
  }
}

export function patchCardInStudySession(
  state: StudySessionState,
  updated: {
    id: string
    front: string
    back: string
    hint: string | null
    frontImageUrl: string | null
    backImageUrl: string | null
  },
): StudySessionState {
  const existing = state.cardsById[updated.id]
  if (!existing) return state

  return {
    ...state,
    cardsById: {
      ...state.cardsById,
      [updated.id]: {
        ...existing,
        front: updated.front,
        back: updated.back,
        hint: updated.hint,
        frontImageUrl: updated.frontImageUrl,
        backImageUrl: updated.backImageUrl,
      },
    },
  }
}

export interface StudySummaryStats {
  totalUniqueCards: number
  totalReviewsDone: number
  firstGoodCount: number
  firstHardCount: number
  firstAgainCount: number
  rememberedPercent: number
  againCardIds: string[]
}

export function computeStudySummaryStats(state: StudySessionState): StudySummaryStats {
  const totalUniqueCards = state.initialCardIds.length
  let firstGoodCount = 0
  let firstHardCount = 0
  let firstAgainCount = 0
  const againCardIds: string[] = []

  for (const cardId of state.initialCardIds) {
    const firstRating = state.firstRatingByCardId[cardId]
    if (firstRating === 'GOOD') {
      firstGoodCount += 1
    } else if (firstRating === 'HARD') {
      firstHardCount += 1
    } else if (firstRating === 'AGAIN') {
      firstAgainCount += 1
      againCardIds.push(cardId)
    }
  }

  const rememberedPercent =
    totalUniqueCards > 0
      ? Math.round(((firstGoodCount + firstHardCount) / totalUniqueCards) * 100)
      : 0

  return {
    totalUniqueCards,
    totalReviewsDone: state.totalReviewsDone,
    firstGoodCount,
    firstHardCount,
    firstAgainCount,
    rememberedPercent,
    againCardIds,
  }
}
