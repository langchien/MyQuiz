'use client'

import Link from 'next/link'
import {
  ChevronRightIcon,
  DownloadIcon,
  FileUpIcon,
  FolderIcon,
  FolderInputIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SIDEBAR_TREE_MAX_INDENT_DEPTH } from '@/lib/sidebar-layout'
import { cn } from '@/lib/utils'
import type { FolderTreeNode } from '../schemas'
import { countSubtreeItemsForMode } from '../tree'

export type FolderSidebarMode = 'quiz' | 'flashcards'

export interface FolderTreeNodeCallbacks {
  onToggleExpand: (folderId: string) => void
  onImportToFolder: (folder: FolderTreeNode) => void
  onCreateChild: (folder: FolderTreeNode) => void
  onCreateFlashcardDeck?: (folder: FolderTreeNode) => void
  onExportFolder: (folder: FolderTreeNode) => void
  onRenameFolder: (folder: FolderTreeNode) => void
  onMoveFolder: (folder: FolderTreeNode) => void
  onDeleteFolder: (folder: FolderTreeNode) => void
  onNavigate?: () => void
}

export interface FolderTreeNodeProps {
  mode: FolderSidebarMode
  node: FolderTreeNode
  depth: number
  expandedIds: ReadonlySet<string>
  activeFolderId: string | null
  callbacks: FolderTreeNodeCallbacks
}

function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count)
}

export function FolderTreeNodeItem({
  mode,
  node,
  depth,
  expandedIds,
  activeFolderId,
  callbacks,
}: FolderTreeNodeProps) {
  const isExpanded = expandedIds.has(node.id)
  const isActiveFolder = activeFolderId === node.id
  const hasSubfolders = node.children.length > 0
  const itemCount = countSubtreeItemsForMode(node, mode)
  const hasBadge = itemCount > 0
  const itemLabel = mode === 'flashcards' ? 'bộ thẻ' : 'bộ đề'
  const folderHref =
    mode === 'flashcards' ? `/flashcards/folders/${node.id}` : `/folders/${node.id}`
  const tooltipText = hasBadge ? `${node.name} (${itemCount} ${itemLabel})` : node.name
  const shouldIndentChildren = depth < SIDEBAR_TREE_MAX_INDENT_DEPTH

  return (
    <Collapsible
      open={isExpanded && hasSubfolders}
      onOpenChange={() => {
        if (hasSubfolders) {
          callbacks.onToggleExpand(node.id)
        }
      }}
      render={<SidebarMenuItem />}
    >
      <div className="group/folder-row relative flex items-center gap-0.5">
        <CollapsibleTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={!hasSubfolders}
              className={cn(
                'text-muted-foreground hover:text-foreground shrink-0',
                !hasSubfolders && 'opacity-25',
              )}
              aria-label={
                hasSubfolders
                  ? isExpanded
                    ? `Thu gọn thư mục ${node.name}`
                    : `Mở rộng thư mục ${node.name}`
                  : `Thư mục ${node.name} chưa có thư mục con`
              }
            />
          }
        >
          <ChevronRightIcon
            className={cn(
              'transition-transform duration-150',
              isExpanded && hasSubfolders && 'rotate-90',
            )}
            aria-hidden="true"
          />
        </CollapsibleTrigger>

        <Tooltip>
          <TooltipTrigger
            delay={250}
            render={
              <SidebarMenuButton
                isActive={isActiveFolder}
                render={<Link href={folderHref} onClick={callbacks.onNavigate} />}
                className={cn(
                  'h-8 min-w-0 flex-1',
                  hasBadge
                    ? 'pr-12 md:pr-10 md:group-has-data-[sidebar=menu-action]/menu-item:pr-10'
                    : 'pr-8',
                )}
              />
            }
          >
            {isExpanded && hasSubfolders ? (
              <FolderOpenIcon aria-hidden="true" className="text-info" />
            ) : (
              <FolderIcon aria-hidden="true" className="text-info" />
            )}
            <span className="truncate">{node.name}</span>
          </TooltipTrigger>
          <TooltipContent side="right" align="center">
            {tooltipText}
          </TooltipContent>
        </Tooltip>

        {hasBadge ? (
          <SidebarMenuBadge className="text-muted-foreground top-1.5 right-7 md:right-1.5 md:transition-opacity md:group-focus-within/folder-row:opacity-0 md:group-hover/folder-row:opacity-0">
            {formatBadgeCount(itemCount)}
          </SidebarMenuBadge>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuAction
                type="button"
                aria-label={`Thao tác với thư mục ${node.name}`}
                className="top-1.5 right-1 aria-expanded:bg-sidebar-accent aria-expanded:opacity-100 md:opacity-0 md:group-focus-within/folder-row:opacity-100 md:group-hover/folder-row:opacity-100"
              />
            }
          >
            <MoreHorizontalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" sideOffset={4} className="min-w-44">
            <DropdownMenuGroup>
              {mode === 'flashcards' && callbacks.onCreateFlashcardDeck ? (
                <DropdownMenuItem onClick={() => callbacks.onCreateFlashcardDeck?.(node)}>
                  <PlusIcon aria-hidden="true" />
                  Tạo bộ thẻ mới
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={() => callbacks.onImportToFolder(node)}>
                <FileUpIcon aria-hidden="true" />
                Import vào thư mục này
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => callbacks.onCreateChild(node)}>
                <FolderPlusIcon aria-hidden="true" />
                Tạo thư mục con
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => callbacks.onExportFolder(node)}>
                <DownloadIcon aria-hidden="true" />
                Xuất nhánh (.json)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => callbacks.onRenameFolder(node)}>
                <PencilIcon aria-hidden="true" />
                Đổi tên
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => callbacks.onMoveFolder(node)}>
                <FolderInputIcon aria-hidden="true" />
                Di chuyển...
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onClick={() => callbacks.onDeleteFolder(node)}>
                <Trash2Icon aria-hidden="true" />
                Xóa thư mục
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {hasSubfolders ? (
        <CollapsibleContent>
          <ul
            data-slot="sidebar-menu-sub"
            data-sidebar="menu-sub"
            className={cn(
              'flex min-w-0 flex-col gap-0.5 py-0.5',
              // Thụt đúng 12px/cấp (ml-3) và dừng tại cấp 5 (depth = 4) để tránh cắt cụt tên
              shouldIndentChildren && 'border-sidebar-border ml-3 border-l',
            )}
          >
            {node.children.map((child) => (
              <FolderTreeNodeItem
                key={child.id}
                mode={mode}
                node={child}
                depth={depth + 1}
                expandedIds={expandedIds}
                activeFolderId={activeFolderId}
                callbacks={callbacks}
              />
            ))}
          </ul>
        </CollapsibleContent>
      ) : null}
    </Collapsible>
  )
}
