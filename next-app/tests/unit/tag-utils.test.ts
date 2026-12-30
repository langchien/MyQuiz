import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  TAG_NAME_MAX_LENGTH,
  compareTags,
  dedupeTagNames,
  normalizeTagNameForCompare,
  sanitizeTagName,
  validateTagName,
} from '../../lib/tag-utils'

describe('tag-utils — sanitizeTagName & normalizeTagNameForCompare', () => {
  it('strips leading # markers and collapses extra whitespace while preserving display casing', () => {
    assert.equal(sanitizeTagName('  #Kanji-N4  '), 'Kanji-N4')
    assert.equal(sanitizeTagName('###   Ôn   thi   JLPT  '), 'Ôn thi JLPT')
    assert.equal(sanitizeTagName('# # Mạng máy tính'), 'Mạng máy tính')
    assert.equal(sanitizeTagName('漢字N4'), '漢字N4')
  })

  it('preserves interior or trailing # characters such as C# and F#', () => {
    assert.equal(sanitizeTagName('C#'), 'C#')
    assert.equal(sanitizeTagName('#C#'), 'C#')
    assert.equal(sanitizeTagName('  ## F# Core  '), 'F# Core')
  })

  it('normalizes case-insensitively across Vietnamese NFC/NFD, Latin, and Japanese', () => {
    assert.equal(normalizeTagNameForCompare('#Kanji-N4'), normalizeTagNameForCompare('kanji-n4'))
    assert.equal(normalizeTagNameForCompare('ÔN THI'), normalizeTagNameForCompare('ôn thi'))
    // NFC ("Ôn") vs NFD ("O\u0302n")
    const nfc = 'Ôn thi'
    const nfd = 'O\u0302n thi'
    assert.equal(normalizeTagNameForCompare(nfc), normalizeTagNameForCompare(nfd))
    assert.equal(normalizeTagNameForCompare('漢字N4'), normalizeTagNameForCompare('漢字n4'))
  })
})

describe('tag-utils — validateTagName', () => {
  it('accepts valid names and rejects empty, hash-only, control chars, or too-long names', () => {
    const valid = validateTagName('  #Kanji-N4  ')
    assert.equal(valid.ok, true)
    if (valid.ok) {
      assert.equal(valid.name, 'Kanji-N4')
      assert.equal(valid.normalizedName, 'kanji-n4')
    }

    assert.equal(validateTagName('').ok, false)
    assert.equal(validateTagName('   ').ok, false)
    assert.equal(validateTagName('###').ok, false)
    assert.equal(validateTagName('  #  #  ').ok, false)
    assert.equal(validateTagName('abc\u0000def').ok, false)

    const exactMax = validateTagName('a'.repeat(TAG_NAME_MAX_LENGTH))
    assert.equal(exactMax.ok, true)

    const overMax = validateTagName('a'.repeat(TAG_NAME_MAX_LENGTH + 1))
    assert.equal(overMax.ok, false)
  })
})

describe('tag-utils — compareTags & dedupeTagNames', () => {
  it('sorts tags alphabetically using Vietnamese locale with stable id tie-breaker', () => {
    const items = [
      { id: '3', name: 'Ôn thi' },
      { id: '1', name: 'Kanji-N4' },
      { id: '2', name: 'An toàn mạng' },
    ]
    const sorted = [...items].sort(compareTags)
    assert.deepEqual(
      sorted.map((item) => item.name),
      ['An toàn mạng', 'Kanji-N4', 'Ôn thi'],
    )
  })

  it('dedupes raw tag names case-insensitively while keeping first occurrence and skipping invalid ones', () => {
    const result = dedupeTagNames(['#Kanji-N4', 'kanji-n4', '###', 'Ôn thi', 'ÔN   THI', '#C#'])
    assert.deepEqual(result, [
      { name: 'Kanji-N4', normalizedName: 'kanji-n4' },
      { name: 'Ôn thi', normalizedName: 'ôn thi' },
      { name: 'C#', normalizedName: 'c#' },
    ])
  })
})
