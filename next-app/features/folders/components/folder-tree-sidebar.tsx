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
import { toast } from '@/components/ui/toast'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  getFlashcardDeckExportUrl,
  setQuizSetFlashcardEnabledAction,
} from '@/features/flashcards/public-client'
import {
  downloadJsonExport,
  getFolderBranchExportUrl,
  getQuizSetExportUrl,
} from '@/features/import-export/public-client'
import type { SidebarTagItem } from '@/features/tags/public-client'
import { cn } from '@/lib/utils'
import type {
  DeleteFolderResult,
  SidebarFlashcardDeckItem,
  SidebarFolderData,
  SidebarQuizSetItem,
} from '../schemas'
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
  onNavigate?: () => void
}

export function FolderTreeSidebar({
  data,
  availableTags = [],
  mode = 'quiz',
  onNavigate,
}: FolderTreeSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { activeFolderId, activeQuizSetId, activeFlashcardDeckId } =
    parseFolderRouteTarget(pathname)

  const { expandedIds, expandFolder, toggleExpand, removeExpandedIds } = useExpandedFolders({
    pathname,
    activeFolderId,
    activeQuizSetId,
    activeFlashcardDeckId,
    flatFolders: data.flatFolders,
    tree: data.tree,
  })

  const [sectionOpen, setSectionOpen] = React.useState(true)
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
          target: { id: quizSet.id, title: quizSet.title, folderId: quizSet.folderId },
        })
      },
      onStudyFlashcardDeck: (deck: SidebarFlashcardDeckItem) => {
        onNavigate?.()
        router.push(
          deck.sourceKind === 'quiz_set'
            ? `/flashcards/quiz/${deck.id}/study`
            : `/flashcards/${deck.id}/study`,
        )
      },
      onEditFlashcardDeck: (deck: SidebarFlashcardDeckItem) => {
        onNavigate?.()
        router.push(
          deck.sourceKind === 'quiz_set' ? `/sets/${deck.id}/edit` : `/flashcards/${deck.id}/edit`,
        )
      },
      onExportFlashcardDeck: (deck: SidebarFlashcardDeckItem) => {
        void downloadJsonExport(getFlashcardDeckExportUrl(deck.id), {
          fallbackFilename: 'geminiquiz-flashcard-deck.json',
          successTitle: 'Đã xuất bộ thẻ Flashcard JSON',
        })
      },
      onMoveFlashcardDeck: (deck: SidebarFlashcardDeckItem) => {
        setDialogState({
          kind: 'move-deck',
          target: { id: deck.id, title: deck.title, currentFolderId: deck.folderId },
        })
      },
      onDeleteFlashcardDeck: (deck: SidebarFlashcardDeckItem) => {
        setDialogState({
          kind: 'delete-deck',
          target: { id: deck.id, title: deck.title, folderId: deck.folderId },
        })
      },
      onOpenQuizSetFromFlashcard: (deck: SidebarFlashcardDeckItem) => {
        onNavigate?.()
        router.push(`/sets/${deck.id}`)
      },
      onDisableQuizFlashcard: (deck: SidebarFlashcardDeckItem) => {
        void (async () => {
          const result = await setQuizSetFlashcardEnabledAction({
            quizSetId: deck.id,
            enabled: false,
          })
          if (!result.ok) {
            toast.add({
              type: 'error',
              title: 'Tắt Flashcard thất bại',
              description: result.error,
            })
            return
          }
          toast.add({
            type: 'success',
            title: 'Đã tắt Flashcard cho bộ đề',
            description: `"${deck.title}" đã ẩn khỏi khu Flashcard; tiến độ SRS vẫn được giữ lại.`,
          })
          if (pathname.startsWith(`/flashcards/quiz/${deck.id}`)) {
            router.push(`/flashcards/folders/${deck.folderId}`)
          }
          router.refresh()
        })()
      },
      onNavigate,
    }),
    [folderNameById, mode, onNavigate, pathname, router, toggleExpand],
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
            <nav aria-label="Danh sách thư mục">
              <ul className="flex flex-col gap-0.5">
                {data.tree.map((node) => (
                  <FolderTreeNodeItem
                    key={node.id}
                    mode={mode}
                    node={node}
                    depth={0}
                    expandedIds={expandedIds}
                    activeFolderId={activeFolderId}
                    activeQuizSetId={activeQuizSetId}
                    activeFlashcardDeckId={activeFlashcardDeckId}
                    callbacks={callbacks}
                  />
                ))}
              </ul>
            </nav>
          )}
        </CollapsibleContent>

        <FolderTreeDialogs
          dialogState={dialogState}
          onClose={() => setDialogState(null)}
          tree={data.tree}
          availableTags={availableTags}
          activeQuizSetId={activeQuizSetId}
          activeFlashcardDeckId={activeFlashcardDeckId}
          onExpandFolder={expandFolder}
          onFolderDeleted={handleFolderDeleted}
        />
      </section>
    </Collapsible>
  )
}
