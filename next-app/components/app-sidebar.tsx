'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FileUpIcon, SparklesIcon, TagIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { FolderTreeSidebar } from '@/features/folders/components/folder-tree-sidebar'
import type { SidebarFolderData } from '@/features/folders/schemas'

export interface AppSidebarProps {
  data: SidebarFolderData
  onNavigate?: () => void
}

export function AppSidebar({ data, onNavigate }: AppSidebarProps) {
  const pathname = usePathname()
  const isImportRoute = pathname === '/import'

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

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-3.5">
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

        <FolderTreeSidebar data={data} onNavigate={onNavigate} />

        <Separator />

        <section aria-label="Danh sách Tag" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Thẻ (Tag)
            </span>
            <Badge variant="outline">M7</Badge>
          </div>
          <Empty className="border-sidebar-border bg-background/50 border border-dashed p-4">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <TagIcon />
              </EmptyMedia>
              <EmptyTitle className="text-sm">Chưa có Tag</EmptyTitle>
              <EmptyDescription className="text-xs">
                Phân loại chéo nhiều-nhiều sẽ được triển khai ở M7.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      </div>
    </div>
  )
}
