'use client'

import * as React from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { SidebarGroup, SidebarGroupContent, useSidebar } from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'

export interface CollapsibleSidebarGroupProps {
  label: string
  ariaLabel?: string
  count?: number | null
  isCollapsed: boolean
  onToggleCollapse: () => void
  /** Giữ nội dung hiển thị khi Sidebar thu gọn về icon mode (`Ctrl + B`). */
  keepVisibleInIconMode?: boolean
  actions?: React.ReactNode
  scrollClassName?: string
  className?: string
  children: React.ReactNode
}

/**
 * Nhóm Sidebar có tiêu đề bấm để thu gọn/mở rộng (`Collapsible`), hỗ trợ slot action bên phải
 * và vùng cuộn dọc giới hạn chiều cao.
 */
export function CollapsibleSidebarGroup({
  label,
  ariaLabel,
  count,
  isCollapsed,
  onToggleCollapse,
  keepVisibleInIconMode = false,
  actions,
  scrollClassName,
  className,
  children,
}: CollapsibleSidebarGroupProps) {
  const { isMobile, state } = useSidebar()
  const isIconCollapsed = keepVisibleInIconMode && state === 'collapsed' && !isMobile
  const isOpen = isIconCollapsed ? true : !isCollapsed

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={onToggleCollapse}
      render={
        <SidebarGroup
          aria-label={ariaLabel ?? label}
          className={cn(
            'py-1.5',
            !keepVisibleInIconMode && 'group-data-[collapsible=icon]:hidden',
            className,
          )}
        />
      }
    >
      <div
        className={cn(
          'flex h-8 shrink-0 items-center justify-between gap-1 px-1 transition-[margin,opacity] duration-200 ease-linear',
          'group-data-[collapsible=icon]:pointer-events-none group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0',
        )}
      >
        <CollapsibleTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground h-7 min-w-0 flex-1 justify-start gap-1.5 rounded-lg px-2 text-xs font-medium"
              aria-expanded={isOpen}
            />
          }
        >
          <ChevronRightIcon
            className={cn(
              'text-muted-foreground size-3.5 shrink-0 transition-transform duration-150',
              isOpen && 'rotate-90',
            )}
            aria-hidden="true"
          />
          <span className="truncate">{label}</span>
          {typeof count === 'number' && count > 0 ? (
            <span className="text-muted-foreground/80 shrink-0 font-normal tabular-nums">
              ({count})
            </span>
          ) : null}
        </CollapsibleTrigger>

        {actions ? <div className="flex shrink-0 items-center gap-0.5">{actions}</div> : null}
      </div>

      <CollapsibleContent>
        <SidebarGroupContent
          className={cn(
            scrollClassName,
            // Trong icon mode không cắt/cuộn icon gây mất tooltip/focus
            isIconCollapsed && 'max-h-none overflow-visible',
          )}
        >
          {children}
        </SidebarGroupContent>
      </CollapsibleContent>
    </Collapsible>
  )
}
