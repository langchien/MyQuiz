'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import {
  AlertCircleIcon,
  ChevronRightIcon,
  FolderPlusIcon,
  FolderTreeIcon,
  PlusIcon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  downloadJsonExport,
  getFolderBranchExportUrl,
  getQuizSetExportUrl,
} from '@/features/import-export/public-client'
import { cn } from '@/lib/utils'
import type { DeleteFolderResult, SidebarFolderData, SidebarQuizSetItem } from '../schemas'
import { computeSubtreeStats, getSubtreeFolderIds } from '../tree'
import {
  collectSubtreeQuizSetIds,
  parseFolderRouteTarget,
  useExpandedFolders,
} from '../use-expanded-folders'
import { DeleteFolderDialog, type DeleteFolderTarget } from './delete-folder-dialog'
import { DeleteQuizSetDialog, type DeleteQuizSetTarget } from './delete-quiz-set-dialog'
import { FolderFormDialog } from './folder-form-dialog'
import { FolderTreeNodeItem, type FolderTreeNodeCallbacks } from './folder-tree-node'
import { MoveItemDialog, type MoveItemTarget } from './move-item-dialog'

type SidebarDialogState =
  | { kind: 'create'; parentFolder: { id: string; name: string } | null }
  | { kind: 'rename'; folder: { id: string; name: string } }
  | { kind: 'move'; target: MoveItemTarget }
  | { kind: 'delete-folder'; target: DeleteFolderTarget; subtreeQuizSetIds: string[] }
  | { kind: 'delete-quiz-set'; target: DeleteQuizSetTarget }
  | null

export interface FolderTreeSidebarProps {
  data: SidebarFolderData
  onNavigate?: () => void
}

export function FolderTreeSidebar({ data, onNavigate }: FolderTreeSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { activeFolderId, activeQuizSetId } = parseFolderRouteTarget(pathname)

  const { expandedIds, expandFolder, toggleExpand, removeExpandedIds } = useExpandedFolders({
    pathname,
    activeFolderId,
    activeQuizSetId,
    flatFolders: data.flatFolders,
    tree: data.tree,
  })

  const [sectionOpen, setSectionOpen] = React.useState(true)
  const [dialogState, setDialogState] = React.useState<SidebarDialogState>(null)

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
        router.push(`/import?folderId=${folder.id}`)
      },
      onCreateChild: (folder) => {
        setDialogState({
          kind: 'create',
          parentFolder: { id: folder.id, name: folder.name },
        })
      },
      onExportFolder: (folder) => {
        void downloadJsonExport(getFolderBranchExportUrl(folder.id), {
          fallbackFilename: 'geminiquiz-folder.json',
          successTitle: 'Đã xuất nhánh thư mục JSON',
        })
      },
      onRenameFolder: (folder) => {
        setDialogState({
          kind: 'rename',
          folder: { id: folder.id, name: folder.name },
        })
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
        })
      },
      onPracticeQuizSet: (quizSet: SidebarQuizSetItem) => {
        onNavigate?.()
        router.push(`/sets/${quizSet.id}/practice`)
      },
      onEditQuizSet: (quizSet: SidebarQuizSetItem) => {
        onNavigate?.()
        router.push(`/sets/${quizSet.id}/edit`)
      },
      onExportQuizSet: (quizSet: SidebarQuizSetItem) => {
        void downloadJsonExport(getQuizSetExportUrl(quizSet.id), {
          fallbackFilename: 'geminiquiz-set.json',
          successTitle: 'Đã xuất bộ đề JSON',
        })
      },
      onMoveQuizSet: (quizSet: SidebarQuizSetItem) => {
        setDialogState({
          kind: 'move',
          target: {
            kind: 'quiz-set',
            id: quizSet.id,
            title: quizSet.title,
            currentFolderId: quizSet.folderId,
          },
        })
      },
      onDeleteQuizSet: (quizSet: SidebarQuizSetItem) => {
        setDialogState({
          kind: 'delete-quiz-set',
          target: {
            id: quizSet.id,
            title: quizSet.title,
            folderId: quizSet.folderId,
          },
        })
      },
      onNavigate,
    }),
    [folderNameById, onNavigate, router, toggleExpand],
  )

  const handleFolderDeleted = (
    result: DeleteFolderResult,
    mode: 'restrict' | 'move_to_parent' | 'delete_recursive',
  ) => {
    if (dialogState?.kind !== 'delete-folder') return

    const deletedTargetId = dialogState.target.id
    const deletedFolderIds =
      mode === 'delete_recursive'
        ? new Set(getSubtreeFolderIds(data.flatFolders, deletedTargetId))
        : new Set([deletedTargetId])

    removeExpandedIds(deletedFolderIds)

    const isViewingDeletedFolder = activeFolderId !== null && deletedFolderIds.has(activeFolderId)
    const isViewingDeletedQuizSet =
      mode === 'delete_recursive' &&
      activeQuizSetId !== null &&
      dialogState.subtreeQuizSetIds.includes(activeQuizSetId)

    if (isViewingDeletedFolder || isViewingDeletedQuizSet) {
      router.push(result.parentId ? `/folders/${result.parentId}` : '/')
    }
    router.refresh()
  }

  return (
    <Collapsible open={sectionOpen} onOpenChange={setSectionOpen}>
      <section aria-label="Cây thư mục" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1">
          <CollapsibleTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-muted-foreground hover:text-foreground -ml-1.5 h-6 gap-1 px-1.5 text-xs font-medium tracking-wide uppercase"
              />
            }
          >
            <ChevronRightIcon
              className={cn(
                'size-3.5 transition-transform duration-150',
                sectionOpen && 'rotate-90',
              )}
              aria-hidden="true"
            />
            <span>Thư mục</span>
            {data.ok && data.totalFolders > 0 ? (
              <span className="text-muted-foreground/80 ml-0.5 font-normal tabular-nums">
                ({data.totalFolders})
              </span>
            ) : null}
          </CollapsibleTrigger>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Tạo thư mục mới"
                  onClick={() => setDialogState({ kind: 'create', parentFolder: null })}
                  disabled={!data.ok}
                />
              }
            >
              <PlusIcon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="right">Tạo thư mục mới</TooltipContent>
          </Tooltip>
        </div>

        <CollapsibleContent>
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
                  Tạo thư mục đầu tiên để sắp xếp kho đề trắc nghiệm của bạn.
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
            <nav aria-label="Danh sách thư mục">
              <ul className="flex flex-col gap-0.5">
                {data.tree.map((node) => (
                  <FolderTreeNodeItem
                    key={node.id}
                    node={node}
                    depth={0}
                    expandedIds={expandedIds}
                    activeFolderId={activeFolderId}
                    activeQuizSetId={activeQuizSetId}
                    callbacks={callbacks}
                  />
                ))}
              </ul>
            </nav>
          )}
        </CollapsibleContent>

        <FolderFormDialog
          open={dialogState?.kind === 'create' || dialogState?.kind === 'rename'}
          onOpenChange={(open) => {
            if (!open) setDialogState(null)
          }}
          mode={dialogState?.kind === 'rename' ? 'rename' : 'create'}
          parentFolder={dialogState?.kind === 'create' ? dialogState.parentFolder : null}
          folder={dialogState?.kind === 'rename' ? dialogState.folder : null}
          onSuccess={(folder) => {
            if (folder.parentId) {
              expandFolder(folder.parentId)
            }
            router.refresh()
          }}
        />

        <MoveItemDialog
          open={dialogState?.kind === 'move'}
          onOpenChange={(open) => {
            if (!open) setDialogState(null)
          }}
          tree={data.tree}
          target={dialogState?.kind === 'move' ? dialogState.target : null}
          onSuccess={(destinationFolderId) => {
            expandFolder(destinationFolderId)
            router.refresh()
          }}
        />

        <DeleteFolderDialog
          open={dialogState?.kind === 'delete-folder'}
          onOpenChange={(open) => {
            if (!open) setDialogState(null)
          }}
          target={dialogState?.kind === 'delete-folder' ? dialogState.target : null}
          tree={data.tree}
          onDeleted={handleFolderDeleted}
        />

        <DeleteQuizSetDialog
          open={dialogState?.kind === 'delete-quiz-set'}
          onOpenChange={(open) => {
            if (!open) setDialogState(null)
          }}
          target={dialogState?.kind === 'delete-quiz-set' ? dialogState.target : null}
          onDeleted={(deleted) => {
            if (activeQuizSetId === deleted.id) {
              router.push(`/folders/${deleted.folderId}`)
            }
            router.refresh()
          }}
        />
      </section>
    </Collapsible>
  )
}
