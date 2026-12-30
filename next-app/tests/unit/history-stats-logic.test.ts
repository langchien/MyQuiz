import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { DEFAULT_STATS_TIMEZONE, type RecentAttemptItem } from '../../features/history/schemas'
import {
  buildDailyActivitySeries,
  buildStatsUrl,
  computeOutcomeBreakdown,
  filterRecentAttempts,
  formatDateKeyInTimeZone,
  getStartOfDayUtc,
  parseStatsSearchParams,
  rankWeakQuizSets,
  rankWeakTags,
  resolveDailyWindowCutoff,
  resolveTimeRangeCutoff,
} from '../../features/history/stats-logic'

describe('history stats search params & URL builder', () => {
  it('defaults empty or invalid search params safely', () => {
    assert.deepEqual(parseStatsSearchParams({}), {
      range: 'all',
      source: 'ALL',
      query: '',
    })

    assert.deepEqual(
      parseStatsSearchParams({
        range: '90d',
        source: 'UNKNOWN',
        q: ['  Mạng máy tính  ', 'ignored'],
      }),
      {
        range: 'all',
        source: 'ALL',
        query: 'Mạng máy tính',
      },
    )
  })

  it('parses valid range, source filter and query and builds canonical URLs', () => {
    assert.deepEqual(
      parseStatsSearchParams({
        range: '7D',
        source: 'custom_practice',
        q: '  Kanji N4  ',
      }),
      {
        range: '7d',
        source: 'CUSTOM_PRACTICE',
        query: 'Kanji N4',
      },
    )

    assert.equal(buildStatsUrl(), '/stats')
    assert.equal(buildStatsUrl({ range: 'all', source: 'ALL', query: '   ' }), '/stats')
    assert.equal(
      buildStatsUrl({ range: '30d', source: 'MISTAKE_REVIEW', query: 'Kanji' }),
      '/stats?range=30d&source=MISTAKE_REVIEW&q=Kanji',
    )
  })
})

describe('history stats breakdown & timezone date helpers', () => {
  it('returns 0% across all metrics when total is 0', () => {
    assert.deepEqual(
      computeOutcomeBreakdown({
        total: 0,
        correctWithoutHintCount: 0,
        correctWithHintCount: 0,
        wrongCount: 0,
      }),
      {
        accuracyPercent: 0,
        independentAccuracyPercent: 0,
        hintRatePercent: 0,
        wrongRatePercent: 0,
        struggleRatePercent: 0,
      },
    )
  })

  it('computes accuracy, independent accuracy, hint rate, wrong rate, and struggle rate accurately', () => {
    // 5 correct without hint, 2 correct with hint, 3 wrong (total = 10)
    assert.deepEqual(
      computeOutcomeBreakdown({
        total: 10,
        correctWithoutHintCount: 5,
        correctWithHintCount: 2,
        wrongCount: 3,
      }),
      {
        accuracyPercent: 70,
        independentAccuracyPercent: 50,
        hintRatePercent: 20,
        wrongRatePercent: 30,
        struggleRatePercent: 50,
      },
    )
  })

  it('handles Asia/Ho_Chi_Minh midnight boundary accurately vs UTC', () => {
    // 2026-12-29T17:30:00.000Z is 2026-12-30 00:30:00 in Asia/Ho_Chi_Minh (UTC+7)
    const vnEarlyMorning = new Date('2026-12-29T17:30:00.000Z')
    assert.equal(formatDateKeyInTimeZone(vnEarlyMorning, DEFAULT_STATS_TIMEZONE), '2026-12-30')

    // Start of 2026-12-24 in Asia/Ho_Chi_Minh is 2026-12-23T17:00:00.000Z
    const startUtc = getStartOfDayUtc('2026-12-24', DEFAULT_STATS_TIMEZONE)
    assert.equal(startUtc.toISOString(), '2026-12-23T17:00:00.000Z')

    // 7d window ending on 2026-12-30 (VN) includes 24,25,26,27,28,29,30 -> cutoff 2026-12-24 00:00+07
    assert.equal(resolveTimeRangeCutoff('all', vnEarlyMorning, DEFAULT_STATS_TIMEZONE), null)
    assert.equal(
      resolveTimeRangeCutoff('7d', vnEarlyMorning, DEFAULT_STATS_TIMEZONE)?.toISOString(),
      '2026-12-23T17:00:00.000Z',
    )
    assert.equal(
      resolveDailyWindowCutoff(14, vnEarlyMorning, DEFAULT_STATS_TIMEZONE).toISOString(),
      '2026-12-16T17:00:00.000Z',
    )
  })

  it('builds continuous daily activity series filling zero days and grouping multiple sessions per day', () => {
    const now = new Date('2026-12-30T09:00:00.000Z') // 16:00 VN on 2026-12-30
    const series = buildDailyActivitySeries(
      [
        {
          // Outside 7d window (2026-12-20 VN) -> ignored
          completedAt: new Date('2026-12-20T05:00:00.000Z'),
          totalQuestions: 10,
          correctWithoutHintCount: 10,
          correctWithHintCount: 0,
          wrongCount: 0,
        },
        {
          // 2026-12-28 00:15 VN (2026-12-27T17:15Z)
          completedAt: new Date('2026-12-27T17:15:00.000Z'),
          totalQuestions: 4,
          correctWithoutHintCount: 2,
          correctWithHintCount: 1,
          wrongCount: 1,
        },
        {
          // 2026-12-28 21:00 VN (2026-12-28T14:00Z) -> same VN day
          completedAt: new Date('2026-12-28T14:00:00.000Z'),
          totalQuestions: 6,
          correctWithoutHintCount: 3,
          correctWithHintCount: 1,
          wrongCount: 2,
        },
        {
          // 2026-12-30 09:00 VN
          completedAt: new Date('2026-12-30T02:00:00.000Z'),
          totalQuestions: 5,
          correctWithoutHintCount: 5,
          correctWithHintCount: 0,
          wrongCount: 0,
        },
      ],
      { days: 7, now, timeZone: DEFAULT_STATS_TIMEZONE },
    )

    assert.equal(series.length, 7)
    assert.equal(series[0]?.dateKey, '2026-12-24')
    assert.equal(series[0]?.label, '24/12')
    assert.equal(series[0]?.totalQuestions, 0)

    const dec28 = series.find((p) => p.dateKey === '2026-12-28')
    assert.deepEqual(dec28, {
      dateKey: '2026-12-28',
      label: '28/12',
      attemptCount: 2,
      totalQuestions: 10,
      correctWithoutHintCount: 5,
      correctWithHintCount: 2,
      wrongCount: 3,
    })

    const dec30 = series[series.length - 1]
    assert.equal(dec30?.dateKey, '2026-12-30')
    assert.equal(dec30?.attemptCount, 1)
    assert.equal(dec30?.totalQuestions, 5)
  })
})

describe('weakness ranking & recent attempt filtering', () => {
  it('excludes perfect sets and ranks weak quiz sets by struggle rate with deterministic tie-breakers', () => {
    const folderPathById = new Map([
      ['f1', 'Tiếng Nhật / N4'],
      ['f2', 'CNTT / Mạng'],
    ])
    const activeMistakesBySet = new Map([
      [
        's-tie-high-mistakes',
        { quizSetId: 's-tie-high-mistakes', title: 'Đề B', folderId: 'f1', activeMistakeCount: 3 },
      ],
      [
        's-tie-low-mistakes',
        { quizSetId: 's-tie-low-mistakes', title: 'Đề A', folderId: 'f1', activeMistakeCount: 1 },
      ],
      [
        's-mistake-only',
        { quizSetId: 's-mistake-only', title: 'Đề Cũ', folderId: 'f2', activeMistakeCount: 2 },
      ],
    ])

    const answerRows = [
      {
        // 100% perfect, 0 active mistakes -> must be excluded
        quizSetId: 's-perfect',
        title: 'Đề hoàn hảo',
        folderId: 'f1',
        totalAnswered: 10,
        correctWithoutHintCount: 10,
        correctWithHintCount: 0,
        wrongCount: 0,
        lastPracticedAt: new Date('2026-12-30T01:00:00.000Z'),
      },
      {
        // 50% struggle (1 wrong, 1 hint / 4), 1 active mistake
        quizSetId: 's-tie-low-mistakes',
        title: 'Đề A',
        folderId: 'f1',
        totalAnswered: 4,
        correctWithoutHintCount: 2,
        correctWithHintCount: 1,
        wrongCount: 1,
        lastPracticedAt: new Date('2026-12-30T02:00:00.000Z'),
      },
      {
        // 50% struggle (2 wrong / 4), 3 active mistakes -> beats s-tie-low-mistakes
        quizSetId: 's-tie-high-mistakes',
        title: 'Đề B',
        folderId: 'f1',
        totalAnswered: 4,
        correctWithoutHintCount: 2,
        correctWithHintCount: 0,
        wrongCount: 2,
        lastPracticedAt: new Date('2026-12-30T03:00:00.000Z'),
      },
      {
        // 75% struggle (3 hint / 4), 0 active mistakes -> ranks above 50%
        quizSetId: 's-hint-heavy',
        title: 'Đề nhiều gợi ý',
        folderId: 'f2',
        totalAnswered: 4,
        correctWithoutHintCount: 1,
        correctWithHintCount: 3,
        wrongCount: 0,
        lastPracticedAt: new Date('2026-12-30T04:00:00.000Z'),
      },
    ]

    const rankedAll = rankWeakQuizSets({
      answerRows,
      activeMistakesBySet,
      folderPathById,
      includeActiveMistakeOnly: true,
    })

    assert.deepEqual(
      rankedAll.map((item) => item.quizSetId),
      ['s-mistake-only', 's-hint-heavy', 's-tie-high-mistakes', 's-tie-low-mistakes'],
    )
    assert.equal(rankedAll[1]?.folderPath, 'CNTT / Mạng')
    assert.equal(rankedAll[1]?.struggleRatePercent, 75)

    // In scoped range (7d/30d), sets with no answers in range are omitted
    const rankedRange = rankWeakQuizSets({
      answerRows,
      activeMistakesBySet,
      folderPathById,
      includeActiveMistakeOnly: false,
    })
    assert.deepEqual(
      rankedRange.map((item) => item.quizSetId),
      ['s-hint-heavy', 's-tie-high-mistakes', 's-tie-low-mistakes'],
    )
  })

  it('ranks weak tags and attaches quizSetCount accurately', () => {
    const ranked = rankWeakTags({
      answerRows: [
        {
          tagId: 't-perfect',
          name: 'hoan-hao',
          totalAnswered: 5,
          correctWithoutHintCount: 5,
          correctWithHintCount: 0,
          wrongCount: 0,
          lastPracticedAt: new Date('2026-12-30T01:00:00.000Z'),
        },
        {
          tagId: 't-mid',
          name: 'kanji-n4',
          totalAnswered: 10,
          correctWithoutHintCount: 7,
          correctWithHintCount: 1,
          wrongCount: 2,
          lastPracticedAt: new Date('2026-12-30T02:00:00.000Z'),
        },
        {
          tagId: 't-weak',
          name: 'tcp-ip',
          totalAnswered: 5,
          correctWithoutHintCount: 1,
          correctWithHintCount: 1,
          wrongCount: 3,
          lastPracticedAt: new Date('2026-12-30T03:00:00.000Z'),
        },
      ],
      activeMistakesByTag: new Map([
        ['t-weak', { tagId: 't-weak', name: 'tcp-ip', activeMistakeCount: 2 }],
      ]),
      quizSetCountByTag: new Map([
        ['t-mid', 4],
        ['t-weak', 2],
      ]),
      includeActiveMistakeOnly: true,
    })

    assert.equal(ranked.length, 2)
    assert.equal(ranked[0]?.tagId, 't-weak')
    assert.equal(ranked[0]?.struggleRatePercent, 80)
    assert.equal(ranked[0]?.activeMistakeCount, 2)
    assert.equal(ranked[0]?.quizSetCount, 2)
    assert.equal(ranked[1]?.tagId, 't-mid')
    assert.equal(ranked[1]?.quizSetCount, 4)
  })

  it('filters recent attempts by source type and accent-insensitive Vietnamese query', () => {
    const items: RecentAttemptItem[] = [
      {
        id: '1',
        quizSetId: 'set-1',
        quizSetExists: true,
        quizSetTitleCurrent: 'Mạng máy tính — Chương 1',
        sourceType: 'QUIZ_SET',
        sourceTitle: 'Mạng máy tính — Chương 1',
        totalQuestions: 10,
        correctWithoutHintCount: 8,
        correctWithHintCount: 1,
        wrongCount: 1,
        accuracyPercent: 90,
        independentAccuracyPercent: 80,
        completedAtIso: '2026-12-30T05:00:00.000Z',
      },
      {
        id: '2',
        quizSetId: null,
        quizSetExists: false,
        quizSetTitleCurrent: null,
        sourceType: 'CUSTOM_PRACTICE',
        sourceTitle: 'Ôn tập tổng hợp · #kanji-n4',
        totalQuestions: 5,
        correctWithoutHintCount: 4,
        correctWithHintCount: 0,
        wrongCount: 1,
        accuracyPercent: 80,
        independentAccuracyPercent: 80,
        completedAtIso: '2026-12-30T06:00:00.000Z',
      },
    ]

    assert.equal(filterRecentAttempts(items, { source: 'ALL', query: '' }).length, 2)
    assert.deepEqual(
      filterRecentAttempts(items, { source: 'CUSTOM_PRACTICE', query: '' }).map((i) => i.id),
      ['2'],
    )
    assert.deepEqual(
      filterRecentAttempts(items, { source: 'ALL', query: 'mang may tinh' }).map((i) => i.id),
      ['1'],
    )
    assert.deepEqual(filterRecentAttempts(items, { source: 'QUIZ_SET', query: 'kanji' }), [])
  })
})
