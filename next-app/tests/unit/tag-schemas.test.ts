import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  MAX_TAGS_PER_QUIZ_SET,
  TAG_NAME_MAX_LENGTH,
  createAndAttachTagSchema,
  createTagSchema,
  renameTagSchema,
  setQuizSetTagsSchema,
} from '../../features/tags/schemas'

const VALID_UUID_1 = '0194f3a2-7b1c-7000-8000-000000000001'
const VALID_UUID_2 = '0194f3a2-7b1c-7000-8000-000000000002'

describe('features/tags Zod schemas', () => {
  it('sanitizes and validates createTagSchema and renameTagSchema', () => {
    const created = createTagSchema.safeParse({ name: '  ##Kanji-N4  ' })
    assert.equal(created.success, true)
    if (created.success) {
      assert.equal(created.data.name, 'Kanji-N4')
    }

    const emptyAfterStrip = createTagSchema.safeParse({ name: '###   ' })
    assert.equal(emptyAfterStrip.success, false)

    const tooLong = createTagSchema.safeParse({ name: 'x'.repeat(TAG_NAME_MAX_LENGTH + 1) })
    assert.equal(tooLong.success, false)

    const renamed = renameTagSchema.safeParse({ id: VALID_UUID_1, name: '#C#' })
    assert.equal(renamed.success, true)
    if (renamed.success) {
      assert.equal(renamed.data.name, 'C#')
    }

    const badUuid = renameTagSchema.safeParse({ id: 'not-a-uuid', name: 'valid' })
    assert.equal(badUuid.success, false)
  })

  it('enforces max tag count in setQuizSetTagsSchema and validates createAndAttachTagSchema', () => {
    const tooManyIds = Array.from(
      { length: MAX_TAGS_PER_QUIZ_SET + 1 },
      (_, idx) => `0194f3a2-7b1c-7000-8000-${String(idx + 1).padStart(12, '0')}`,
    )

    const exceeded = setQuizSetTagsSchema.safeParse({
      quizSetId: VALID_UUID_1,
      tagIds: tooManyIds,
    })
    assert.equal(exceeded.success, false)

    const validSet = setQuizSetTagsSchema.safeParse({
      quizSetId: VALID_UUID_1,
      tagIds: [VALID_UUID_2],
      newTagNames: ['  #Ôn thi  '],
    })
    assert.equal(validSet.success, true)
    if (validSet.success) {
      assert.deepEqual(validSet.data.newTagNames, ['Ôn thi'])
    }

    const attach = createAndAttachTagSchema.safeParse({
      quizSetId: VALID_UUID_1,
      name: '#jlpt-n3',
    })
    assert.equal(attach.success, true)
    if (attach.success) {
      assert.equal(attach.data.name, 'jlpt-n3')
    }
  })
})
