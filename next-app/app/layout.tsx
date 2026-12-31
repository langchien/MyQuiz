import { AppShell } from '@/components/app-shell'
import { ColorThemeProvider } from '@/components/color-theme-provider'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/toast'
import { TooltipProvider } from '@/components/ui/tooltip'
import { getDueFlashcardCount } from '@/features/flashcards/queries'
import { getSidebarFolderTree } from '@/features/folders/queries'
import { getActiveMistakeCount } from '@/features/mistakes/queries'
import { getSidebarTags } from '@/features/tags/queries'
import { COLOR_THEME_COOKIE, parseColorTheme } from '@/lib/color-theme'
import { SIDEBAR_WIDTH_COOKIE, parseSidebarWidthCookie } from '@/lib/sidebar-layout'
import type { Metadata } from 'next'
import { Geist_Mono, Noto_Sans, Noto_Sans_JP } from 'next/font/google'
import { cookies } from 'next/headers'
import './globals.css'

export const dynamic = 'force-dynamic'

const notoSans = Noto_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans',
  display: 'swap',
})

const notoSansJp = Noto_Sans_JP({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-noto-sans-jp',
  display: 'swap',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'GeminiQuiz — Trắc nghiệm Tự học Cá nhân',
  description:
    'Ứng dụng luyện tập trắc nghiệm cá nhân chạy local với cây thư mục đa cấp, Tag và quy trình Import/Export JSON từ AI.',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [cookieStore, sidebarData, tagData, mistakeCount, dueFlashcards] = await Promise.all([
    cookies(),
    getSidebarFolderTree(),
    getSidebarTags(),
    getActiveMistakeCount(),
    getDueFlashcardCount(),
  ])

  const initialColorTheme = parseColorTheme(cookieStore.get(COLOR_THEME_COOKIE)?.value)
  const sidebarStateCookie = cookieStore.get('sidebar_state')?.value
  const initialSidebarOpen = sidebarStateCookie === undefined ? true : sidebarStateCookie === 'true'
  const initialSidebarWidth = parseSidebarWidthCookie(cookieStore.get(SIDEBAR_WIDTH_COOKIE)?.value)

  return (
    <html
      lang="vi"
      data-color-theme={initialColorTheme}
      suppressHydrationWarning
      className={`${notoSans.variable} ${notoSansJp.variable} ${geistMono.variable}`}
    >
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ColorThemeProvider initialTheme={initialColorTheme}>
            <TooltipProvider>
              <Toaster>
                <AppShell
                  initialSidebarOpen={initialSidebarOpen}
                  initialSidebarWidth={initialSidebarWidth}
                  sidebarData={sidebarData}
                  tagData={tagData}
                  activeMistakeCount={mistakeCount.activeCount}
                  dueFlashcardCount={dueFlashcards.dueCount}
                >
                  {children}
                </AppShell>
              </Toaster>
            </TooltipProvider>
          </ColorThemeProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
