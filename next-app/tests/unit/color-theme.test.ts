import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import {
  COLOR_THEME_COOKIE,
  COLOR_THEME_IDS,
  COLOR_THEME_OPTIONS,
  DEFAULT_COLOR_THEME,
  buildColorThemeCookie,
  getColorThemeOption,
  isColorThemeId,
  parseColorTheme,
} from '../../lib/color-theme'
import {
  getAttemptSourceBadgeVariant,
  getFlashcardStatusBadgeVariant,
  getQuestionTypeBadgeVariant,
} from '../../lib/semantic-badges'

describe('color-theme config & helpers', () => {
  it('mặc định dùng bộ màu emerald chính thức của shadcn/ui và có đủ 10 bộ màu hợp lệ', () => {
    assert.equal(DEFAULT_COLOR_THEME, 'emerald')
    assert.equal(COLOR_THEME_IDS.length, 10)
    assert.equal(COLOR_THEME_OPTIONS.length, COLOR_THEME_IDS.length)

    const optionIds = COLOR_THEME_OPTIONS.map((item) => item.id)
    assert.deepEqual(optionIds, [...COLOR_THEME_IDS])

    for (const option of COLOR_THEME_OPTIONS) {
      assert.ok(option.label.trim().length > 0, `Thiếu nhãn cho theme ${option.id}`)
      assert.ok(option.description.trim().length > 0, `Thiếu mô tả cho theme ${option.id}`)
      assert.match(option.swatch, /^oklch\(/, `Swatch của theme ${option.id} phải dùng chuẩn OKLCH`)
    }
  })

  it('parseColorTheme chấp nhận chuỗi hợp lệ (không phân biệt hoa/thường) và fallback về mặc định', () => {
    assert.equal(parseColorTheme('blue'), 'blue')
    assert.equal(parseColorTheme('  VIOLET  '), 'violet')
    assert.equal(parseColorTheme('stone'), 'stone')
    assert.equal(parseColorTheme('invalid-theme'), DEFAULT_COLOR_THEME)
    assert.equal(parseColorTheme(''), DEFAULT_COLOR_THEME)
    assert.equal(parseColorTheme(null), DEFAULT_COLOR_THEME)
    assert.equal(parseColorTheme(undefined), DEFAULT_COLOR_THEME)
  })

  it('isColorThemeId và getColorThemeOption hoạt động chính xác', () => {
    assert.equal(isColorThemeId('emerald'), true)
    assert.equal(isColorThemeId('rose'), true)
    assert.equal(isColorThemeId('magenta'), false)
    assert.equal(isColorThemeId(123), false)

    assert.equal(getColorThemeOption('emerald').label, 'Ngọc lục bảo')
    assert.equal(getColorThemeOption('stone').label, 'Đá tối giản')
  })

  it('buildColorThemeCookie tạo chuỗi cookie đúng chuẩn SameSite=Lax', () => {
    const cookie = buildColorThemeCookie('indigo')
    assert.ok(cookie.startsWith(`${COLOR_THEME_COOKIE}=indigo;`))
    assert.ok(cookie.includes('Path=/'))
    assert.ok(cookie.includes('SameSite=Lax'))
  })

  it('app/globals.css định nghĩa đầy đủ Light & Dark selectors và @theme inline tokens cho tất cả 10 bộ màu', () => {
    const globalsCssPath = path.resolve(process.cwd(), 'app', 'globals.css')
    const css = fs.readFileSync(globalsCssPath, 'utf8')

    for (const token of [
      '--color-brand:',
      '--color-brand-soft:',
      '--color-brand-border:',
      '--color-info:',
      '--color-note:',
      '--color-folder:',
    ]) {
      assert.ok(css.includes(token), `Thiếu khai báo ${token} trong app/globals.css`)
    }

    for (const id of COLOR_THEME_IDS) {
      assert.ok(
        css.includes(`:root[data-color-theme='${id}']`),
        `Thiếu selector Light Mode cho theme "${id}" trong app/globals.css`,
      )
      assert.ok(
        css.includes(`:root.dark[data-color-theme='${id}']`),
        `Thiếu selector Dark Mode cho theme "${id}" trong app/globals.css`,
      )
    }
  })
})

describe('semantic-badges helpers', () => {
  it('ánh xạ đúng variant ngữ nghĩa cho 4 dạng câu hỏi, 3 nguồn phiên và 3 trạng thái Flashcard', () => {
    assert.equal(getQuestionTypeBadgeVariant('SINGLE_CHOICE'), 'brand')
    assert.equal(getQuestionTypeBadgeVariant('MULTIPLE_CHOICE'), 'info')
    assert.equal(getQuestionTypeBadgeVariant('FILL_BLANK'), 'note')
    assert.equal(getQuestionTypeBadgeVariant('TRUE_FALSE'), 'warning')
    assert.equal(getQuestionTypeBadgeVariant('UNKNOWN'), 'secondary')

    assert.equal(getAttemptSourceBadgeVariant('QUIZ_SET'), 'brand')
    assert.equal(getAttemptSourceBadgeVariant('CUSTOM_PRACTICE'), 'info')
    assert.equal(getAttemptSourceBadgeVariant('MISTAKE_REVIEW'), 'destructive')

    assert.equal(getFlashcardStatusBadgeVariant('NEW'), 'info')
    assert.equal(getFlashcardStatusBadgeVariant('LEARNING'), 'warning')
    assert.equal(getFlashcardStatusBadgeVariant('MASTERED'), 'success')
  })
})
