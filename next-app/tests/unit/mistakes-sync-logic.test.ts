import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  applyAnswerToMistakeState,
  replayAttemptAnswersForMistakes,
  type MistakeStateSnapshot,
} from '../../features/mistakes/sync-logic'

const T1 = new Date('2026-12-28T08:00:00.000Z')
const T2 = new Date('2026-12-29T08:00:00.000Z')
const T3 = new Date('2026-12-30T08:00:00.000Z')
const T4 = new Date('2026-12-30T09:00:00.000Z')

describe('applyAnswerToMistakeState', () => {
  it('adds a new ACTIVE record when answering wrong with no prior record', () => {
    const result = applyAnswerToMistakeState(null, {
      isCorrect: false,
      usedHint: false,
      answeredAt: T1,
    })

    assert.ok(result)
    assert.equal(result.effect, 'added')
    assert.equal(result.shouldPersist, true)
    assert.deepEqual(result.nextState, {
      status: 'ACTIVE',
      wrongCount: 1,
      firstWrongAt: T1,
      lastWrongAt: T1,
      resolvedAt: null,
      resolvedReason: null,
    })
  })

  it('ignores correct answers (with or without hint) when question is not in mistake bank', () => {
    assert.equal(
      applyAnswerToMistakeState(null, { isCorrect: true, usedHint: false, answeredAt: T1 }),
      null,
    )
    assert.equal(
      applyAnswerToMistakeState(null, { isCorrect: true, usedHint: true, answeredAt: T1 }),
      null,
    )
  })

  it('keeps ACTIVE record in bank when answered correctly WITH hint', () => {
    const current: MistakeStateSnapshot = {
      status: 'ACTIVE',
      wrongCount: 2,
      firstWrongAt: T1,
      lastWrongAt: T2,
      resolvedAt: null,
      resolvedReason: null,
    }

    const result = applyAnswerToMistakeState(current, {
      isCorrect: true,
      usedHint: true,
      answeredAt: T3,
    })

    assert.ok(result)
    assert.equal(result.effect, 'kept_active_with_hint')
    assert.equal(result.shouldPersist, false)
    assert.deepEqual(result.nextState, current)
  })

  it('auto-resolves ACTIVE record when answered correctly WITHOUT hint', () => {
    const current: MistakeStateSnapshot = {
      status: 'ACTIVE',
      wrongCount: 2,
      firstWrongAt: T1,
      lastWrongAt: T2,
      resolvedAt: null,
      resolvedReason: null,
    }

    const result = applyAnswerToMistakeState(current, {
      isCorrect: true,
      usedHint: false,
      answeredAt: T3,
    })

    assert.ok(result)
    assert.equal(result.effect, 'auto_resolved')
    assert.equal(result.shouldPersist, true)
    assert.deepEqual(result.nextState, {
      status: 'RESOLVED',
      wrongCount: 2,
      firstWrongAt: T1,
      lastWrongAt: T2,
      resolvedAt: T3,
      resolvedReason: 'AUTO_CORRECT',
    })
  })

  it('increments wrongCount on ACTIVE record and reopens RESOLVED record with cumulative count', () => {
    const active: MistakeStateSnapshot = {
      status: 'ACTIVE',
      wrongCount: 1,
      firstWrongAt: T1,
      lastWrongAt: T1,
      resolvedAt: null,
      resolvedReason: null,
    }

    const inc = applyAnswerToMistakeState(active, {
      isCorrect: false,
      usedHint: true,
      answeredAt: T2,
    })
    assert.equal(inc?.effect, 'incremented')
    assert.equal(inc?.nextState.wrongCount, 2)
    assert.equal(inc?.nextState.lastWrongAt, T2)

    const resolved: MistakeStateSnapshot = {
      status: 'RESOLVED',
      wrongCount: 2,
      firstWrongAt: T1,
      lastWrongAt: T2,
      resolvedAt: T3,
      resolvedReason: 'MANUAL',
    }

    const reopened = applyAnswerToMistakeState(resolved, {
      isCorrect: false,
      usedHint: false,
      answeredAt: T4,
    })
    assert.equal(reopened?.effect, 'reopened')
    assert.equal(reopened?.shouldPersist, true)
    assert.deepEqual(reopened?.nextState, {
      status: 'ACTIVE',
      wrongCount: 3,
      firstWrongAt: T1,
      lastWrongAt: T4,
      resolvedAt: null,
      resolvedReason: null,
    })
  })
})

describe('replayAttemptAnswersForMistakes', () => {
  const qActive = '0195d000-0000-7000-8000-000000000001'
  const qResolved = '0195d000-0000-7000-8000-000000000002'
  const qReopened = '0195d000-0000-7000-8000-000000000003'
  const qDeleted = '0195d000-0000-7000-8000-000000000099'

  it('replays out-of-order history chronologically, respecting hint rule, tie-breakers, and allowedQuestionIds', () => {
    const allowed = new Set([qActive, qResolved, qReopened])

    const replayed = replayAttemptAnswersForMistakes(
      [
        // qActive: wrong at T1, then correct WITH hint at T2 -> stays ACTIVE
        { id: 'a2', questionId: qActive, isCorrect: true, usedHint: true, answeredAt: T2 },
        { id: 'a1', questionId: qActive, isCorrect: false, usedHint: false, answeredAt: T1 },

        // qResolved: wrong at T1, then correct WITHOUT hint at same T1 with greater id -> RESOLVED
        { id: 'b2', questionId: qResolved, isCorrect: true, usedHint: false, answeredAt: T1 },
        { id: 'b1', questionId: qResolved, isCorrect: false, usedHint: false, answeredAt: T1 },

        // qReopened: wrong at T1 -> auto-resolved at T2 -> wrong again at T3 -> ACTIVE with wrongCount=2
        { id: 'c3', questionId: qReopened, isCorrect: false, usedHint: false, answeredAt: T3 },
        { id: 'c1', questionId: qReopened, isCorrect: false, usedHint: false, answeredAt: T1 },
        { id: 'c2', questionId: qReopened, isCorrect: true, usedHint: false, answeredAt: T2 },

        // Null questionId & deleted question should be ignored
        { id: 'd1', questionId: null, isCorrect: false, usedHint: false, answeredAt: T1 },
        { id: 'd2', questionId: qDeleted, isCorrect: false, usedHint: false, answeredAt: T1 },
      ],
      allowed,
    )

    assert.equal(replayed.size, 3)

    const activeRec = replayed.get(qActive)
    assert.equal(activeRec?.status, 'ACTIVE')
    assert.equal(activeRec?.wrongCount, 1)
    assert.equal(activeRec?.resolvedAt, null)

    const resolvedRec = replayed.get(qResolved)
    assert.equal(resolvedRec?.status, 'RESOLVED')
    assert.equal(resolvedRec?.wrongCount, 1)
    assert.equal(resolvedRec?.resolvedReason, 'AUTO_CORRECT')
    assert.equal(resolvedRec?.resolvedAt?.toISOString(), T1.toISOString())

    const reopenedRec = replayed.get(qReopened)
    assert.equal(reopenedRec?.status, 'ACTIVE')
    assert.equal(reopenedRec?.wrongCount, 2)
    assert.equal(reopenedRec?.firstWrongAt.toISOString(), T1.toISOString())
    assert.equal(reopenedRec?.lastWrongAt.toISOString(), T3.toISOString())
    assert.equal(reopenedRec?.resolvedAt, null)
  })
})
