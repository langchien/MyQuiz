import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  FOLDER_NAME_MAX_LENGTH,
  createFolderSchema,
  deleteFolderSchema,
  isValidFolderUuid,
  moveFolderSchema,
  moveQuizSetSchema,
  renameFolderSchema,
  type FlatFolderRow,
  type SidebarQuizSetItem,
} from '../../features/folders/schemas'
import {
  buildFolderTree,
  computeSubtreeStats,
  countSubtreeItemsForMode,
  detectFolderCycle,
  findFolderNodeInTree,
  flattenFolderOptions,
  getFolderAncestors,
  getSubtreeFolderIds,
  normalizeFolderNameForCompare,
} from '../../features/folders/tree'

const ID_JP = '01950000-0000-7000-8000-000000000001'
const ID_N4 = '01950000-0000-7000-8000-000000000002'
const ID_KANJI = '01950000-0000-7000-8000-000000000003'
const ID_COMPOUND = '01950000-0000-7000-8000-000000000004'
const ID_N3 = '01950000-0000-7000-8000-000000000005'
const ID_IT = '01950000-0000-7000-8000-000000000006'
const ID_SET_1 = '01950000-0000-7000-8000-000000000101'
const ID_SET_2 = '01950000-0000-7000-8000-000000000102'
const ID_SET_3 = '01950000-0000-7000-8000-000000000103'

const SAMPLE_FOLDERS: FlatFolderRow[] = [
  { id: ID_IT, name: 'CNTT', parentId: null, position: 1 },
  { id: ID_JP, name: 'Tiếng Nhật', parentId: null, position: 0 },
  { id: ID_N3, name: 'N3', parentId: ID_JP, position: 1 },
  { id: ID_N4, name: 'N4', parentId: ID_JP, position: 0 },
  { id: ID_KANJI, name: 'Kanji', parentId: ID_N4, position: 0 },
  { id: ID_COMPOUND, name: 'Từ ghép', parentId: ID_KANJI, position: 0 },
]

const SAMPLE_SETS: SidebarQuizSetItem[] = [
  {
    id: ID_SET_2,
    folderId: ID_KANJI,
    title: 'Bài 2 — Động từ',
    updatedAt: '2026-12-30T01:00:00.000Z',
  },
  {
    id: ID_SET_1,
    folderId: ID_KANJI,
    title: 'Bài 1 — Danh từ',
    updatedAt: '2026-12-30T02:00:00.000Z',
  },
  { id: ID_SET_3, folderId: ID_IT, title: 'TCP/IP Cơ bản', updatedAt: '2026-12-30T03:00:00.000Z' },
]

describe('folder schemas validation', () => {
  it('validates folder names, trims spaces, and checks UUIDs', () => {
    assert.equal(isValidFolderUuid(ID_JP), true)
    assert.equal(isValidFolderUuid('not-a-uuid'), false)

    const validCreate = createFolderSchema.safeParse({ name: '  Tiếng Nhật  ' })
    assert.equal(validCreate.success, true)
    if (validCreate.success) {
      assert.equal(validCreate.data.name, 'Tiếng Nhật')
      assert.equal(validCreate.data.parentId, null)
    }

    assert.equal(createFolderSchema.safeParse({ name: '   ' }).success, false)
    assert.equal(
      createFolderSchema.safeParse({ name: 'a'.repeat(FOLDER_NAME_MAX_LENGTH + 1) }).success,
      false,
    )
    assert.equal(renameFolderSchema.safeParse({ id: 'invalid', name: 'OK' }).success, false)
    assert.equal(moveFolderSchema.safeParse({ id: ID_JP, targetParentId: null }).success, true)
    assert.equal(moveQuizSetSchema.safeParse({ id: ID_SET_1, targetFolderId: ID_IT }).success, true)
    const defaultDelete = deleteFolderSchema.parse({ id: ID_JP })
    assert.equal(defaultDelete.mode, 'restrict')
  })

  it('normalizes Vietnamese and Japanese names consistently for duplicate checks', () => {
    assert.equal(
      normalizeFolderNameForCompare('  Tiếng Nhật  '),
      normalizeFolderNameForCompare('tiếng nhật'),
    )
    assert.equal(
      normalizeFolderNameForCompare(' 漢字 N4 '),
      normalizeFolderNameForCompare('漢字 n4'),
    )
  })
})

describe('buildFolderTree & tree queries', () => {
  it('builds 4-level sorted tree and attaches sorted quiz sets', () => {
    const tree = buildFolderTree(SAMPLE_FOLDERS, SAMPLE_SETS)

    assert.equal(tree.length, 2)
    assert.equal(tree[0]?.id, ID_JP)
    assert.equal(tree[1]?.id, ID_IT)
    assert.equal(tree[0]?.children.map((c) => c.id).join(','), `${ID_N4},${ID_N3}`)
    assert.equal(tree[0]?.children[0]?.children[0]?.id, ID_KANJI)
    assert.equal(tree[0]?.children[0]?.children[0]?.children[0]?.id, ID_COMPOUND)

    const kanjiNode = findFolderNodeInTree(tree, ID_KANJI)
    assert.ok(kanjiNode)
    assert.deepEqual(
      kanjiNode.quizSets.map((s) => s.title),
      ['Bài 1 — Danh từ', 'Bài 2 — Động từ'],
    )
  })

  it('handles orphaned parents and pre-existing corrupted cycles without infinite recursion', () => {
    const corrupt: FlatFolderRow[] = [
      { id: ID_JP, name: 'A', parentId: ID_N4, position: 0 },
      { id: ID_N4, name: 'B', parentId: ID_JP, position: 0 },
      { id: ID_IT, name: 'Orphan', parentId: '01950000-0000-7000-8000-999999999999', position: 1 },
    ]
    const tree = buildFolderTree(corrupt, [])
    assert.ok(tree.length >= 1)
    assert.ok(tree.some((node) => node.id === ID_IT))
  })

  it('computes ancestors breadcrumb and recursive subtree statistics accurately', () => {
    const ancestors = getFolderAncestors(SAMPLE_FOLDERS, ID_COMPOUND)
    assert.deepEqual(
      ancestors.map((a) => a.name),
      ['Tiếng Nhật', 'N4', 'Kanji', 'Từ ghép'],
    )
    assert.deepEqual(getFolderAncestors(SAMPLE_FOLDERS, '01950000-0000-7000-8000-999999999999'), [])

    const tree = buildFolderTree(SAMPLE_FOLDERS, SAMPLE_SETS, [
      {
        id: '01950000-0000-7000-8000-000000000201',
        folderId: ID_KANJI,
        title: 'Quiz opt-in',
        updatedAt: '2026-12-30T10:00:00.000Z',
        sourceKind: 'quiz_set',
      },
    ])
    const jpNode = findFolderNodeInTree(tree, ID_JP)!
    const stats = computeSubtreeStats(jpNode)
    // Opt-in QuizSet in flashcardDecks must NOT be double-counted as a standalone FlashcardDeck
    assert.deepEqual(stats, {
      subfolderCount: 4,
      quizSetCount: 2,
      directSubfolderCount: 2,
      directQuizSetCount: 0,
      flashcardDeckCount: 0,
      directFlashcardDeckCount: 0,
    })
  })

  it('counts recursive subtree items accurately for quiz and flashcards modes', () => {
    const tree = buildFolderTree(SAMPLE_FOLDERS, SAMPLE_SETS, [
      {
        id: '01950000-0000-7000-8000-000000000201',
        folderId: ID_KANJI,
        title: 'Quiz opt-in',
        updatedAt: '2026-12-30T10:00:00.000Z',
        sourceKind: 'quiz_set',
      },
      {
        id: '01950000-0000-7000-8000-000000000202',
        folderId: ID_COMPOUND,
        title: 'Bộ thẻ độc lập',
        updatedAt: '2026-12-30T11:00:00.000Z',
        sourceKind: 'standalone',
      },
    ])

    const jpNode = findFolderNodeInTree(tree, ID_JP)!
    const itNode = findFolderNodeInTree(tree, ID_IT)!

    assert.equal(countSubtreeItemsForMode(jpNode, 'quiz'), 2)
    assert.equal(countSubtreeItemsForMode(jpNode, 'flashcards'), 2)
    assert.equal(countSubtreeItemsForMode(itNode, 'quiz'), 1)
    assert.equal(countSubtreeItemsForMode(itNode, 'flashcards'), 0)
  })

  it('flattens folder options with path labels and disables excluded subtrees', () => {
    const tree = buildFolderTree(SAMPLE_FOLDERS, SAMPLE_SETS)
    const options = flattenFolderOptions(tree, { excludeSubtreeOfId: ID_N4 })

    const byId = new Map(options.map((opt) => [opt.id, opt]))
    assert.equal(byId.get(ID_JP)?.disabled, false)
    assert.equal(byId.get(ID_N3)?.disabled, false)
    assert.equal(byId.get(ID_IT)?.disabled, false)
    assert.equal(byId.get(ID_N4)?.disabled, true)
    assert.equal(byId.get(ID_KANJI)?.disabled, true)
    assert.equal(byId.get(ID_COMPOUND)?.disabled, true)
    assert.equal(byId.get(ID_COMPOUND)?.pathLabel, 'Tiếng Nhật / N4 / Kanji / Từ ghép')
    assert.equal(byId.get(ID_COMPOUND)?.depth, 3)
  })
})

describe('detectFolderCycle & getSubtreeFolderIds', () => {
  it('detects self-moves and moves into direct or deep descendants', () => {
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_JP, ID_JP), true)
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_JP, ID_N4), true)
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_JP, ID_KANJI), true)
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_JP, ID_COMPOUND), true)
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_N4, ID_COMPOUND), true)
  })

  it('allows valid moves to root, sibling, or unrelated branch', () => {
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_COMPOUND, null), false)
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_COMPOUND, ID_N3), false)
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_N4, ID_IT), false)
    assert.equal(detectFolderCycle(SAMPLE_FOLDERS, ID_JP, ID_IT), false)
  })

  it('collects entire subtree folder IDs safely', () => {
    const jpSubtree = getSubtreeFolderIds(SAMPLE_FOLDERS, ID_JP)
    assert.deepEqual(new Set(jpSubtree), new Set([ID_JP, ID_N4, ID_N3, ID_KANJI, ID_COMPOUND]))

    const leafSubtree = getSubtreeFolderIds(SAMPLE_FOLDERS, ID_COMPOUND)
    assert.deepEqual(leafSubtree, [ID_COMPOUND])

    const missingSubtree = getSubtreeFolderIds(
      SAMPLE_FOLDERS,
      '01950000-0000-7000-8000-999999999999',
    )
    assert.deepEqual(missingSubtree, [])
  })
})
