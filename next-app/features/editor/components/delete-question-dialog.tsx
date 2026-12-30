'use client'

import * as React from 'react'
import { AlertTriangleIcon } from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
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
import { FieldError } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { deleteQuestionAction } from '../actions'
import type { DeleteQuestionData, EditableQuestion } from '../schemas'

export interface DeleteQuestionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  question: EditableQuestion | null
  questionNumber: number | null
  onDeleted: (data: DeleteQuestionData) => void
}

export function DeleteQuestionDialog({
  open,
  onOpenChange,
  question,
  questionNumber,
  onDeleted,
}: DeleteQuestionDialogProps) {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending && !nextOpen) {
      return
    }
    if (!nextOpen) {
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = () => {
    if (!question) return
    setErrorMessage(null)

    startTransition(async () => {
      const result = await deleteQuestionAction({ questionId: question.id })
      if (!result.ok) {
        setErrorMessage(result.error)
        toast.add({
          type: 'error',
          title: 'Không thể xóa câu hỏi',
          description: result.error,
        })
        return
      }

      toast.add({
        type: 'success',
        title: 'Đã xóa câu hỏi',
        description:
          result.data.detachedHistoryCount > 0
            ? `Câu hỏi đã được xóa. ${result.data.detachedHistoryCount} lượt lịch sử làm bài cũ vẫn được bảo toàn.`
            : 'Câu hỏi đã được xóa khỏi bộ đề.',
      })
      onDeleted(result.data)
      onOpenChange(false)
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {questionNumber ? `Xóa câu hỏi ${questionNumber}?` : 'Xóa câu hỏi này?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Câu hỏi và toàn bộ phương án trả lời của câu này sẽ bị xóa vĩnh viễn khỏi bộ đề.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {question ? (
          <div className="border-border bg-muted/40 max-h-32 overflow-hidden rounded-xl border p-3">
            <MarkdownContent content={question.content} compact className="line-clamp-4" />
          </div>
        ) : null}

        {question && question.attemptAnswerCount > 0 ? (
          <Alert className="border-warning/40 bg-warning/10">
            <AlertTriangleIcon className="text-warning" />
            <AlertTitle>Câu hỏi đã có trong lịch sử làm bài</AlertTitle>
            <AlertDescription className="text-foreground">
              Câu hỏi này từng xuất hiện trong <strong>{question.attemptAnswerCount}</strong> lượt
              làm bài lịch sử. Điểm số và bản ghi lịch sử cũ vẫn được giữ nguyên toàn vẹn sau khi
              xóa.
            </AlertDescription>
          </Alert>
        ) : null}

        {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Hủy</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending ? <Spinner data-icon="inline-start" /> : null}
            Xóa câu hỏi
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
