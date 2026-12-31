'use client'

import * as React from 'react'
import { AlertCircleIcon, AlertTriangleIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { deleteTagAction } from '../actions'
import type { DeleteTagResult } from '../schemas'

export interface DeleteTagTarget {
  id: string
  name: string
  quizSetCount: number
  flashcardDeckCount?: number
}

export interface DeleteTagDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: DeleteTagTarget | null
  onDeleted?: (result: DeleteTagResult) => void
}

interface DeleteTagBodyProps {
  target: DeleteTagTarget
  onClose: () => void
  onDeleted?: (result: DeleteTagResult) => void
}

function DeleteTagBody({ target, onClose, onDeleted }: DeleteTagBodyProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const handleConfirm = () => {
    setErrorMessage(null)

    startTransition(async () => {
      const result = await deleteTagAction({ id: target.id })
      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }

      const totalDetached =
        result.data.detachedQuizSetCount + result.data.detachedFlashcardDeckCount
      toast.add({
        type: 'success',
        title: 'Đã xóa Tag',
        description:
          totalDetached > 0
            ? `Đã xóa "#${result.data.name}" và gỡ liên kết khỏi ${result.data.detachedQuizSetCount} bộ đề${
                result.data.detachedFlashcardDeckCount > 0
                  ? ` và ${result.data.detachedFlashcardDeckCount} bộ thẻ Flashcard`
                  : ''
              }.`
            : `Tag "#${result.data.name}" đã được xóa.`,
      })
      onDeleted?.(result.data)
      onClose()
    })
  }

  const totalAttached = target.quizSetCount + (target.flashcardDeckCount ?? 0)

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Xóa Tag &ldquo;#{target.name}&rdquo;?</AlertDialogTitle>
        <AlertDialogDescription>
          {totalAttached > 0
            ? 'Thao tác này chỉ xóa Tag và gỡ liên kết khỏi các bộ đề / bộ thẻ đang gắn; toàn bộ dữ liệu và lịch sử học tập vẫn được giữ nguyên.'
            : 'Tag này hiện chưa được gắn vào bộ đề hoặc bộ thẻ nào và có thể xóa ngay.'}
        </AlertDialogDescription>
      </AlertDialogHeader>

      {totalAttached > 0 ? (
        <Alert variant="warning">
          <AlertTriangleIcon />
          <AlertTitle>
            Đang gắn với {target.quizSetCount} bộ đề
            {(target.flashcardDeckCount ?? 0) > 0
              ? ` và ${target.flashcardDeckCount} bộ thẻ Flashcard`
              : ''}
          </AlertTitle>
          <AlertDescription>
            Tag &ldquo;#{target.name}&rdquo; sẽ bị gỡ liên kết sau khi xóa. Toàn bộ bộ đề và bộ thẻ
            vẫn nằm nguyên trong thư mục hiện tại.
          </AlertDescription>
        </Alert>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Không thể xóa Tag</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending}>Hủy</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={handleConfirm} disabled={isPending}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          Xóa Tag
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  )
}

export function DeleteTagDialog({ open, onOpenChange, target, onDeleted }: DeleteTagDialogProps) {
  const bodyKey = target ? `${target.id}-${open ? 'open' : 'closed'}` : 'empty'

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        {open && target ? (
          <DeleteTagBody
            key={bodyKey}
            target={target}
            onClose={() => onOpenChange(false)}
            onDeleted={onDeleted}
          />
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  )
}
