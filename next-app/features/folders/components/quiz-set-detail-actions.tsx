'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { DownloadIcon, FolderInputIcon, PencilIcon, PlayIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { downloadJsonExport, getQuizSetExportUrl } from '@/features/import-export/public-client'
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
  const [isExporting, setIsExporting] = React.useState(false)

  const handleExport = async () => {
    if (quizSet.questionCount === 0 || isExporting) return
    setIsExporting(true)
    try {
      await downloadJsonExport(getQuizSetExportUrl(quizSet.id), {
        fallbackFilename: 'geminiquiz-set.json',
        successTitle: 'Đã xuất bộ đề JSON',
      })
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {quizSet.questionCount > 0 ? (
          <Button render={<Link href={`/sets/${quizSet.id}/practice`} />} nativeButton={false}>
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Bắt đầu làm bài
          </Button>
        ) : (
          <Button type="button" disabled>
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Bắt đầu làm bài
          </Button>
        )}

        <Button
          variant="outline"
          render={<Link href={`/sets/${quizSet.id}/edit`} />}
          nativeButton={false}
        >
          <PencilIcon data-icon="inline-start" aria-hidden="true" />
          Chỉnh sửa bộ đề
        </Button>

        {quizSet.questionCount > 0 ? (
          <Button type="button" variant="outline" onClick={handleExport} disabled={isExporting}>
            {isExporting ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            )}
            Xuất JSON
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled
            title="Bộ đề cần có ít nhất 1 câu hỏi để xuất bộ đề lẻ (định dạng Import M3)."
          >
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            Xuất JSON
          </Button>
        )}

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
