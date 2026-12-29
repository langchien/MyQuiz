'use client'

import * as React from 'react'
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
import { FieldError } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { deleteQuizSetAction } from '../actions'
import type { QuizSetMutationData } from '../schemas'

export interface DeleteQuizSetTarget {
  id: string
  title: string
  folderId: string
}

export interface DeleteQuizSetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: DeleteQuizSetTarget | null
  onDeleted?: (deleted: QuizSetMutationData) => void
}

export function DeleteQuizSetDialog({
  open,
  onOpenChange,
  target,
  onDeleted,
}: DeleteQuizSetDialogProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = () => {
    if (!target) return
    setErrorMessage(null)

    startTransition(async () => {
      const result = await deleteQuizSetAction({ id: target.id })
      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã xóa bộ đề',
        description: `Bộ đề "${result.data.title}" đã được xóa. Lịch sử làm bài cũ vẫn được giữ nguyên.`,
      })
      onDeleted?.(result.data)
      handleOpenChange(false)
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xóa bộ đề &ldquo;{target?.title ?? ''}&rdquo;?</AlertDialogTitle>
          <AlertDialogDescription>
            Toàn bộ câu hỏi và đáp án trong bộ đề này sẽ bị xóa vĩnh viễn. Dữ liệu lịch sử các lần
            làm bài trước đây vẫn được giữ nguyên.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Hủy</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending ? <Spinner data-icon="inline-start" /> : null}
            Xóa bộ đề
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
