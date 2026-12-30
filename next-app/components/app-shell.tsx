'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { MenuIcon } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { ColorThemePicker } from '@/components/color-theme-picker'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import type { SidebarFolderData } from '@/features/folders/schemas'
import { QuickSearch } from '@/features/search/public-client'
import type { SidebarTagData } from '@/features/tags/schemas'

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
  sidebarData,
  tagData,
  activeMistakeCount,
  dueFlashcardCount,
  children,
}: {
  sidebarData: SidebarFolderData
  tagData: SidebarTagData
  activeMistakeCount: number
  dueFlashcardCount: number
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = React.useState(false)

  if (isPracticeFocusRoute(pathname)) {
    return <div className="bg-background text-foreground min-h-screen">{children}</div>
  }

  return (
    <div className="bg-background text-foreground flex min-h-screen">
      <aside className="border-sidebar-border hidden w-65 shrink-0 border-r lg:block">
        <div className="sticky top-0 h-screen">
          <AppSidebar
            data={sidebarData}
            tagData={tagData}
            activeMistakeCount={activeMistakeCount}
            dueFlashcardCount={dueFlashcardCount}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-border bg-background/95 sticky top-0 z-20 flex h-14 items-center justify-between border-b px-4 backdrop-blur-xs lg:px-6">
          <div className="flex items-center gap-2">
            <div className="lg:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger
                  render={<Button variant="ghost" size="icon" aria-label="Mở thanh điều hướng" />}
                >
                  <MenuIcon />
                </SheetTrigger>
                <SheetContent side="left" className="w-72 p-0">
                  <SheetHeader className="sr-only">
                    <SheetTitle>Điều hướng GeminiQuiz</SheetTitle>
                    <SheetDescription>Danh sách Thư mục và Tag</SheetDescription>
                  </SheetHeader>
                  <AppSidebar
                    data={sidebarData}
                    tagData={tagData}
                    activeMistakeCount={activeMistakeCount}
                    dueFlashcardCount={dueFlashcardCount}
                    onNavigate={() => setMobileOpen(false)}
                  />
                </SheetContent>
              </Sheet>
            </div>
            <span className="text-muted-foreground text-sm font-medium">
              Không gian tự học cá nhân
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <QuickSearch sidebarData={sidebarData} tagData={tagData} />
            <ColorThemePicker />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
