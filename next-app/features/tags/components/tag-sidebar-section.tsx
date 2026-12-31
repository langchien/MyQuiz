'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  AlertCircleIcon,
  HashIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  TagIcon,
  Trash2Icon,
} from 'lucide-react'
import { CollapsibleSidebarGroup } from '@/components/collapsible-sidebar-group'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { SidebarTagData, SidebarTagItem } from '../schemas'
import { DeleteTagDialog } from './delete-tag-dialog'
import { TagFormDialog } from './tag-form-dialog'

type TagDialogState =
  | { kind: 'create' }
  | { kind: 'rename'; tag: SidebarTagItem }
  | { kind: 'delete'; tag: SidebarTagItem }
  | null

function parseActiveTagId(pathname: string | null, mode: 'quiz' | 'flashcards'): string | null {
  if (!pathname) return null
  const match =
    mode === 'flashcards'
      ? pathname.match(/^\/flashcards\/tags\/([^/]+)/)
      : pathname.match(/^\/tags\/([^/]+)/)
  return match?.[1] ?? null
}

function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count)
}

export interface TagSidebarSectionProps {
  data: SidebarTagData
  mode?: 'quiz' | 'flashcards'
  isCollapsed?: boolean
  onToggleCollapse?: () => void
  onNavigate?: () => void
}

export function TagSidebarSection({
  data,
  mode = 'quiz',
  isCollapsed = false,
  onToggleCollapse,
  onNavigate,
}: TagSidebarSectionProps) {
  const pathname = usePathname()
  const router = useRouter()
  const activeTagId = parseActiveTagId(pathname, mode)

  const [dialogState, setDialogState] = React.useState<TagDialogState>(null)

  return (
    <>
      <CollapsibleSidebarGroup
        label="Thẻ (Tag)"
        ariaLabel="Danh sách Tag"
        count={data.ok ? data.totalTags : null}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => onToggleCollapse?.()}
        scrollClassName="sidebar-scrollbar max-h-[30vh] overflow-y-auto pr-0.5"
        actions={
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Tạo Tag mới"
                  disabled={!data.ok}
                  onClick={() => setDialogState({ kind: 'create' })}
                  className="text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                />
              }
            >
              <PlusIcon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="right">Tạo Tag mới</TooltipContent>
          </Tooltip>
        }
      >
        {!data.ok ? (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>Chưa kết nối DB</AlertTitle>
            <AlertDescription className="text-xs">
              Không tải được danh sách Tag từ PostgreSQL.
            </AlertDescription>
          </Alert>
        ) : data.tags.length === 0 ? (
          <Empty className="border-sidebar-border bg-background/50 border p-4">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <TagIcon />
              </EmptyMedia>
              <EmptyTitle className="text-sm">Chưa có Tag</EmptyTitle>
              <EmptyDescription className="text-xs">
                Tạo Tag như #kanji-n4 hoặc #on-thi để phân loại chéo các bộ đề.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setDialogState({ kind: 'create' })}
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Tạo Tag
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <SidebarMenu>
            {data.tags.map((tag) => {
              const isActive = activeTagId === tag.id
              const itemCount = mode === 'flashcards' ? tag.flashcardDeckCount : tag.quizSetCount
              const tagHref =
                mode === 'flashcards' ? `/flashcards/tags/${tag.id}` : `/tags/${tag.id}`
              const itemLabel = mode === 'flashcards' ? 'bộ thẻ' : 'bộ đề'
              const tooltipText = `#${tag.name} (${itemCount} ${itemLabel})`

              return (
                <SidebarMenuItem key={tag.id}>
                  <Tooltip>
                    <TooltipTrigger
                      delay={250}
                      render={
                        <SidebarMenuButton
                          isActive={isActive}
                          render={<Link href={tagHref} onClick={onNavigate} />}
                          className="pr-12 md:pr-10 md:group-has-data-[sidebar=menu-action]/menu-item:pr-10"
                        />
                      }
                    >
                      <HashIcon
                        className={cn(isActive ? 'text-brand' : 'text-note')}
                        aria-hidden="true"
                      />
                      <span className="truncate">{tag.name}</span>
                    </TooltipTrigger>
                    <TooltipContent side="right" align="center">
                      {tooltipText}
                    </TooltipContent>
                  </Tooltip>

                  <SidebarMenuBadge className="text-muted-foreground right-7 md:right-1.5 md:transition-opacity md:group-focus-within/menu-item:opacity-0 md:group-hover/menu-item:opacity-0">
                    {formatBadgeCount(itemCount)}
                  </SidebarMenuBadge>

                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <SidebarMenuAction
                          type="button"
                          showOnHover
                          aria-label={`Thao tác với Tag #${tag.name}`}
                        />
                      }
                    >
                      <MoreHorizontalIcon aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      side="right"
                      align="start"
                      sideOffset={4}
                      className="min-w-40"
                    >
                      <DropdownMenuGroup>
                        <DropdownMenuItem onClick={() => setDialogState({ kind: 'rename', tag })}>
                          <PencilIcon aria-hidden="true" />
                          Đổi tên Tag
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                      <DropdownMenuSeparator />
                      <DropdownMenuGroup>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDialogState({ kind: 'delete', tag })}
                        >
                          <Trash2Icon aria-hidden="true" />
                          Xóa Tag
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        )}
      </CollapsibleSidebarGroup>

      <TagFormDialog
        open={dialogState?.kind === 'create' || dialogState?.kind === 'rename'}
        onOpenChange={(open) => {
          if (!open) setDialogState(null)
        }}
        mode={dialogState?.kind === 'rename' ? 'rename' : 'create'}
        tag={dialogState?.kind === 'rename' ? dialogState.tag : null}
        onSuccess={() => {
          router.refresh()
        }}
      />

      <DeleteTagDialog
        open={dialogState?.kind === 'delete'}
        onOpenChange={(open) => {
          if (!open) setDialogState(null)
        }}
        target={dialogState?.kind === 'delete' ? dialogState.tag : null}
        onDeleted={(deleted) => {
          if (activeTagId === deleted.id) {
            router.push(mode === 'flashcards' ? '/flashcards' : '/')
          }
          router.refresh()
        }}
      />
    </>
  )
}
