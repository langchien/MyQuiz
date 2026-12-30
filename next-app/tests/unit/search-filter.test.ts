import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { SidebarFolderData } from '../../features/folders/schemas'
import {
  buildSearchableItems,
  filterQuickSearchItem,
  normalizeForSearch,
  scoreSearchMatch,
  tokenizeSearchQuery,
} from '../../features/search/search-filter'
import type { SidebarTagData } from '../../features/tags/schemas'

describe('search-filter helpers', () => {
  it('normalizes Vietnamese diacritics and đ/Đ while preserving Japanese dakuten/handakuten', () => {
    assert.equal(normalizeForSearch('Mạng Máy Tính'), 'mang may tinh')
    assert.equal(normalizeForSearch('Đề thi Ôn tập — Tiếng Việt'), 'de thi on tap — tieng viet')
    assert.equal(normalizeForSearch('ĐẠI SỐ'), 'dai so')

    // Japanese Kanji / Kana / dakuten / handakuten MUST remain distinct
    assert.equal(normalizeForSearch('出発'), '出発')
    assert.equal(normalizeForSearch('しゅっぱつ'), 'しゅっぱつ')
    assert.equal(normalizeForSearch('ネットワーク'), 'ネットワーク')
    assert.notEqual(normalizeForSearch('が'), normalizeForSearch('か'))
    assert.notEqual(normalizeForSearch('ぱ'), normalizeForSearch('は'))
    assert.notEqual(normalizeForSearch('だ'), normalizeForSearch('た'))
  })

  it('tokenizes multi-word queries and strips leading # prefixes for tag lookups', () => {
    assert.deepEqual(tokenizeSearchQuery('   '), [])
    assert.deepEqual(tokenizeSearchQuery('#kanji-n4'), ['kanji-n4'])
    assert.deepEqual(tokenizeSearchQuery('##Ôn   thi   N4'), ['on', 'thi', 'n4'])
    assert.deepEqual(tokenizeSearchQuery('#C#'), ['c#'])
  })

  it('scores Vietnamese, Japanese, multi-token, and keyword matches accurately', () => {
    // Empty query matches everything with score 1
    assert.equal(scoreSearchMatch('', 'Bất kỳ tiêu đề nào'), 1)
    assert.equal(scoreSearchMatch('   ', 'Bất kỳ tiêu đề nào'), 1)

    // Vietnamese accent-insensitive matching
    assert.ok(scoreSearchMatch('mang may tinh', 'Mạng máy tính — Chương 1') > 0.5)
    assert.ok(scoreSearchMatch('de on thi', 'Đề ôn thi cuối kỳ') > 0.5)
    assert.ok(scoreSearchMatch('#on thi', 'Ôn thi') > 0.5)

    // Japanese exact/substring matching & dakuten sensitivity
    assert.ok(scoreSearchMatch('出発', 'Từ vựng 出発 và 到着') > 0.5)
    assert.ok(scoreSearchMatch('しゅっぱつ', 'Cách đọc しゅっぱつ') > 0.5)
    assert.equal(scoreSearchMatch('が', 'か'), 0)
    assert.equal(scoreSearchMatch('か', 'が'), 0)

    // Multi-token AND semantics: all tokens must match
    assert.ok(scoreSearchMatch('kanji n4', 'Kanji N4 Bài 1') > 0.5)
    assert.equal(scoreSearchMatch('kanji n3', 'Kanji N4 Bài 1'), 0)

    // Cross-field match via keywords (e.g., folderPath)
    assert.ok(scoreSearchMatch('n4', 'Bài 1', ['Tiếng Nhật / N4']) > 0)
    assert.ok(scoreSearchMatch('nhat bai 1', 'Bài 1', ['Tiếng Nhật / N4']) > 0)
    assert.equal(scoreSearchMatch('cntt', 'Bài 1', ['Tiếng Nhật / N4']), 0)

    // Ranking order: exact > prefix > word-start > substring > keyword-only
    const exact = scoreSearchMatch('mang', 'Mạng')
    const prefix = scoreSearchMatch('mang', 'Mạng máy tính')
    const wordStart = scoreSearchMatch('mang', 'Lý thuyết Mạng')
    const substring = scoreSearchMatch('mang', 'Cẩm nang quangmạng')
    const keywordOnly = scoreSearchMatch('mang', 'Chương 1', ['CNTT / Mạng'])

    assert.ok(exact > prefix, `expected exact (${exact}) > prefix (${prefix})`)
    assert.ok(prefix > wordStart, `expected prefix (${prefix}) > wordStart (${wordStart})`)
    assert.ok(wordStart > substring, `expected wordStart (${wordStart}) > substring (${substring})`)
    assert.ok(
      substring > keywordOnly,
      `expected substring (${substring}) > keywordOnly (${keywordOnly})`,
    )
    assert.ok(keywordOnly > 0)
  })

  it('flattens nested sidebar folders, quiz sets with folderPath, and tags cleanly', () => {
    const sidebarData: Pick<SidebarFolderData, 'ok' | 'tree'> = {
      ok: true,
      tree: [
        {
          id: 'f-jp',
          name: 'Tiếng Nhật',
          parentId: null,
          position: 0,
          quizSets: [{ id: 's-root', folderId: 'f-jp', title: 'Tổng hợp JLPT', updatedAt: '' }],
          flashcardDecks: [
            { id: 'd-root', folderId: 'f-jp', title: 'Flashcard JLPT', updatedAt: '' },
          ],
          children: [
            {
              id: 'f-n4',
              name: 'N4',
              parentId: 'f-jp',
              position: 0,
              quizSets: [{ id: 's-kanji', folderId: 'f-n4', title: 'Kanji Bài 1', updatedAt: '' }],
              flashcardDecks: [],
              children: [],
            },
          ],
        },
      ],
    }

    const tagData: Pick<SidebarTagData, 'ok' | 'tags'> = {
      ok: true,
      tags: [
        {
          id: 't-1',
          name: 'Kanji-N4',
          normalizedName: 'kanji-n4',
          quizSetCount: 2,
          flashcardDeckCount: 1,
        },
      ],
    }

    const items = buildSearchableItems(sidebarData, tagData)
    assert.deepEqual(items.quizSets, [
      { id: 's-root', title: 'Tổng hợp JLPT', folderId: 'f-jp', folderPath: 'Tiếng Nhật' },
      { id: 's-kanji', title: 'Kanji Bài 1', folderId: 'f-n4', folderPath: 'Tiếng Nhật / N4' },
    ])
    assert.deepEqual(items.flashcardDecks, [
      { id: 'd-root', title: 'Flashcard JLPT', folderId: 'f-jp', folderPath: 'Tiếng Nhật' },
    ])
    assert.deepEqual(items.folders, [
      {
        id: 'f-jp',
        name: 'Tiếng Nhật',
        pathLabel: 'Tiếng Nhật',
        totalQuizSetCount: 2,
        totalFlashcardDeckCount: 1,
      },
      {
        id: 'f-n4',
        name: 'N4',
        pathLabel: 'Tiếng Nhật / N4',
        totalQuizSetCount: 1,
        totalFlashcardDeckCount: 0,
      },
    ])
    assert.deepEqual(items.tags, [
      { id: 't-1', name: 'Kanji-N4', quizSetCount: 2, flashcardDeckCount: 1 },
    ])

    // Graceful empty result when DB load failed
    const failed = buildSearchableItems({ ok: false, tree: [] }, { ok: false, tags: [] })
    assert.deepEqual(failed, { quizSets: [], flashcardDecks: [], folders: [], tags: [] })
  })

  it('filterQuickSearchItem restricts results to tags when query starts with #', () => {
    // Plain query matches sets, folders, tags, and actions
    assert.ok(filterQuickSearchItem('set:1', 'kanji', ['Kanji N4', 'Tiếng Nhật / N4']) > 0)
    assert.ok(filterQuickSearchItem('tag:1', 'kanji', ['Kanji-N4']) > 0)
    assert.ok(filterQuickSearchItem('folder:1', 'kanji', ['Tiếng Nhật / Kanji']) > 0)

    // Leading '#' narrows results strictly to tag:* items
    assert.equal(filterQuickSearchItem('set:1', '#', ['Kanji N4', 'Tiếng Nhật / N4']), 0)
    assert.equal(filterQuickSearchItem('folder:1', '#kanji', ['Tiếng Nhật / Kanji']), 0)
    assert.equal(filterQuickSearchItem('action:import', '#import', ['Import JSON']), 0)
    assert.equal(filterQuickSearchItem('tag:1', '#', ['Kanji-N4']), 1)
    assert.ok(filterQuickSearchItem('tag:1', '#kanji', ['Kanji-N4']) > 0.5)
    assert.equal(filterQuickSearchItem('tag:1', '#mang', ['Kanji-N4']), 0)
  })
})
