export const COLOR_THEME_IDS = [
  'emerald',
  'green',
  'teal',
  'blue',
  'indigo',
  'violet',
  'amber',
  'orange',
  'rose',
  'stone',
] as const

export type ColorThemeId = (typeof COLOR_THEME_IDS)[number]

export const DEFAULT_COLOR_THEME: ColorThemeId = 'emerald'
export const COLOR_THEME_COOKIE = 'geminiquiz-color-theme'
export const COLOR_THEME_STORAGE_KEY = 'geminiquiz-color-theme'
export const COLOR_THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export interface ColorThemeOption {
  id: ColorThemeId
  label: string
  description: string
  /** OKLCH swatch chuẩn từ bảng màu chính thức shadcn/ui (Shade 600 / Stone 700) */
  swatch: string
}

export const COLOR_THEME_OPTIONS: readonly ColorThemeOption[] = [
  {
    id: 'emerald',
    label: 'Ngọc lục bảo',
    description: 'Mặc định · Tươi mát, dịu mắt',
    swatch: 'oklch(0.596 0.145 163.225)',
  },
  {
    id: 'green',
    label: 'Xanh lá',
    description: 'Tông xanh lá trang tính',
    swatch: 'oklch(0.627 0.194 149.214)',
  },
  {
    id: 'teal',
    label: 'Xanh mòng két',
    description: 'Mát mẻ, cân bằng',
    swatch: 'oklch(0.6 0.118 184.704)',
  },
  {
    id: 'blue',
    label: 'Xanh dương',
    description: 'Chuyên nghiệp, sắc nét',
    swatch: 'oklch(0.546 0.245 262.881)',
  },
  {
    id: 'indigo',
    label: 'Chàm',
    description: 'Sâu lắng, tập trung',
    swatch: 'oklch(0.511 0.262 276.966)',
  },
  {
    id: 'violet',
    label: 'Tím Violet',
    description: 'Hiện đại, phong cách AI',
    swatch: 'oklch(0.541 0.281 293.009)',
  },
  {
    id: 'amber',
    label: 'Hổ phách',
    description: 'Ấm áp, nổi bật',
    swatch: 'oklch(0.666 0.179 58.318)',
  },
  {
    id: 'orange',
    label: 'Cam',
    description: 'Năng động, tươi sáng',
    swatch: 'oklch(0.646 0.222 41.116)',
  },
  {
    id: 'rose',
    label: 'Hồng san hô',
    description: 'Tinh tế, trẻ trung',
    swatch: 'oklch(0.586 0.253 17.585)',
  },
  {
    id: 'stone',
    label: 'Đá tối giản',
    description: 'Đơn sắc nguyên bản',
    swatch: 'oklch(0.444 0.011 73.639)',
  },
] as const

const COLOR_THEME_SET: ReadonlySet<string> = new Set(COLOR_THEME_IDS)

export function isColorThemeId(value: unknown): value is ColorThemeId {
  return typeof value === 'string' && COLOR_THEME_SET.has(value)
}

export function parseColorTheme(value: string | null | undefined): ColorThemeId {
  if (!value) return DEFAULT_COLOR_THEME
  const normalized = value.trim().toLowerCase()
  return isColorThemeId(normalized) ? normalized : DEFAULT_COLOR_THEME
}

export function getColorThemeOption(id: ColorThemeId): ColorThemeOption {
  return COLOR_THEME_OPTIONS.find((item) => item.id === id) ?? COLOR_THEME_OPTIONS[0]!
}

export function buildColorThemeCookie(theme: ColorThemeId): string {
  return `${COLOR_THEME_COOKIE}=${theme}; Path=/; Max-Age=${COLOR_THEME_COOKIE_MAX_AGE}; SameSite=Lax`
}
