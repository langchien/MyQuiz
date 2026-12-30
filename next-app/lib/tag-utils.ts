export const TAG_NAME_MAX_LENGTH = 50
export const MAX_TAGS_PER_QUIZ_SET = 20

const CONTROL_CHAR_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/

export type TagNameValidationResult =
  { ok: true; name: string; normalizedName: string } | { ok: false; error: string }

/**
 * Cleans user-entered tag text while preserving display casing and interior `#`
 * characters (e.g. `C#`, `F#`), stripping only leading `#` markers and extra whitespace.
 */
export function sanitizeTagName(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:#|\s)+/, '')
    .trim()
}

export function normalizeTagNameForCompare(raw: string): string {
  return sanitizeTagName(raw).toLocaleLowerCase('vi')
}

export function validateTagName(raw: string): TagNameValidationResult {
  if (CONTROL_CHAR_REGEX.test(raw)) {
    return {
      ok: false,
      error: 'Tên Tag không được chứa ký tự điều khiển không hợp lệ.',
    }
  }

  const name = sanitizeTagName(raw)
  if (name.length === 0) {
    return {
      ok: false,
      error: 'Tên Tag không được để trống (không tính dấu # ở đầu).',
    }
  }

  if (name.length > TAG_NAME_MAX_LENGTH) {
    return {
      ok: false,
      error: `Tên Tag tối đa ${TAG_NAME_MAX_LENGTH} ký tự.`,
    }
  }

  return {
    ok: true,
    name,
    normalizedName: name.toLocaleLowerCase('vi'),
  }
}

export function compareTags<T extends { id: string; name: string }>(a: T, b: T): number {
  const nameOrder = a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' })
  if (nameOrder !== 0) {
    return nameOrder
  }
  return a.id.localeCompare(b.id)
}

export function dedupeTagNames(
  rawNames: readonly string[],
): Array<{ name: string; normalizedName: string }> {
  const seen = new Set<string>()
  const result: Array<{ name: string; normalizedName: string }> = []

  for (const raw of rawNames) {
    const checked = validateTagName(raw)
    if (!checked.ok) {
      continue
    }
    if (seen.has(checked.normalizedName)) {
      continue
    }
    seen.add(checked.normalizedName)
    result.push({
      name: checked.name,
      normalizedName: checked.normalizedName,
    })
  }

  return result
}
