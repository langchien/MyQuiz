import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  SOURCE_TITLE_LIMIT,
  buildCustomPracticeTitle,
  dedupeIds,
  matchesTagFilter,
  resolveCustomPracticeLimit,
  sampleQuestionsWithoutReplacement,
} from '../../features/search/custom-practice'
import {
  MAX_CUSTOM_PRACTICE_QUESTIONS,
  customPracticeFilterSchema,
  customPracticeSessionInputSchema,
} from '../../features/search/schemas'
import {
  buildCustomPracticeConfigUrl,
  buildCustomPracticeSessionUrl,
  parseCustomPracticeSearchParams,
} from '../../features/search/search-params'

const UUID_A = '0195c000-0000-7000-8000-000000000001'
const UUID_B = '0195c000-0000-7000-8000-000000000002'
const UUID_C = '0195c000-0000-7000-8000-000000000003'

function createSeqRng(values: number[]): () => number {
  let index = 0
  return () => {
    const value = values[index % values.length] ?? 0
    index += 1
    return value
  }
}

describe('custom-practice pure logic', () => {
  it('dedupeIds removes case-insensitive duplicates while preserving order', () => {
    assert.deepEqual(dedupeIds([UUID_A, UUID_B, UUID_A.toUpperCase(), UUID_C]), [
      UUID_A,
      UUID_B,
      UUID_C,
    ])
    assert.deepEqual(dedupeIds([]), [])
  })

  it('matchesTagFilter handles empty, single, OR (any), and AND (all) modes', () => {
    const setTags = new Set([UUID_A, UUID_B])

    assert.equal(matchesTagFilter(new Set(), [], 'any'), true)
    assert.equal(matchesTagFilter(new Set(), [], 'all'), true)

    assert.equal(matchesTagFilter(setTags, [UUID_A], 'any'), true)
    assert.equal(matchesTagFilter(setTags, [UUID_A], 'all'), true)
    assert.equal(matchesTagFilter(setTags, [UUID_C], 'any'), false)
    assert.equal(matchesTagFilter(setTags, [UUID_C], 'all'), false)

    // Multi-tag OR vs AND
    assert.equal(matchesTagFilter(setTags, [UUID_A, UUID_C], 'any'), true)
    assert.equal(matchesTagFilter(setTags, [UUID_A, UUID_C], 'all'), false)
    assert.equal(matchesTagFilter(setTags, [UUID_A, UUID_B], 'all'), true)
  })

  it('sampleQuestionsWithoutReplacement dedupes ids, samples exact count without duplicates, and caps at 500', () => {
    const pool = [
      { id: 'q1' },
      { id: 'q2' },
      { id: 'q2' }, // duplicate input
      { id: 'q3' },
      { id: 'q4' },
      { id: 'q5' },
    ]
    const rng = createSeqRng([0.2, 0.7, 0.4, 0.9, 0.1])

    const sampled3 = sampleQuestionsWithoutReplacement(pool, 3, rng)
    assert.equal(sampled3.length, 3)
    assert.equal(new Set(sampled3.map((q) => q.id)).size, 3)

    const sampledAll = sampleQuestionsWithoutReplacement(pool, null, rng)
    assert.equal(sampledAll.length, 5)
    assert.deepEqual(sampledAll.map((q) => q.id).sort(), ['q1', 'q2', 'q3', 'q4', 'q5'])

    const sampledOverPool = sampleQuestionsWithoutReplacement(pool, 100, rng)
    assert.equal(sampledOverPool.length, 5)

    assert.deepEqual(sampleQuestionsWithoutReplacement([], 10), [])
    assert.deepEqual(sampleQuestionsWithoutReplacement(pool, 0), [])

    // Hard cap at MAX_CUSTOM_PRACTICE_QUESTIONS (500)
    const largePool = Array.from({ length: MAX_CUSTOM_PRACTICE_QUESTIONS + 40 }, (_, i) => ({
      id: `q-${i}`,
    }))
    const capped = sampleQuestionsWithoutReplacement(largePool, null, rng)
    assert.equal(capped.length, MAX_CUSTOM_PRACTICE_QUESTIONS)
    assert.equal(new Set(capped.map((q) => q.id)).size, MAX_CUSTOM_PRACTICE_QUESTIONS)
  })

  it('buildCustomPracticeTitle formats all modes and respects max length', () => {
    assert.equal(
      buildCustomPracticeTitle({ folderPathLabel: null, tagNames: [], tagMatchMode: 'any' }),
      'Tổng hợp: Toàn bộ kho đề',
    )
    assert.equal(
      buildCustomPracticeTitle({
        folderPathLabel: 'Tiếng Nhật / N4',
        tagNames: [],
        tagMatchMode: 'any',
      }),
      'Tổng hợp: Tiếng Nhật / N4',
    )
    assert.equal(
      buildCustomPracticeTitle({
        folderPathLabel: null,
        tagNames: ['Kanji-N4', 'Ôn thi'],
        tagMatchMode: 'any',
      }),
      'Tổng hợp: #Kanji-N4 hoặc #Ôn thi',
    )
    assert.equal(
      buildCustomPracticeTitle({
        folderPathLabel: null,
        tagNames: ['Kanji-N4', 'Ôn thi'],
        tagMatchMode: 'all',
      }),
      'Tổng hợp: #Kanji-N4 và #Ôn thi',
    )
    assert.equal(
      buildCustomPracticeTitle({
        folderPathLabel: 'Tiếng Nhật / N4',
        tagNames: ['Kanji-N4'],
        tagMatchMode: 'any',
      }),
      'Tổng hợp: Tiếng Nhật / N4 · #Kanji-N4',
    )

    const longTitle = buildCustomPracticeTitle({
      folderPathLabel: 'A'.repeat(250),
      tagNames: ['Tag1'],
      tagMatchMode: 'any',
    })
    assert.equal(longTitle.length, SOURCE_TITLE_LIMIT)
    assert.ok(longTitle.endsWith('…'))
  })

  it('resolveCustomPracticeLimit validates presets, all, and custom numeric boundaries', () => {
    assert.deepEqual(resolveCustomPracticeLimit('20', '', 50), {
      valid: true,
      limit: 20,
      sessionCount: 20,
    })
    assert.deepEqual(resolveCustomPracticeLimit('20', '', 8), {
      valid: true,
      limit: 20,
      sessionCount: 8,
    })
    assert.deepEqual(resolveCustomPracticeLimit('all', '', 650), {
      valid: true,
      limit: null,
      sessionCount: MAX_CUSTOM_PRACTICE_QUESTIONS,
    })
    assert.deepEqual(resolveCustomPracticeLimit('custom', '15', 30), {
      valid: true,
      limit: 15,
      sessionCount: 15,
    })
    assert.deepEqual(resolveCustomPracticeLimit('custom', '0', 30), {
      valid: false,
      limit: null,
      sessionCount: 0,
    })
    assert.deepEqual(resolveCustomPracticeLimit('custom', '-5', 30), {
      valid: false,
      limit: null,
      sessionCount: 0,
    })
    assert.deepEqual(resolveCustomPracticeLimit('custom', '501', 600), {
      valid: false,
      limit: null,
      sessionCount: 0,
    })
    assert.deepEqual(resolveCustomPracticeLimit('custom', 'abc', 30), {
      valid: false,
      limit: null,
      sessionCount: 0,
    })
  })
})

describe('custom-practice URL params & Zod schemas', () => {
  it('parses and rebuilds search params safely, flagging invalid UUIDs without throwing', () => {
    const parsed = parseCustomPracticeSearchParams({
      folderId: UUID_A,
      tagIds: `${UUID_B},${UUID_C},${UUID_B}`,
      tagMode: 'all',
      limit: '15',
      shuffle: '0',
      n: 'abc123',
    })
    assert.deepEqual(parsed, {
      filter: { folderId: UUID_A, tagIds: [UUID_B, UUID_C], tagMatchMode: 'all' },
      limit: 15,
      limitSpecified: true,
      shuffleQuestions: false,
      nonce: 'abc123',
      hasInvalidParams: false,
    })

    assert.equal(
      buildCustomPracticeConfigUrl(parsed.filter, {
        limit: parsed.limit,
        shuffleQuestions: parsed.shuffleQuestions,
      }),
      `/practice/custom?folderId=${UUID_A}&tagIds=${UUID_B}%2C${UUID_C}&tagMode=all&limit=15&shuffle=0`,
    )
    assert.equal(
      buildCustomPracticeSessionUrl(parsed.filter, { limit: 'all', nonce: 'r1' }),
      `/practice/custom/session?folderId=${UUID_A}&tagIds=${UUID_B}%2C${UUID_C}&tagMode=all&limit=all&n=r1`,
    )

    // Invalid params are skipped safely with hasInvalidParams = true
    const malformed = parseCustomPracticeSearchParams({
      folderId: 'not-a-uuid',
      tagIds: `bad,${UUID_B}`,
      tagMode: 'unknown',
      limit: '9999',
    })
    assert.equal(malformed.hasInvalidParams, true)
    assert.equal(malformed.filter.folderId, null)
    assert.deepEqual(malformed.filter.tagIds, [UUID_B])
    assert.equal(malformed.filter.tagMatchMode, 'any')
    assert.equal(malformed.limit, MAX_CUSTOM_PRACTICE_QUESTIONS)
    assert.equal(malformed.limitSpecified, true)

    // Explicit limit=all
    const explicitAll = parseCustomPracticeSearchParams({ limit: 'all' })
    assert.equal(explicitAll.limit, null)
    assert.equal(explicitAll.limitSpecified, true)
    assert.equal(explicitAll.shuffleQuestions, true)
  })

  it('validates customPracticeFilterSchema and customPracticeSessionInputSchema', () => {
    const valid = customPracticeSessionInputSchema.parse({
      folderId: UUID_A,
      tagIds: [UUID_B],
      tagMatchMode: 'all',
      limit: 25,
      shuffleQuestions: false,
    })
    assert.equal(valid.limit, 25)
    assert.equal(valid.tagMatchMode, 'all')

    assert.equal(customPracticeFilterSchema.safeParse({ folderId: 'bad-id' }).success, false)
    assert.equal(customPracticeSessionInputSchema.safeParse({ limit: 0 }).success, false)
    assert.equal(
      customPracticeSessionInputSchema.safeParse({ limit: MAX_CUSTOM_PRACTICE_QUESTIONS + 1 })
        .success,
      false,
    )
  })
})
