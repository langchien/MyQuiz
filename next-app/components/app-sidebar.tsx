'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BarChart3Icon,
  BookOpenCheckIcon,
  BookXIcon,
  ClockIcon,
  DatabaseBackupIcon,
  FileUpIcon,
  LayersIcon,
  ShuffleIcon,
  SparklesIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { FolderTreeSidebar } from '@/features/folders/components/folder-tree-sidebar'
import type { SidebarFolderData } from '@/features/folders/schemas'
import { TagSidebarSection, type SidebarTagData } from '@/features/tags/public-client'
import { cn } from '@/lib/utils'

export interface AppSidebarProps {
  data: SidebarFolderData
  tagData: SidebarTagData
  activeMistakeCount: number
  dueFlashcardCount: number
  onNavigate?: () => void
}

export function AppSidebar({
  data,
  tagData,
  activeMistakeCount,
  dueFlashcardCount,
  onNavigate,
}: AppSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()

  const activeSection: 'quiz' | 'flashcards' = pathname.startsWith('/flashcards')
    ? 'flashcards'
    : 'quiz'

  const isImportRoute = pathname === '/import'
  const isCustomPracticeRoute = pathname === '/practice/custom'
  const isMistakesRoute = pathname === '/mistakes' || pathname.startsWith('/mistakes/')
  const isStatsRoute = pathname === '/stats' || pathname.startsWith('/stats/')
  const isBackupRoute = pathname === '/backup'
  const isFlashcardsHomeRoute = pathname === '/flashcards'
  const isFlashcardsStudyRoute = pathname === '/flashcards/study'

  const handleSectionChange = (values: string[]) => {
    const next = values[0]
    if (next === 'flashcards' && activeSection !== 'flashcards') {
      onNavigate?.()
      router.push('/flashcards')
    } else if (next === 'quiz' && activeSection !== 'quiz') {
      onNavigate?.()
      router.push('/')
    }
  }

  const activeNavClass = 'border-brand-border bg-brand-soft text-brand hover:bg-brand-soft/80'

  return (
    <div className="bg-sidebar text-sidebar-foreground flex h-full flex-col">
      <div className="border-sidebar-border flex h-14 items-center justify-between border-b px-4">
        <Link
          href={activeSection === 'flashcards' ? '/flashcards' : '/'}
          onClick={onNavigate}
          className="focus-visible:ring-sidebar-ring flex items-center gap-2.5 rounded-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          <span className="border-brand-border bg-brand-soft text-brand flex size-7 items-center justify-center rounded-lg border">
            <SparklesIcon className="size-4" aria-hidden="true" />
          </span>
          <span>GeminiQuiz</span>
        </Link>
      </div>

      <div className="border-sidebar-border border-b px-3.5 py-2.5">
        <ToggleGroup
          value={[activeSection]}
          onValueChange={handleSectionChange}
          variant="outline"
          size="sm"
          aria-label="Chuyển phân khu học tập"
          className="grid w-full grid-cols-2"
        >
          <ToggleGroupItem
            value="quiz"
            className="aria-pressed:border-brand-border aria-pressed:bg-brand-soft aria-pressed:text-brand gap-1.5 text-xs aria-pressed:font-medium"
          >
            <BookOpenCheckIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Trắc nghiệm</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="flashcards"
            className="aria-pressed:border-brand-border aria-pressed:bg-brand-soft aria-pressed:text-brand gap-1.5 text-xs aria-pressed:font-medium"
          >
            <LayersIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Flashcard</span>
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3.5">
        {activeSection === 'quiz' ? (
          <>
            <Button
              variant="outline"
              size="sm"
              className={cn('w-full justify-start', isImportRoute && activeNavClass)}
              render={<Link href="/import" onClick={onNavigate} />}
              nativeButton={false}
            >
              <FileUpIcon data-icon="inline-start" aria-hidden="true" />
              Import JSON
            </Button>

            <Button
              variant="outline"
              size="sm"
              className={cn('w-full justify-start', isCustomPracticeRoute && activeNavClass)}
              render={<Link href="/practice/custom" onClick={onNavigate} />}
              nativeButton={false}
            >
              <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
              Làm bài tổng hợp
            </Button>

            <Button
              variant="outline"
              size="sm"
              className={cn('w-full justify-between', isMistakesRoute && activeNavClass)}
              render={<Link href="/mistakes" onClick={onNavigate} />}
              nativeButton={false}
            >
              <span className="flex items-center gap-2">
                <BookXIcon
                  className={cn(
                    'size-4 shrink-0',
                    activeMistakeCount > 0 && !isMistakesRoute && 'text-destructive',
                  )}
                  aria-hidden="true"
                />
                <span>Kho câu sai</span>
              </span>
              {activeMistakeCount > 0 ? (
                <Badge variant="destructive" className="px-1.5 py-0 text-[11px] tabular-nums">
                  {activeMistakeCount}
                </Badge>
              ) : null}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className={cn('w-full justify-start', isStatsRoute && activeNavClass)}
              render={<Link href="/stats" onClick={onNavigate} />}
              nativeButton={false}
            >
              <BarChart3Icon data-icon="inline-start" aria-hidden="true" />
              Thống kê học tập
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              size="sm"
              className={cn('w-full justify-start', isFlashcardsHomeRoute && activeNavClass)}
              render={<Link href="/flashcards" onClick={onNavigate} />}
              nativeButton={false}
            >
              <LayersIcon data-icon="inline-start" aria-hidden="true" />
              Tổng quan Flashcard
            </Button>

            <Button
              variant="outline"
              size="sm"
              className={cn('w-full justify-between', isFlashcardsStudyRoute && activeNavClass)}
              render={<Link href="/flashcards/study" onClick={onNavigate} />}
              nativeButton={false}
            >
              <span className="flex items-center gap-2">
                <ClockIcon
                  className={cn(
                    'size-4 shrink-0',
                    dueFlashcardCount > 0 && !isFlashcardsStudyRoute && 'text-warning',
                  )}
                  aria-hidden="true"
                />
                <span>Ôn thẻ đến hạn</span>
              </span>
              {dueFlashcardCount > 0 ? (
                <Badge variant="warning" className="px-1.5 py-0 text-[11px] tabular-nums">
                  {dueFlashcardCount}
                </Badge>
              ) : null}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className={cn('w-full justify-start', isImportRoute && activeNavClass)}
              render={<Link href="/import?type=flashcards" onClick={onNavigate} />}
              nativeButton={false}
            >
              <FileUpIcon data-icon="inline-start" aria-hidden="true" />
              Import JSON
            </Button>
          </>
        )}

        <FolderTreeSidebar
          data={data}
          availableTags={tagData.tags}
          mode={activeSection}
          onNavigate={onNavigate}
        />

        <Separator />

        <TagSidebarSection data={tagData} mode={activeSection} onNavigate={onNavigate} />
      </div>

      <div className="border-sidebar-border border-t p-3">
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            'text-muted-foreground hover:text-foreground w-full justify-start',
            isBackupRoute && activeNavClass,
          )}
          render={<Link href="/backup" onClick={onNavigate} />}
          nativeButton={false}
        >
          <DatabaseBackupIcon data-icon="inline-start" aria-hidden="true" />
          Sao lưu &amp; Khôi phục
        </Button>
      </div>
    </div>
  )
}
