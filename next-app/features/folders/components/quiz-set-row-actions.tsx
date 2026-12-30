'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  DownloadIcon,
  FolderInputIcon,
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
import { downloadJsonExport, getQuizSetExportUrl } from '@/features/import-export/public-client'
import type { FolderQuizSetSummary, FolderTreeNode } from '../schemas'
import { expandFolderInStorage } from '../use-expanded-folders'
import { DeleteQuizSetDialog, type DeleteQuizSetTarget } from './delete-quiz-set-dialog'
import { MoveItemDialog, type MoveItemTarget } from './move-item-dialog'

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
            <DropdownMenuItem
              disabled={quizSet.questionCount === 0}
              onClick={() => {
                void downloadJsonExport(getQuizSetExportUrl(quizSet.id), {
                  fallbackFilename: 'geminiquiz-set.json',
                  successTitle: 'Đã xuất bộ đề JSON',
                })
              }}
            >
              <DownloadIcon aria-hidden="true" />
              Xuất JSON (.json)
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
