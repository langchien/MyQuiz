'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import {
  AlertCircleIcon,
  ChevronsDownUpIcon,
  FolderPlusIcon,
  FolderTreeIcon,
  PlusIcon,
} from 'lucide-react'
import { CollapsibleSidebarGroup } from '@/components/collapsible-sidebar-group'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { SidebarMenu } from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { downloadJsonExport, getFolderBranchExportUrl } from '@/features/import-export/public-client'
import type { SidebarTagItem } from '@/features/tags/public-client'
import type { DeleteFolderResult, SidebarFolderData } from '../schemas'
import { computeSubtreeStats, getSubtreeFolderIds } from '../tree'
import {
  collectSubtreeFlashcardDeckIds,
  collectSubtreeQuizSetIds,
  parseFolderRouteTarget,
  useExpandedFolders,
} from '../use-expanded-folders'
import { FolderTreeDialogs, type FolderSidebarDialogState } from './folder-tree-dialogs'
import {
  FolderTreeNodeItem,
  type FolderSidebarMode,
  type FolderTreeNodeCallbacks,
} from './folder-tree-node'

export interface FolderTreeSidebarProps {
  data: SidebarFolderData
  availableTags?: readonly SidebarTagItem[]
  mode?: FolderSidebarMode
  isCollapsed?: boolean
  onToggleCollapse?: () => void
  onNavigate?: () => void
}

export function FolderTreeSidebar({
  data,
  availableTags = [],
  mode = 'quiz',
  isCollapsed = false,
  onToggleCollapse,
  onNavigate,
}: FolderTreeSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { activeFolderId, activeQuizSetId, activeFlashcardDeckId } =
    parseFolderRouteTarget(pathname)

  const { expandedIds, expandFolder, toggleExpand, removeExpandedIds, collapseAllFolders } =
    useExpandedFolders({
      pathname,
      activeFolderId,
      activeQuizSetId,
      activeFlashcardDeckId,
      flatFolders: data.flatFolders,
      tree: data.tree,
    })

  const [dialogState, setDialogState] = React.useState<FolderSidebarDialogState>(null)

  const folderNameById = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const folder of data.flatFolders) {
      map.set(folder.id, folder.name)
    }
    return map
  }, [data.flatFolders])

  const callbacks: FolderTreeNodeCallbacks = React.useMemo(
    () => ({
      onToggleExpand: toggleExpand,
      onImportToFolder: (folder) => {
        onNavigate?.()
        router.push(
          mode === 'flashcards'
            ? `/import?folderId=${folder.id}&type=flashcards`
            : `/import?folderId=${folder.id}`,
        )
      },
      onCreateChild: (folder) => {
        setDialogState({ kind: 'create', parentFolder: { id: folder.id, name: folder.name } })
      },
      onCreateFlashcardDeck: (folder) => {
        setDialogState({ kind: 'create-deck', folderId: folder.id })
      },
      onExportFolder: (folder) => {
        void downloadJsonExport(getFolderBranchExportUrl(folder.id), {
          fallbackFilename: 'geminiquiz-folder.json',
          successTitle: 'Đã xuất nhánh thư mục JSON',
        })
      },
      onRenameFolder: (folder) => {
        setDialogState({ kind: 'rename', folder: { id: folder.id, name: folder.name } })
      },
      onMoveFolder: (folder) => {
        setDialogState({
          kind: 'move',
          target: {
            kind: 'folder',
            id: folder.id,
            name: folder.name,
            currentParentId: folder.parentId,
          },
        })
      },
      onDeleteFolder: (folder) => {
        setDialogState({
          kind: 'delete-folder',
          target: {
            id: folder.id,
            name: folder.name,
            parentId: folder.parentId,
            parentName: folder.parentId ? (folderNameById.get(folder.parentId) ?? null) : null,
            stats: computeSubtreeStats(folder),
          },
          subtreeQuizSetIds: collectSubtreeQuizSetIds(folder),
          subtreeDeckIds: collectSubtreeFlashcardDeckIds(folder),
        })
      },
      onNavigate,
    }),
    [folderNameById, mode, onNavigate, router, toggleExpand],
  )

  const handleFolderDeleted = (
    result: DeleteFolderResult,
    deleteMode: 'restrict' | 'move_to_parent' | 'delete_recursive',
  ) => {
    if (dialogState?.kind !== 'delete-folder') return

    const deletedTargetId = dialogState.target.id
    const deletedFolderIds =
      deleteMode === 'delete_recursive'
        ? new Set(getSubtreeFolderIds(data.flatFolders, deletedTargetId))
        : new Set([deletedTargetId])

    removeExpandedIds(deletedFolderIds)

    const isViewingDeletedFolder = activeFolderId !== null && deletedFolderIds.has(activeFolderId)
    const isViewingDeletedQuizSet =
      deleteMode === 'delete_recursive' &&
      activeQuizSetId !== null &&
      dialogState.subtreeQuizSetIds.includes(activeQuizSetId)
    const isViewingDeletedDeck =
      deleteMode === 'delete_recursive' &&
      activeFlashcardDeckId !== null &&
      dialogState.subtreeDeckIds.includes(activeFlashcardDeckId)

    if (isViewingDeletedFolder || isViewingDeletedQuizSet || isViewingDeletedDeck) {
      if (mode === 'flashcards') {
        router.push(result.parentId ? `/flashcards/folders/${result.parentId}` : '/flashcards')
      } else {
        router.push(result.parentId ? `/folders/${result.parentId}` : '/')
      }
    }
    router.refresh()
  }

  const canCollapseAll = React.useMemo(() => {
    if (!data.ok || data.tree.length === 0 || expandedIds.size === 0) return false
    const stack = [...data.tree]
    while (stack.length > 0) {
      const node = stack.pop()!
      if (node.children.length > 0) {
        if (expandedIds.has(node.id)) return true
        for (const child of node.children) {
          stack.push(child)
        }
      }
    }
    return false
  }, [data.ok, data.tree, expandedIds])

  return (
    <>
      <CollapsibleSidebarGroup
        label="Thư mục học tập"
        ariaLabel="Thư mục học tập"
        count={data.ok ? data.totalFolders : null}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => onToggleCollapse?.()}
        scrollClassName="sidebar-scrollbar max-h-[42vh] overflow-y-auto pr-0.5"
        actions={
          <>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Thu gọn tất cả thư mục"
                    disabled={!canCollapseAll}
                    onClick={collapseAllFolders}
                    className="text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  />
                }
              >
                <ChevronsDownUpIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="right">Thu gọn tất cả</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Tạo thư mục mới"
                    disabled={!data.ok}
                    onClick={() => setDialogState({ kind: 'create', parentFolder: null })}
                    className="text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  />
                }
              >
                <PlusIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="right">Tạo thư mục mới</TooltipContent>
            </Tooltip>
          </>
        }
      >
        {!data.ok ? (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>Chưa kết nối DB</AlertTitle>
            <AlertDescription className="text-xs">
              Không tải được danh sách thư mục từ PostgreSQL.
            </AlertDescription>
          </Alert>
        ) : data.tree.length === 0 ? (
          <Empty className="border-sidebar-border bg-background/50 border border-dashed p-4">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderTreeIcon />
              </EmptyMedia>
              <EmptyTitle className="text-sm">Chưa có thư mục</EmptyTitle>
              <EmptyDescription className="text-xs">
                Tạo thư mục đầu tiên để sắp xếp kho học tập của bạn.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setDialogState({ kind: 'create', parentFolder: null })}
              >
                <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
                Tạo thư mục
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <SidebarMenu>
            {data.tree.map((node) => (
              <FolderTreeNodeItem
                key={node.id}
                mode={mode}
                node={node}
                depth={0}
                expandedIds={expandedIds}
                activeFolderId={activeFolderId}
                callbacks={callbacks}
              />
            ))}
          </SidebarMenu>
        )}
      </CollapsibleSidebarGroup>

      <FolderTreeDialogs
        dialogState={dialogState}
        onClose={() => setDialogState(null)}
        tree={data.tree}
        availableTags={availableTags}
        onExpandFolder={expandFolder}
        onFolderDeleted={handleFolderDeleted}
      />
    </>
  )
}
