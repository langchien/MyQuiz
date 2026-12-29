'use client'

import * as React from 'react'
import { MenuIcon } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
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

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-65 shrink-0 border-r border-sidebar-border lg:block">
        <div className="sticky top-0 h-screen">
          <AppSidebar />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-xs lg:px-6">
          <div className="flex items-center gap-2">
            <div className="lg:hidden">
              <Sheet>
                <SheetTrigger
                  render={
                    <Button variant="ghost" size="icon" aria-label="Mở thanh điều hướng" />
                  }
                >
                  <MenuIcon />
                </SheetTrigger>
                <SheetContent side="left" className="w-70 p-0">
                  <SheetHeader className="sr-only">
                    <SheetTitle>Điều hướng GeminiQuiz</SheetTitle>
                    <SheetDescription>Danh sách Thư mục và Tag</SheetDescription>
                  </SheetHeader>
                  <AppSidebar />
                </SheetContent>
              </Sheet>
            </div>
            <span className="text-sm font-medium text-muted-foreground">
              Không gian tự học cá nhân
            </span>
          </div>

          <div className="flex items-center gap-2">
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
