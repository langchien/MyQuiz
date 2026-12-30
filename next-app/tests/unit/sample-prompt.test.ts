import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validateQuizImportJson } from '../../lib/quiz-json-schema'
import {
  DEFAULT_SAMPLE_PROMPT,
  DEFAULT_SAMPLE_PROMPT_ID,
  getSamplePromptPreset,
  QUIZ_JSON_STRUCTURE_PROMPT,
  SAMPLE_PROMPT_PRESETS,
} from '../../lib/sample-prompt'

const REQUIRED_SCHEMA_TOKENS = [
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
] as const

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

  it('every preset references required JSON keys, avoids position bias, and embeds a self-validating JSON example', () => {
    for (const preset of SAMPLE_PROMPT_PRESETS) {
      assert.ok(preset.label.trim().length > 0, `${preset.id}: label must not be empty`)
      assert.ok(preset.description.trim().length > 0, `${preset.id}: description must not be empty`)

      for (const token of REQUIRED_SCHEMA_TOKENS) {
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

      const questions = validation.data?.questions ?? []
      const questionTypes = new Set(questions.map((q) => q.type))
      assert.deepEqual(
        questionTypes,
        new Set(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'FILL_BLANK']),
        `${preset.id}: embedded JSON example should demonstrate all 4 question types`,
      )

      const singleChoice = questions.find((q) => q.type === 'SINGLE_CHOICE')
      assert.ok(singleChoice, `${preset.id}: must include SINGLE_CHOICE example`)
      assert.notEqual(
        singleChoice.options[0]?.isCorrect,
        true,
        `${preset.id}: SINGLE_CHOICE example should not always place the correct option first`,
      )
    }
  })

  it('keeps Japanese preset domain-consistent without leftover HTTP tag examples', () => {
    const japanese = getSamplePromptPreset('japanese').prompt
    assert.equal(
      japanese.includes('["http", "rest"]'),
      false,
      'Japanese preset should not contain leftover ["http", "rest"] tag example',
    )
    assert.ok(japanese.includes('漢字（かんじ）'))
    assert.ok(japanese.includes('CHỈ CÓ DUY NHẤT 1 phương án đúng tự nhiên'))
    assert.ok(japanese.includes('chỉ nêu âm Hán-Việt khi chắc chắn chính xác'))
    assert.ok(japanese.includes('（　）'))
  })

  it('exports a standalone QUIZ_JSON_STRUCTURE_PROMPT with valid 4-type JSON skeleton and AI rules', () => {
    for (const token of REQUIRED_SCHEMA_TOKENS) {
      assert.ok(
        QUIZ_JSON_STRUCTURE_PROMPT.includes(token),
        `QUIZ_JSON_STRUCTURE_PROMPT must mention schema token ${token}`,
      )
    }

    assert.equal(
      QUIZ_JSON_STRUCTURE_PROMPT.includes('[DÁN CHỦ ĐỀ'),
      false,
      'Structure-only prompt should not embed full topic-authoring placeholders',
    )

    const jsonBlockMatch = QUIZ_JSON_STRUCTURE_PROMPT.match(/```json\r?\n([\s\S]*?)\r?\n```/)
    assert.ok(jsonBlockMatch?.[1], 'QUIZ_JSON_STRUCTURE_PROMPT must include a valid JSON block')

    const validation = validateQuizImportJson(jsonBlockMatch[1])
    assert.equal(
      validation.valid,
      true,
      `QUIZ_JSON_STRUCTURE_PROMPT JSON must pass validation (${validation.errors.map((e) => e.message).join('; ')})`,
    )
    assert.equal(
      validation.warnings.length,
      0,
      `QUIZ_JSON_STRUCTURE_PROMPT JSON should have 0 warnings (${validation.warnings.map((w) => w.message).join('; ')})`,
    )

    const questionTypes = new Set((validation.data?.questions ?? []).map((q) => q.type))
    assert.deepEqual(
      questionTypes,
      new Set(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'FILL_BLANK']),
      'QUIZ_JSON_STRUCTURE_PROMPT JSON should illustrate all 4 question types',
    )
  })
})
