'use client'

import Link from 'next/link'
import {
  ChevronRightIcon,
  DownloadIcon,
  FileTextIcon,
  FileUpIcon,
  FolderIcon,
  FolderInputIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  LayersIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  PowerOffIcon,
  Trash2Icon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import type { FolderTreeNode, SidebarFlashcardDeckItem, SidebarQuizSetItem } from '../schemas'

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
  onPracticeQuizSet: (quizSet: SidebarQuizSetItem) => void
  onEditQuizSet: (quizSet: SidebarQuizSetItem) => void
  onExportQuizSet: (quizSet: SidebarQuizSetItem) => void
  onMoveQuizSet: (quizSet: SidebarQuizSetItem) => void
  onDeleteQuizSet: (quizSet: SidebarQuizSetItem) => void
  onStudyFlashcardDeck?: (deck: SidebarFlashcardDeckItem) => void
  onEditFlashcardDeck?: (deck: SidebarFlashcardDeckItem) => void
  onExportFlashcardDeck?: (deck: SidebarFlashcardDeckItem) => void
  onMoveFlashcardDeck?: (deck: SidebarFlashcardDeckItem) => void
  onDeleteFlashcardDeck?: (deck: SidebarFlashcardDeckItem) => void
  onOpenQuizSetFromFlashcard?: (deck: SidebarFlashcardDeckItem) => void
  onDisableQuizFlashcard?: (deck: SidebarFlashcardDeckItem) => void
  onNavigate?: () => void
}

export interface FolderTreeNodeProps {
  mode: FolderSidebarMode
  node: FolderTreeNode
  depth: number
  expandedIds: ReadonlySet<string>
  activeFolderId: string | null
  activeQuizSetId: string | null
  activeFlashcardDeckId: string | null
  callbacks: FolderTreeNodeCallbacks
}

const MAX_INDENT_DEPTH = 6
const INDENT_STEP_PX = 12

export function FolderTreeNodeItem({
  mode,
  node,
  depth,
  expandedIds,
  activeFolderId,
  activeQuizSetId,
  activeFlashcardDeckId,
  callbacks,
}: FolderTreeNodeProps) {
  const isExpanded = expandedIds.has(node.id)
  const isActiveFolder = activeFolderId === node.id
  const leafItems = mode === 'flashcards' ? node.flashcardDecks : node.quizSets
  const hasContent = node.children.length > 0 || leafItems.length > 0
  const paddingLeftPx = Math.min(depth, MAX_INDENT_DEPTH) * INDENT_STEP_PX
  const folderHref =
    mode === 'flashcards' ? `/flashcards/folders/${node.id}` : `/folders/${node.id}`

  return (
    <li className="flex flex-col gap-0.5">
      <div
        className={cn(
          'group/row flex items-center gap-0.5 rounded-xl pr-1 transition-colors',
          isActiveFolder
            ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
            : 'text-sidebar-foreground hover:bg-sidebar-accent/60',
        )}
        style={{ paddingLeft: `${paddingLeftPx}px` }}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className={cn(
            'text-muted-foreground hover:text-foreground shrink-0',
            !hasContent && 'opacity-35',
          )}
          onClick={() => callbacks.onToggleExpand(node.id)}
          aria-label={isExpanded ? `Thu gọn thư mục ${node.name}` : `Mở rộng thư mục ${node.name}`}
          aria-expanded={isExpanded}
        >
          <ChevronRightIcon
            className={cn('transition-transform duration-150', isExpanded && 'rotate-90')}
            aria-hidden="true"
          />
        </Button>

        <Link
          href={folderHref}
          onClick={callbacks.onNavigate}
          title={node.name}
          className="focus-visible:ring-sidebar-ring flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 pr-1 text-sm outline-none focus-visible:ring-2"
        >
          {isExpanded ? (
            <FolderOpenIcon className="text-folder size-4 shrink-0" aria-hidden="true" />
          ) : (
            <FolderIcon className="text-folder size-4 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{node.name}</span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Thao tác với thư mục ${node.name}`}
                className="text-muted-foreground hover:text-foreground shrink-0 opacity-100 transition-opacity lg:opacity-0 lg:group-hover/row:opacity-100 lg:focus-visible:opacity-100 lg:aria-expanded:opacity-100"
              />
            }
          >
            <MoreHorizontalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={4} className="min-w-44">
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
              <DropdownMenuItem
                variant="destructive"
                onClick={() => callbacks.onDeleteFolder(node)}
              >
                <Trash2Icon aria-hidden="true" />
                Xóa thư mục
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isExpanded && hasContent ? (
        <ul className="flex flex-col gap-0.5">
          {node.children.map((child) => (
            <FolderTreeNodeItem
              key={child.id}
              mode={mode}
              node={child}
              depth={depth + 1}
              expandedIds={expandedIds}
              activeFolderId={activeFolderId}
              activeQuizSetId={activeQuizSetId}
              activeFlashcardDeckId={activeFlashcardDeckId}
              callbacks={callbacks}
            />
          ))}

          {mode === 'quiz'
            ? node.quizSets.map((quizSet) => {
                const isActiveSet = activeQuizSetId === quizSet.id
                const setIndentPx = Math.min(depth + 1, MAX_INDENT_DEPTH) * INDENT_STEP_PX + 24
                const setIconCls = isActiveSet
                  ? 'text-brand size-3.5 shrink-0'
                  : 'text-muted-foreground size-3.5 shrink-0'

                return (
                  <li key={quizSet.id}>
                    <div
                      className={cn(
                        'group/set flex items-center gap-0.5 rounded-xl pr-1 transition-colors',
                        isActiveSet
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                          : 'text-sidebar-foreground/90 hover:bg-sidebar-accent/60',
                      )}
                      style={{ paddingLeft: `${setIndentPx}px` }}
                    >
                      <Link
                        href={`/sets/${quizSet.id}`}
                        onClick={callbacks.onNavigate}
                        title={quizSet.title}
                        className="focus-visible:ring-sidebar-ring flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 pr-1 text-sm outline-none focus-visible:ring-2"
                      >
                        <FileTextIcon className={setIconCls} aria-hidden="true" />
                        <span className="truncate">{quizSet.title}</span>
                      </Link>

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Thao tác với bộ đề ${quizSet.title}`}
                              className="text-muted-foreground hover:text-foreground shrink-0 opacity-100 transition-opacity lg:opacity-0 lg:group-hover/set:opacity-100 lg:focus-visible:opacity-100 lg:aria-expanded:opacity-100"
                            />
                          }
                        >
                          <MoreHorizontalIcon aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" sideOffset={4} className="min-w-44">
                          <DropdownMenuGroup>
                            <DropdownMenuItem onClick={() => callbacks.onPracticeQuizSet(quizSet)}>
                              <PlayIcon aria-hidden="true" />
                              Bắt đầu làm bài
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => callbacks.onEditQuizSet(quizSet)}>
                              <PencilIcon aria-hidden="true" />
                              Chỉnh sửa bộ đề
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => callbacks.onExportQuizSet(quizSet)}>
                              <DownloadIcon aria-hidden="true" />
                              Xuất JSON (.json)
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => callbacks.onMoveQuizSet(quizSet)}>
                              <FolderInputIcon aria-hidden="true" />
                              Di chuyển sang thư mục khác...
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                          <DropdownMenuSeparator />
                          <DropdownMenuGroup>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => callbacks.onDeleteQuizSet(quizSet)}
                            >
                              <Trash2Icon aria-hidden="true" />
                              Xóa bộ đề
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </li>
                )
              })
            : node.flashcardDecks.map((deck) => {
                const isQuizDeck = deck.sourceKind === 'quiz_set'
                const isActiveDeck = activeFlashcardDeckId === deck.id
                const deckIndentPx = Math.min(depth + 1, MAX_INDENT_DEPTH) * INDENT_STEP_PX + 24
                const deckHref = isQuizDeck
                  ? `/flashcards/quiz/${deck.id}`
                  : `/flashcards/${deck.id}`
                const deckIconCls = isActiveDeck
                  ? 'text-brand size-3.5 shrink-0'
                  : 'text-note size-3.5 shrink-0'

                return (
                  <li key={`${deck.sourceKind ?? 'standalone'}:${deck.id}`}>
                    <div
                      className={cn(
                        'group/set flex items-center gap-0.5 rounded-xl pr-1 transition-colors',
                        isActiveDeck
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                          : 'text-sidebar-foreground/90 hover:bg-sidebar-accent/60',
                      )}
                      style={{ paddingLeft: `${deckIndentPx}px` }}
                    >
                      <Link
                        href={deckHref}
                        onClick={callbacks.onNavigate}
                        title={isQuizDeck ? `${deck.title} (Từ Trắc nghiệm)` : deck.title}
                        className="focus-visible:ring-sidebar-ring flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 pr-1 text-sm outline-none focus-visible:ring-2"
                      >
                        <LayersIcon className={deckIconCls} aria-hidden="true" />
                        <span className="truncate">{deck.title}</span>
                      </Link>

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Thao tác với bộ thẻ ${deck.title}`}
                              className="text-muted-foreground hover:text-foreground shrink-0 opacity-100 transition-opacity lg:opacity-0 lg:group-hover/set:opacity-100 lg:focus-visible:opacity-100 lg:aria-expanded:opacity-100"
                            />
                          }
                        >
                          <MoreHorizontalIcon aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" sideOffset={4} className="min-w-48">
                          <DropdownMenuGroup>
                            <DropdownMenuItem
                              onClick={() => callbacks.onStudyFlashcardDeck?.(deck)}
                            >
                              <PlayIcon aria-hidden="true" />
                              Học ngay
                            </DropdownMenuItem>
                            {isQuizDeck ? (
                              <DropdownMenuItem
                                onClick={() => callbacks.onOpenQuizSetFromFlashcard?.(deck)}
                              >
                                <FileTextIcon aria-hidden="true" />
                                Mở bộ đề Trắc nghiệm
                              </DropdownMenuItem>
                            ) : (
                              <>
                                <DropdownMenuItem
                                  onClick={() => callbacks.onEditFlashcardDeck?.(deck)}
                                >
                                  <PencilIcon aria-hidden="true" />
                                  Chỉnh sửa bộ thẻ
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => callbacks.onExportFlashcardDeck?.(deck)}
                                >
                                  <DownloadIcon aria-hidden="true" />
                                  Xuất JSON (.json)
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => callbacks.onMoveFlashcardDeck?.(deck)}
                                >
                                  <FolderInputIcon aria-hidden="true" />
                                  Di chuyển sang thư mục khác...
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuGroup>
                          <DropdownMenuSeparator />
                          <DropdownMenuGroup>
                            {isQuizDeck ? (
                              <DropdownMenuItem
                                onClick={() => callbacks.onDisableQuizFlashcard?.(deck)}
                              >
                                <PowerOffIcon aria-hidden="true" />
                                Tắt Flashcard cho bộ đề này
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => callbacks.onDeleteFlashcardDeck?.(deck)}
                              >
                                <Trash2Icon aria-hidden="true" />
                                Xóa bộ thẻ
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </li>
                )
              })}
        </ul>
      ) : null}
    </li>
  )
}
