import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validateQuizImportJson } from '../../lib/quiz-json-schema'
import {
  DEFAULT_SAMPLE_PROMPT,
  DEFAULT_SAMPLE_PROMPT_ID,
  getSamplePromptPreset,
  SAMPLE_PROMPT_PRESETS,
} from '../../lib/sample-prompt'

describe('sample-prompt presets', () => {
  it('exports 3 distinct presets with general as the default', () => {
    assert.equal(SAMPLE_PROMPT_PRESETS.length, 3)
    assert.deepEqual(
      SAMPLE_PROMPT_PRESETS.map((p) => p.id),
      ['general', 'japanese', 'it'],
    )
    assert.equal(DEFAULT_SAMPLE_PROMPT_ID, 'general')
    assert.equal(DEFAULT_SAMPLE_PROMPT, getSamplePromptPreset('general').prompt)
  })

  it('every preset references required JSON keys and embeds a self-validating JSON example', () => {
    const requiredTokens = [
      '"title"',
      '"tags"',
      '"questions"',
      '"SINGLE_CHOICE"',
      '"MULTIPLE_CHOICE"',
      '"TRUE_FALSE"',
      '"FILL_BLANK"',
      '"acceptedAnswers"',
      '"caseSensitive"',
      '"question"',
      '"hint"',
      '"options"',
      '"text"',
      '"isCorrect"',
      '"explanation"',
    ]

    for (const preset of SAMPLE_PROMPT_PRESETS) {
      assert.ok(preset.label.trim().length > 0, `${preset.id}: label must not be empty`)
      assert.ok(preset.description.trim().length > 0, `${preset.id}: description must not be empty`)

      for (const token of requiredTokens) {
        assert.ok(
          preset.prompt.includes(token),
          `${preset.id}: prompt must mention schema token ${token}`,
        )
      }

      const jsonBlockMatch = preset.prompt.match(/```json\r?\n([\s\S]*?)\r?\n```/)
      assert.ok(
        jsonBlockMatch?.[1],
        `${preset.id}: prompt must include an embedded \`\`\`json example`,
      )

      const validation = validateQuizImportJson(jsonBlockMatch[1])
      assert.equal(
        validation.valid,
        true,
        `${preset.id}: embedded JSON example must pass validation (${validation.errors.map((e) => e.message).join('; ')})`,
      )
      assert.equal(
        validation.warnings.length,
        0,
        `${preset.id}: embedded JSON example should have 0 warnings (${validation.warnings.map((w) => w.message).join('; ')})`,
      )
      assert.ok(
        (validation.data?.tags.length ?? 0) > 0,
        `${preset.id}: embedded JSON example should include sample tags`,
      )

      const questionTypes = new Set((validation.data?.questions ?? []).map((q) => q.type))
      assert.deepEqual(
        questionTypes,
        new Set(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'FILL_BLANK']),
        `${preset.id}: embedded JSON example should demonstrate all 4 question types`,
      )
    }
  })
})
