'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { AppSidebar, getHeaderMetaByPathname } from '@/components/app-sidebar'
import { ColorThemePicker } from '@/components/color-theme-picker'
import { ThemeToggle } from '@/components/theme-toggle'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import type { SidebarFolderData } from '@/features/folders/schemas'
import { QuickSearch } from '@/features/search/public-client'
import type { SidebarTagData } from '@/features/tags/schemas'
import {
  SIDEBAR_WIDTH_DEFAULT,
  clampSidebarWidth,
  serializeSidebarWidthCookie,
} from '@/lib/sidebar-layout'

function isPracticeFocusRoute(pathname: string | null): boolean {
  if (!pathname) return false
  return (
    /^\/sets\/[^/]+\/practice(?:\/|$)/.test(pathname) ||
    /^\/practice\/custom\/session(?:\/|$)/.test(pathname) ||
    /^\/mistakes\/practice(?:\/|$)/.test(pathname) ||
    /^\/flashcards\/study(?:\/|$)/.test(pathname) ||
    /^\/flashcards\/quiz\/[^/]+\/study(?:\/|$)/.test(pathname) ||
    /^\/flashcards\/[^/]+\/study(?:\/|$)/.test(pathname)
  )
}

export function AppShell({
  initialSidebarOpen = true,
  initialSidebarWidth = SIDEBAR_WIDTH_DEFAULT,
  sidebarData,
  tagData,
  activeMistakeCount,
  dueFlashcardCount,
  children,
}: {
  initialSidebarOpen?: boolean
  initialSidebarWidth?: number
  sidebarData: SidebarFolderData
  tagData: SidebarTagData
  activeMistakeCount: number
  dueFlashcardCount: number
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [sidebarWidth, setSidebarWidth] = React.useState(() =>
    clampSidebarWidth(initialSidebarWidth),
  )
  const [isResizing, setIsResizing] = React.useState(false)

  const handleSidebarWidthChange = React.useCallback((nextWidth: number) => {
    setSidebarWidth(clampSidebarWidth(nextWidth))
  }, [])

  const handleSidebarWidthCommit = React.useCallback((finalWidth: number) => {
    const clamped = clampSidebarWidth(finalWidth)
    setSidebarWidth(clamped)
    document.cookie = serializeSidebarWidthCookie(clamped)
  }, [])

  if (isPracticeFocusRoute(pathname)) {
    return <div className="bg-background text-foreground min-h-screen">{children}</div>
  }

  const headerMeta = getHeaderMetaByPathname(pathname ?? '/')

  return (
    <SidebarProvider
      defaultOpen={initialSidebarOpen}
      data-sidebar-resizing={isResizing ? 'true' : undefined}
      style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties}
    >
      <AppSidebar
        data={sidebarData}
        tagData={tagData}
        activeMistakeCount={activeMistakeCount}
        dueFlashcardCount={dueFlashcardCount}
        sidebarWidth={sidebarWidth}
        onSidebarWidthChange={handleSidebarWidthChange}
        onSidebarWidthCommit={handleSidebarWidthCommit}
        onResizingChange={setIsResizing}
      />

      <SidebarInset className="bg-dot-grid min-h-svh min-w-0">
        <header className="border-border bg-background/90 sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b px-4 backdrop-blur-sm lg:px-6">
          <SidebarTrigger aria-label="Đóng hoặc mở thanh điều hướng" />
          <Separator className="my-auto h-4" orientation="vertical" />

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate text-sm font-semibold">{headerMeta.title}</span>
            <span className="text-muted-foreground hidden truncate text-xs lg:inline">
              {headerMeta.description}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <QuickSearch sidebarData={sidebarData} tagData={tagData} />
            <ColorThemePicker />
            <ThemeToggle />
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 lg:p-8">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
