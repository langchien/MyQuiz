'use client'

import * as React from 'react'
import {
  COLOR_THEME_STORAGE_KEY,
  DEFAULT_COLOR_THEME,
  buildColorThemeCookie,
  parseColorTheme,
  type ColorThemeId,
} from '@/lib/color-theme'

interface ColorThemeContextValue {
  colorTheme: ColorThemeId
  setColorTheme: (next: ColorThemeId) => void
  resetColorTheme: () => void
}

const ColorThemeContext = React.createContext<ColorThemeContextValue | null>(null)

function applyColorThemeToDocument(theme: ColorThemeId): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.colorTheme = theme
}

function persistColorTheme(theme: ColorThemeId): void {
  if (typeof document !== 'undefined') {
    document.cookie = buildColorThemeCookie(theme)
  }
  try {
    window.localStorage.setItem(COLOR_THEME_STORAGE_KEY, theme)
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage (ví dụ chế độ riêng tư nghiêm ngặt)
  }
}

export function ColorThemeProvider({
  initialTheme = DEFAULT_COLOR_THEME,
  children,
}: {
  initialTheme?: ColorThemeId
  children: React.ReactNode
}) {
  const [colorTheme, setColorThemeState] = React.useState<ColorThemeId>(initialTheme)

  React.useEffect(() => {
    applyColorThemeToDocument(colorTheme)
  }, [colorTheme])

  React.useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== COLOR_THEME_STORAGE_KEY) return
      const next = parseColorTheme(event.newValue)
      setColorThemeState(next)
      applyColorThemeToDocument(next)
      document.cookie = buildColorThemeCookie(next)
    }

    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  const setColorTheme = React.useCallback((next: ColorThemeId) => {
    setColorThemeState(next)
    applyColorThemeToDocument(next)
    persistColorTheme(next)
  }, [])

  const resetColorTheme = React.useCallback(() => {
    setColorTheme(DEFAULT_COLOR_THEME)
  }, [setColorTheme])

  const value = React.useMemo<ColorThemeContextValue>(
    () => ({ colorTheme, setColorTheme, resetColorTheme }),
    [colorTheme, setColorTheme, resetColorTheme],
  )

  return <ColorThemeContext value={value}>{children}</ColorThemeContext>
}

export function useColorTheme(): ColorThemeContextValue {
  const ctx = React.use(ColorThemeContext)
  if (!ctx) {
    throw new Error('useColorTheme phải được dùng bên trong ColorThemeProvider')
  }
  return ctx
}
