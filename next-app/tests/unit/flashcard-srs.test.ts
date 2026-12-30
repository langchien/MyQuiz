import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { FlashcardStudyCard } from '../../features/flashcards/schemas'
import {
  MASTERED_INTERVAL_THRESHOLD_DAYS,
  MAX_SRS_INTERVAL_DAYS,
  addCalendarDaysUtcStart,
  applyStudyRating,
  computeNextSrsState,
  computeStudySummaryStats,
  createStudySessionState,
  formatIntervalLabel,
  getCurrentStudyCard,
  isCardDue,
  patchCardInStudySession,
  previewNextIntervalLabels,
  toProgressView,
} from '../../features/flashcards/srs'

function makeCard(id: string, front = `Front ${id}`): FlashcardStudyCard {
  return {
    id,
    deckId: '0195b000-0000-7000-8000-000000000001',
    deckTitle: 'Deck Test',
    front,
    back: `Back ${id}`,
    hint: `Hint ${id}`,
    frontImageUrl: null,
    backImageUrl: null,
    position: 0,
    progress: toProgressView(null),
  }
}

describe('flashcard SRS engine', () => {
  it('schedules future due dates at UTC midnight strictly after now', () => {
    const morning = new Date('2026-12-30T00:00:00.000Z')
    const lateNight = new Date('2026-12-30T23:59:59.999Z')

    const nextMorning = addCalendarDaysUtcStart(morning, 1)
    const nextLateNight = addCalendarDaysUtcStart(lateNight, 1)

    assert.equal(nextMorning.toISOString(), '2026-12-31T00:00:00.000Z')
    assert.equal(nextLateNight.toISOString(), '2026-12-31T00:00:00.000Z')
    assert.ok(nextMorning.getTime() > morning.getTime())
    assert.ok(nextLateNight.getTime() > lateNight.getTime())
  })

  it('computes GOOD progression 0 -> 1 -> 3 -> 7 -> 14 -> ... capped at MAX_SRS_INTERVAL_DAYS', () => {
    const now = new Date('2026-12-30T10:00:00.000Z')

    const s1 = computeNextSrsState(null, 'GOOD', { now })
    assert.equal(s1.intervalDays, 1)
    assert.equal(s1.streak, 1)
    assert.equal(s1.status, 'LEARNING')
    assert.equal(s1.reviewCount, 1)
    assert.equal(s1.lapseCount, 0)
    assert.equal(isCardDue(s1, now), false)

    const s2 = computeNextSrsState(s1, 'GOOD', { now: s1.dueAt })
    assert.equal(s2.intervalDays, 3)
    assert.equal(s2.streak, 2)
    assert.equal(s2.status, 'LEARNING')

    const s3 = computeNextSrsState(s2, 'GOOD', { now: s2.dueAt })
    assert.equal(s3.intervalDays, 7)
    assert.equal(s3.streak, 3)
    assert.equal(s3.status, 'MASTERED')
    assert.ok(s3.intervalDays >= MASTERED_INTERVAL_THRESHOLD_DAYS)

    const s4 = computeNextSrsState(s3, 'GOOD', { now: s3.dueAt })
    assert.equal(s4.intervalDays, 14)
    assert.equal(s4.status, 'MASTERED')

    const capped = computeNextSrsState(
      { ...s4, intervalDays: 120 },
      'GOOD',
      { now: s4.dueAt },
    )
    assert.equal(capped.intervalDays, MAX_SRS_INTERVAL_DAYS)
  })

  it('resets streak and increments lapseCount on AGAIN, and caps re-queued graduation at 1 day', () => {
    const now = new Date('2026-12-30T10:00:00.000Z')
    const mastered = {
      status: 'MASTERED' as const,
      intervalDays: 14,
      streak: 4,
      reviewCount: 4,
      lapseCount: 0,
      dueAt: now,
      lastReviewedAt: new Date('2026-12-16T10:00:00.000Z'),
    }

    const failed = computeNextSrsState(mastered, 'AGAIN', { now })
    assert.equal(failed.status, 'LEARNING')
    assert.equal(failed.intervalDays, 0)
    assert.equal(failed.streak, 0)
    assert.equal(failed.lapseCount, 1)
    assert.equal(failed.reviewCount, 5)
    assert.equal(isCardDue(failed, now), true)

    // Passing in the same session after an AGAIN graduates to 1 day (LEARNING)
    const graduatedGood = computeNextSrsState(failed, 'GOOD', {
      now,
      hadAgainInSession: true,
    })
    assert.equal(graduatedGood.intervalDays, 1)
    assert.equal(graduatedGood.streak, 1)
    assert.equal(graduatedGood.status, 'LEARNING')
    assert.equal(isCardDue(graduatedGood, now), false)

    const graduatedHard = computeNextSrsState(mastered, 'HARD', {
      now,
      hadAgainInSession: true,
    })
    assert.equal(graduatedHard.intervalDays, 1)
    assert.equal(graduatedHard.status, 'LEARNING')
  })

  it('computes HARD progression gently and formats preview interval labels', () => {
    const now = new Date('2026-12-30T10:00:00.000Z')
    const hardFromNew = computeNextSrsState(null, 'HARD', { now })
    assert.equal(hardFromNew.intervalDays, 1)
    assert.equal(hardFromNew.status, 'LEARNING')

    const hardFromTen = computeNextSrsState(
      {
        status: 'MASTERED',
        intervalDays: 10,
        streak: 3,
        reviewCount: 3,
        lapseCount: 0,
        dueAt: now,
        lastReviewedAt: now,
      },
      'HARD',
      { now },
    )
    assert.equal(hardFromTen.intervalDays, 12)
    assert.equal(hardFromTen.status, 'MASTERED')

    assert.equal(formatIntervalLabel(0), 'Lặp lại')
    assert.equal(formatIntervalLabel(1), '1 ngày')
    assert.equal(formatIntervalLabel(7), '7 ngày')

    const labels = previewNextIntervalLabels(null, false, now)
    assert.deepEqual(labels, { AGAIN: 'Lặp lại', HARD: '1 ngày', GOOD: '1 ngày' })
  })

  it('re-queues AGAIN cards to end of session and preserves first-pass summary statistics', () => {
    const c1 = makeCard('c1')
    const c2 = makeCard('c2')
    const c3 = makeCard('c3')

    let session = createStudySessionState([c1, c2, c3], { shuffle: false })
    assert.equal(getCurrentStudyCard(session)?.id, 'c1')

    // c1 rated AGAIN -> pushed to back of queue
    session = applyStudyRating(session, 'AGAIN')
    assert.deepEqual(session.queue, ['c2', 'c3', 'c1'])
    assert.deepEqual(session.hadAgainIds, ['c1'])
    assert.equal(session.completedIds.length, 0)

    // c2 rated HARD -> completed
    session = applyStudyRating(session, 'HARD')
    assert.deepEqual(session.queue, ['c3', 'c1'])
    assert.deepEqual(session.completedIds, ['c2'])

    // c3 rated GOOD -> completed
    session = applyStudyRating(session, 'GOOD')
    assert.deepEqual(session.queue, ['c1'])

    // Quick-edit c1 mid-session preserves queue and updates content
    session = patchCardInStudySession(session, {
      id: 'c1',
      front: 'Updated Front c1',
      back: 'Updated Back c1',
      hint: null,
      frontImageUrl: null,
      backImageUrl: null,
    })
    assert.equal(getCurrentStudyCard(session)?.front, 'Updated Front c1')

    // c1 finally rated GOOD -> completes session; firstRatingByCardId still records AGAIN!
    session = applyStudyRating(session, 'GOOD')
    assert.equal(session.queue.length, 0)

    const summary = computeStudySummaryStats(session)
    assert.equal(summary.totalUniqueCards, 3)
    assert.equal(summary.totalReviewsDone, 4)
    assert.equal(summary.firstGoodCount, 1)
    assert.equal(summary.firstHardCount, 1)
    assert.equal(summary.firstAgainCount, 1)
    assert.equal(summary.rememberedPercent, 67)
    assert.deepEqual(summary.againCardIds, ['c1'])
  })
})
