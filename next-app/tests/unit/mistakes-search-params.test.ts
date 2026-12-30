import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { MistakeItem } from '../../features/mistakes/schemas'
import {
  buildMistakePracticeUrl,
  buildMistakesListUrl,
  filterAndSortMistakeItems,
  parseMistakeSearchParams,
} from '../../features/mistakes/search-params'

const FOLDER_ROOT = '0195e000-0000-7000-8000-000000000001'
const FOLDER_SUB = '0195e000-0000-7000-8000-000000000002'
const FOLDER_IT = '0195e000-0000-7000-8000-000000000003'
const TAG_KANJI = '0195e000-0000-7000-8000-000000000011'
const TAG_EXAM = '0195e000-0000-7000-8000-000000000012'
const Q1 = '0195e000-0000-7000-8000-000000000021'
const Q2 = '0195e000-0000-7000-8000-000000000022'
const Q3 = '0195e000-0000-7000-8000-000000000023'

function makeItem(overrides: Partial<MistakeItem> & { questionId: string }): MistakeItem {
  return {
    id: `rec-${overrides.questionId}`,
    status: 'ACTIVE',
    wrongCount: 1,
    firstWrongAtIso: '2026-12-28T08:00:00.000Z',
    lastWrongAtIso: '2026-12-28T08:00:00.000Z',
    resolvedAtIso: null,
    resolvedReason: null,
    question: {
      id: overrides.questionId,
      quizSetId: '0195e000-0000-7000-8000-000000000031',
      type: 'SINGLE_CHOICE',
      content: 'Nội dung câu hỏi mẫu',
      hint: null,
      explanation: null,
      imageUrl: null,
      explanationImageUrl: null,
      caseSensitive: false,
      position: 0,
      options: [
        { id: 'o1', text: 'A', isCorrect: true, explanation: null, position: 0 },
        { id: 'o2', text: 'B', isCorrect: false, explanation: null, position: 1 },
      ],
    },
    quizSetId: '0195e000-0000-7000-8000-000000000031',
    quizSetTitle: 'Kanji N4',
    folderId: FOLDER_SUB,
    folderName: 'N4',
    folderPath: 'Tiếng Nhật / N4',
    folderAncestorIds: [FOLDER_ROOT, FOLDER_SUB],
    tags: [{ id: TAG_KANJI, name: 'kanji-n4' }],
    isValidForPractice: true,
    ...overrides,
  }
}

describe('parseMistakeSearchParams & URL builders', () => {
  it('defaults to ACTIVE status, lastWrongAt desc, shuffle=false, and round-trips cleanly', () => {
    const empty = parseMistakeSearchParams({})
    assert.equal(empty.filter.status, 'ACTIVE')
    assert.equal(empty.sortField, 'lastWrongAt')
    assert.equal(empty.sortDirection, 'desc')
    assert.equal(empty.shuffleQuestions, false)
    assert.equal(empty.limit, null)
    assert.equal(empty.hasInvalidParams, false)

    const practiceUrl = buildMistakePracticeUrl({
      folderId: FOLDER_ROOT,
      tagIds: [TAG_KANJI, TAG_EXAM],
      tagMatchMode: 'all',
      query: '出発',
      sortField: 'wrongCount',
      sortDirection: 'desc',
      limit: 20,
      shuffleQuestions: true,
      selectedQuestionIds: [Q1, Q2],
      nonce: 'abc123',
    })
    const queryStr = practiceUrl.split('?')[1] ?? ''
    const paramsObj = Object.fromEntries(new URLSearchParams(queryStr).entries())
    const parsed = parseMistakeSearchParams(paramsObj)

    assert.equal(parsed.hasInvalidParams, false)
    assert.equal(parsed.filter.folderId, FOLDER_ROOT)
    assert.deepEqual(parsed.filter.tagIds, [TAG_KANJI, TAG_EXAM])
    assert.equal(parsed.filter.tagMatchMode, 'all')
    assert.equal(parsed.filter.query, '出発')
    assert.equal(parsed.sortField, 'wrongCount')
    assert.equal(parsed.sortDirection, 'desc')
    assert.equal(parsed.limit, 20)
    assert.equal(parsed.shuffleQuestions, true)
    assert.deepEqual(parsed.selectedQuestionIds, [Q1, Q2])
    assert.equal(parsed.nonce, 'abc123')

    const listUrl = buildMistakesListUrl({ status: 'RESOLVED', folderId: FOLDER_ROOT })
    assert.equal(listUrl, `/mistakes?status=resolved&folderId=${FOLDER_ROOT}`)
  })

  it('flags invalid UUIDs or malformed limit cleanly', () => {
    const bad = parseMistakeSearchParams({
      folderId: 'not-a-uuid',
      ids: `${Q1},bad-id`,
      limit: 'abc',
    })
    assert.equal(bad.hasInvalidParams, true)
    assert.equal(bad.filter.folderId, null)
    assert.deepEqual(bad.selectedQuestionIds, [Q1])
    assert.equal(bad.limit, null)
  })
})

describe('filterAndSortMistakeItems', () => {
  const items: MistakeItem[] = [
    makeItem({
      questionId: Q1,
      wrongCount: 1,
      lastWrongAtIso: '2026-12-30T10:00:00.000Z',
      quizSetTitle: 'Kanji N4',
      question: {
        ...makeItem({ questionId: Q1 }).question,
        content: 'Cách đọc của **出発**?',
      },
      folderAncestorIds: [FOLDER_ROOT, FOLDER_SUB],
      tags: [
        { id: TAG_KANJI, name: 'kanji-n4' },
        { id: TAG_EXAM, name: 'on-thi' },
      ],
    }),
    makeItem({
      questionId: Q2,
      wrongCount: 4,
      lastWrongAtIso: '2026-12-29T10:00:00.000Z',
      quizSetTitle: 'Mạng máy tính',
      folderId: FOLDER_IT,
      folderName: 'CNTT',
      folderPath: 'CNTT',
      folderAncestorIds: [FOLDER_IT],
      question: {
        ...makeItem({ questionId: Q2 }).question,
        content: 'Giao thức TCP hoạt động ở tầng nào?',
      },
      tags: [{ id: TAG_EXAM, name: 'on-thi' }],
    }),
    makeItem({
      questionId: Q3,
      status: 'RESOLVED',
      wrongCount: 3,
      lastWrongAtIso: '2026-12-28T10:00:00.000Z',
      resolvedAtIso: '2026-12-30T09:00:00.000Z',
      resolvedReason: 'AUTO_CORRECT',
    }),
  ]

  it('filters recursively by parent folder, by tags (OR/AND), and by Vietnamese/Japanese query', () => {
    const byRoot = filterAndSortMistakeItems(
      items,
      { status: 'ACTIVE', folderId: FOLDER_ROOT, tagIds: [], tagMatchMode: 'any', query: '' },
      'lastWrongAt',
      'desc',
    )
    assert.deepEqual(
      byRoot.map((i) => i.questionId),
      [Q1],
    )

    const byTagsOr = filterAndSortMistakeItems(
      items,
      {
        status: 'ACTIVE',
        folderId: null,
        tagIds: [TAG_KANJI, TAG_EXAM],
        tagMatchMode: 'any',
        query: '',
      },
      'wrongCount',
      'desc',
    )
    assert.deepEqual(
      byTagsOr.map((i) => i.questionId),
      [Q2, Q1],
    )

    const byTagsAnd = filterAndSortMistakeItems(
      items,
      {
        status: 'ACTIVE',
        folderId: null,
        tagIds: [TAG_KANJI, TAG_EXAM],
        tagMatchMode: 'all',
        query: '',
      },
      'wrongCount',
      'desc',
    )
    assert.deepEqual(
      byTagsAnd.map((i) => i.questionId),
      [Q1],
    )

    const byVietnamese = filterAndSortMistakeItems(
      items,
      { status: 'ACTIVE', folderId: null, tagIds: [], tagMatchMode: 'any', query: 'giao thuc tcp' },
      'lastWrongAt',
      'desc',
    )
    assert.deepEqual(
      byVietnamese.map((i) => i.questionId),
      [Q2],
    )

    const resolvedOnly = filterAndSortMistakeItems(
      items,
      { status: 'RESOLVED', folderId: null, tagIds: [], tagMatchMode: 'any', query: '' },
      'lastWrongAt',
      'desc',
    )
    assert.deepEqual(
      resolvedOnly.map((i) => i.questionId),
      [Q3],
    )
  })
})
