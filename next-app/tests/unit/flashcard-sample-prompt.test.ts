import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { detectExportPackageKind } from '../../lib/export-json-schema'
import { validateFlashcardImportJson } from '../../lib/flashcard-json-schema'
import {
  FLASHCARD_SAMPLE_PROMPT_PRESETS,
  getFlashcardSamplePromptPreset,
} from '../../lib/flashcard-sample-prompt'

describe('flashcard sample prompt presets', () => {
  it('provides 3 valid presets whose JSON examples pass flashcard validator with 0 errors', () => {
    assert.equal(FLASHCARD_SAMPLE_PROMPT_PRESETS.length, 3)

    for (const preset of FLASHCARD_SAMPLE_PROMPT_PRESETS) {
      assert.equal(getFlashcardSamplePromptPreset(preset.id).id, preset.id)

      const fenceMatch = preset.prompt.match(/```json\r?\n([\s\S]*?)\r?\n```/)
      assert.ok(fenceMatch?.[1], `Preset "${preset.id}" must include a \`\`\`json example block`)

      const detected = detectExportPackageKind(fenceMatch[1])
      assert.equal(detected.kind, 'flashcard_deck', `Preset "${preset.id}" must detect as flashcard_deck`)

      const validated = validateFlashcardImportJson(fenceMatch[1])
      assert.equal(
        validated.valid,
        true,
        `Preset "${preset.id}" example failed validation: ${validated.errors.map((e) => e.message).join('; ')}`,
      )
      assert.equal(validated.errors.length, 0)
      assert.ok((validated.data?.cards.length ?? 0) >= 2)
    }
  })
})
