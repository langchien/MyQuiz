'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  FileUpIcon,
  FolderInputIcon,
  FolderPlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlayIcon,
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
import type {
  FolderChildSummary,
  FolderQuizSetSummary,
  FolderSubtreeStats,
  FolderTreeNode,
} from '../schemas'
import { expandFolderInStorage } from '../use-expanded-folders'
import { DeleteFolderDialog, type DeleteFolderTarget } from './delete-folder-dialog'
import { DeleteQuizSetDialog, type DeleteQuizSetTarget } from './delete-quiz-set-dialog'
import { FolderFormDialog } from './folder-form-dialog'
import { MoveItemDialog, type MoveItemTarget } from './move-item-dialog'

export interface FolderDetailHeaderActionsProps {
  folder: {
    id: string
    name: string
    parentId: string | null
    parentName: string | null
  }
  subtreeStats: FolderSubtreeStats
  tree: FolderTreeNode[]
}

export function FolderDetailHeaderActions({
  folder,
  subtreeStats,
  tree,
}: FolderDetailHeaderActionsProps) {
  const router = useRouter()
  const [dialog, setDialog] = React.useState<'create' | 'rename' | 'move' | 'delete' | null>(null)

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button render={<Link href={`/import?folderId=${folder.id}`} />} nativeButton={false}>
          <FileUpIcon data-icon="inline-start" aria-hidden="true" />
          Import vào thư mục này
        </Button>

        <Button type="button" variant="outline" onClick={() => setDialog('create')}>
          <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
          Tạo thư mục con
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Thao tác thêm với thư mục"
              />
            }
          >
            <MoreHorizontalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => setDialog('rename')}>
                <PencilIcon aria-hidden="true" />
                Đổi tên thư mục
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDialog('move')}>
                <FolderInputIcon aria-hidden="true" />
                Di chuyển thư mục...
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}>
                <Trash2Icon aria-hidden="true" />
                Xóa thư mục
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <FolderFormDialog
        open={dialog === 'create' || dialog === 'rename'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        mode={dialog === 'rename' ? 'rename' : 'create'}
        parentFolder={dialog === 'create' ? { id: folder.id, name: folder.name } : null}
        folder={dialog === 'rename' ? { id: folder.id, name: folder.name } : null}
        onSuccess={(saved) => {
          if (saved.parentId) {
            expandFolderInStorage(saved.parentId)
          }
          router.refresh()
        }}
      />

      <MoveItemDialog
        open={dialog === 'move'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        tree={tree}
        target={
          dialog === 'move'
            ? {
                kind: 'folder',
                id: folder.id,
                name: folder.name,
                currentParentId: folder.parentId,
              }
            : null
        }
        onSuccess={(destinationFolderId) => {
          expandFolderInStorage(destinationFolderId)
          router.refresh()
        }}
      />

      <DeleteFolderDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        tree={tree}
        target={
          dialog === 'delete'
            ? {
                id: folder.id,
                name: folder.name,
                parentId: folder.parentId,
                parentName: folder.parentName,
                stats: subtreeStats,
              }
            : null
        }
        onDeleted={(result) => {
          router.push(result.parentId ? `/folders/${result.parentId}` : '/')
          router.refresh()
        }}
      />
    </>
  )
}

export interface SubfolderCardActionsProps {
  subfolder: FolderChildSummary
  parentName: string
  tree: FolderTreeNode[]
}

export function SubfolderCardActions({ subfolder, parentName, tree }: SubfolderCardActionsProps) {
  const router = useRouter()
  const [dialog, setDialog] = React.useState<'rename' | 'move' | 'delete' | null>(null)

  const deleteTarget: DeleteFolderTarget | null =
    dialog === 'delete'
      ? {
          id: subfolder.id,
          name: subfolder.name,
          parentId: subfolder.parentId,
          parentName,
          stats: {
            subfolderCount: subfolder.totalSubfolderCount,
            quizSetCount: subfolder.totalQuizSetCount,
            directSubfolderCount: subfolder.directSubfolderCount,
            directQuizSetCount: subfolder.directQuizSetCount,
          },
        }
      : null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Thao tác với thư mục ${subfolder.name}`}
            />
          }
        >
          <MoreHorizontalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setDialog('rename')}>
              <PencilIcon aria-hidden="true" />
              Đổi tên
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDialog('move')}>
              <FolderInputIcon aria-hidden="true" />
              Di chuyển...
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}>
              <Trash2Icon aria-hidden="true" />
              Xóa thư mục
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <FolderFormDialog
        open={dialog === 'rename'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        mode="rename"
        folder={{ id: subfolder.id, name: subfolder.name }}
        onSuccess={() => router.refresh()}
      />

      <MoveItemDialog
        open={dialog === 'move'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        tree={tree}
        target={
          dialog === 'move'
            ? {
                kind: 'folder',
                id: subfolder.id,
                name: subfolder.name,
                currentParentId: subfolder.parentId,
              }
            : null
        }
        onSuccess={(destinationFolderId) => {
          expandFolderInStorage(destinationFolderId)
          router.refresh()
        }}
      />

      <DeleteFolderDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        tree={tree}
        target={deleteTarget}
        onDeleted={() => router.refresh()}
      />
    </>
  )
}

export interface QuizSetRowActionsProps {
  quizSet: FolderQuizSetSummary
  tree: FolderTreeNode[]
}

export function QuizSetRowActions({ quizSet, tree }: QuizSetRowActionsProps) {
  const router = useRouter()
  const [dialog, setDialog] = React.useState<'move' | 'delete' | null>(null)

  const moveTarget: MoveItemTarget | null =
    dialog === 'move'
      ? {
          kind: 'quiz-set',
          id: quizSet.id,
          title: quizSet.title,
          currentFolderId: quizSet.folderId,
        }
      : null

  const deleteTarget: DeleteQuizSetTarget | null =
    dialog === 'delete'
      ? {
          id: quizSet.id,
          title: quizSet.title,
          folderId: quizSet.folderId,
        }
      : null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Thao tác với bộ đề ${quizSet.title}`}
            />
          }
        >
          <MoreHorizontalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={quizSet.questionCount === 0}
              onClick={() => router.push(`/sets/${quizSet.id}/practice`)}
            >
              <PlayIcon aria-hidden="true" />
              Bắt đầu làm bài
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push(`/sets/${quizSet.id}/edit`)}>
              <PencilIcon aria-hidden="true" />
              Chỉnh sửa bộ đề
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDialog('move')}>
              <FolderInputIcon aria-hidden="true" />
              Di chuyển sang thư mục khác...
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem variant="destructive" onClick={() => setDialog('delete')}>
              <Trash2Icon aria-hidden="true" />
              Xóa bộ đề
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <MoveItemDialog
        open={dialog === 'move'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        tree={tree}
        target={moveTarget}
        onSuccess={(destinationFolderId) => {
          expandFolderInStorage(destinationFolderId)
          router.refresh()
        }}
      />

      <DeleteQuizSetDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        target={deleteTarget}
        onDeleted={() => router.refresh()}
      />
    </>
  )
}
