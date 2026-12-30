'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FileUpIcon, ShuffleIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { FolderTreeSidebar } from '@/features/folders/components/folder-tree-sidebar'
import type { SidebarFolderData } from '@/features/folders/schemas'
import { TagSidebarSection, type SidebarTagData } from '@/features/tags/public-client'

export interface AppSidebarProps {
  data: SidebarFolderData
  tagData: SidebarTagData
  onNavigate?: () => void
}

export function AppSidebar({ data, tagData, onNavigate }: AppSidebarProps) {
  const pathname = usePathname()
  const isImportRoute = pathname === '/import'
  const isCustomPracticeRoute = pathname === '/practice/custom'

  return (
    <div className="bg-sidebar text-sidebar-foreground flex h-full flex-col">
      <div className="border-sidebar-border flex h-14 items-center justify-between border-b px-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="focus-visible:ring-sidebar-ring flex items-center gap-2 rounded-lg font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          <SparklesIcon className="text-primary size-4" aria-hidden="true" />
          <span>GeminiQuiz</span>
        </Link>
      </div>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3.5">
        <Button
          variant={isImportRoute ? 'secondary' : 'outline'}
          size="sm"
          className="w-full justify-start"
          render={<Link href="/import" onClick={onNavigate} />}
          nativeButton={false}
        >
          <FileUpIcon data-icon="inline-start" aria-hidden="true" />
          Import JSON
        </Button>

        <Button
          variant={isCustomPracticeRoute ? 'secondary' : 'outline'}
          size="sm"
          className="w-full justify-start"
          render={<Link href="/practice/custom" onClick={onNavigate} />}
          nativeButton={false}
        >
          <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
          Làm bài tổng hợp
        </Button>

        <FolderTreeSidebar data={data} onNavigate={onNavigate} />

        <Separator />

        <TagSidebarSection data={tagData} onNavigate={onNavigate} />
      </div>
    </div>
  )
}
