import { FolderTreeIcon, SparklesIcon, TagIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'

export function AppSidebar() {
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
        <div className="flex items-center gap-2 font-semibold tracking-tight">
          <SparklesIcon className="size-4 text-primary" aria-hidden="true" />
          <span>GeminiQuiz</span>
        </div>
        <Badge variant="secondary">M0</Badge>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
        <section aria-label="Cây thư mục" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Thư mục
            </span>
            <Badge variant="outline">M2</Badge>
          </div>
          <Empty className="border border-dashed border-sidebar-border bg-background/50 p-4">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderTreeIcon />
              </EmptyMedia>
              <EmptyTitle className="text-sm">Chưa có thư mục</EmptyTitle>
              <EmptyDescription className="text-xs">
                Cây thư mục đa cấp sẽ được triển khai ở M2.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>

        <Separator />

        <section aria-label="Danh sách Tag" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Thẻ (Tag)
            </span>
            <Badge variant="outline">M7</Badge>
          </div>
          <Empty className="border border-dashed border-sidebar-border bg-background/50 p-4">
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
