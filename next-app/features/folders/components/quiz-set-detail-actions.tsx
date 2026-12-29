'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { FolderInputIcon, PlayIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import type { FolderTreeNode } from '../schemas'
import { expandFolderInStorage } from '../use-expanded-folders'
import { DeleteQuizSetDialog } from './delete-quiz-set-dialog'
import { MoveItemDialog } from './move-item-dialog'

export interface QuizSetDetailActionsProps {
  quizSet: {
    id: string
    title: string
    folderId: string
    questionCount: number
  }
  tree: FolderTreeNode[]
}

export function QuizSetDetailActions({ quizSet, tree }: QuizSetDetailActionsProps) {
  const router = useRouter()
  const [dialog, setDialog] = React.useState<'move' | 'delete' | null>(null)

  const handleStartPractice = () => {
    toast.add({
      type: 'info',
      title: 'Màn hình làm bài sẽ kích hoạt ở Milestone M4',
      description: `Bộ đề "${quizSet.title}" (${quizSet.questionCount} câu) đã sẵn sàng cho trải nghiệm làm bài chuẩn Gemini.`,
    })
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={handleStartPractice} disabled={quizSet.questionCount === 0}>
          <PlayIcon data-icon="inline-start" aria-hidden="true" />
          Bắt đầu làm bài
        </Button>

        <Button type="button" variant="outline" onClick={() => setDialog('move')}>
          <FolderInputIcon data-icon="inline-start" aria-hidden="true" />
          Di chuyển thư mục
        </Button>

        <Button type="button" variant="destructive" onClick={() => setDialog('delete')}>
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
          Xóa bộ đề
        </Button>
      </div>

      <MoveItemDialog
        open={dialog === 'move'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        tree={tree}
        target={
          dialog === 'move'
            ? {
                kind: 'quiz-set',
                id: quizSet.id,
                title: quizSet.title,
                currentFolderId: quizSet.folderId,
              }
            : null
        }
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
        target={
          dialog === 'delete'
            ? {
                id: quizSet.id,
                title: quizSet.title,
                folderId: quizSet.folderId,
              }
            : null
        }
        onDeleted={(deleted) => {
          router.push(`/folders/${deleted.folderId}`)
          router.refresh()
        }}
      />
    </>
  )
}
