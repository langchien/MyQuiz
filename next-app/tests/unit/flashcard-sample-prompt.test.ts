import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { detectExportPackageKind } from '../../lib/export-json-schema'
import { validateFlashcardImportJson } from '../../lib/flashcard-json-schema'
import {
  FLASHCARD_JSON_STRUCTURE_PROMPT,
  FLASHCARD_SAMPLE_PROMPT_PRESETS,
  getFlashcardSamplePromptPreset,
} from '../../lib/flashcard-sample-prompt'

describe('flashcard sample prompt presets', () => {
  it('provides 3 valid presets whose JSON examples pass flashcard validator with 0 errors and domain-consistent tags', () => {
    assert.equal(FLASHCARD_SAMPLE_PROMPT_PRESETS.length, 3)

    for (const preset of FLASHCARD_SAMPLE_PROMPT_PRESETS) {
      assert.equal(getFlashcardSamplePromptPreset(preset.id).id, preset.id)

      const fenceMatch = preset.prompt.match(/```json\r?\n([\s\S]*?)\r?\n```/)
      assert.ok(fenceMatch?.[1], `Preset "${preset.id}" must include a \`\`\`json example block`)

      const detected = detectExportPackageKind(fenceMatch[1])
      assert.equal(
        detected.kind,
        'flashcard_deck',
        `Preset "${preset.id}" must detect as flashcard_deck`,
      )

      const validated = validateFlashcardImportJson(fenceMatch[1])
      assert.equal(
        validated.valid,
        true,
        `Preset "${preset.id}" example failed validation: ${validated.errors.map((e) => e.message).join('; ')}`,
      )
      assert.equal(validated.errors.length, 0)
      assert.equal(validated.warnings.length, 0)
      assert.ok((validated.data?.cards.length ?? 0) >= 2)
    }

    assert.equal(
      getFlashcardSamplePromptPreset('general').prompt.includes('["kanji-n4", "tu-vung"]'),
      false,
      'General flashcard preset should not contain Japanese tag example',
    )
    assert.equal(
      getFlashcardSamplePromptPreset('it').prompt.includes('["kanji-n4", "tu-vung"]'),
      false,
      'IT flashcard preset should not contain Japanese tag example',
    )
  })

  it('exports a standalone FLASHCARD_JSON_STRUCTURE_PROMPT with valid flashcard_deck JSON skeleton', () => {
    assert.ok(FLASHCARD_JSON_STRUCTURE_PROMPT.includes('"exportType": "flashcard_deck"'))
    assert.equal(
      FLASHCARD_JSON_STRUCTURE_PROMPT.includes('[DÁN CHỦ ĐỀ'),
      false,
      'Structure-only prompt should not embed full topic-authoring placeholders',
    )

    const fenceMatch = FLASHCARD_JSON_STRUCTURE_PROMPT.match(/```json\r?\n([\s\S]*?)\r?\n```/)
    assert.ok(fenceMatch?.[1], 'FLASHCARD_JSON_STRUCTURE_PROMPT must include a valid JSON block')

    const detected = detectExportPackageKind(fenceMatch[1])
    assert.equal(detected.kind, 'flashcard_deck')

    const validated = validateFlashcardImportJson(fenceMatch[1])
    assert.equal(
      validated.valid,
      true,
      `FLASHCARD_JSON_STRUCTURE_PROMPT JSON failed validation: ${validated.errors.map((e) => e.message).join('; ')}`,
    )
    assert.equal(validated.errors.length, 0)
    assert.equal(validated.warnings.length, 0)
    assert.ok((validated.data?.cards.length ?? 0) >= 2)
  })
})
